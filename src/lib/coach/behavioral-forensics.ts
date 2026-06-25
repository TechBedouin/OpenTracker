import { prisma } from "@/lib/db";

export interface ForensicCause {
  name: string;
  probability: number;
  evidence: string[];
  citation: string[];
}

export interface ForensicResult {
  tradeId: string;
  primaryCause: ForensicCause;
  secondaryCauses: ForensicCause[];
  explanation: string;
  insufficientData: boolean;
  evidenceSummary: {
    timeSinceLastLossMin: number | null;
    preFlightMood: number | null;
    preFlightFomo: boolean;
    preFlightHesitation: boolean;
    dqs: number | null;
    tradeNumberOfDay: number | null;
    session: string | null;
    riskPctVsAvg: number;
    sizeOfDay: number;
    setupDocumented: boolean;
    whyLength: number;
    lossMagnitudeR: number;
  };
}

interface ForensicTrade {
  id: string;
  entryTime: Date;
  exitTime: Date | null;
  pair: string;
  direction: string;
  session: string | null;
  pnlR: number | null;
  riskPct: number;
  setupId: string | null;
  confidenceEntry: number;
  emotionEntry: string | null;
  whyITookThis: string | null;
  preFlightPassed: boolean;
  checkIn: {
    mood: number | null;
    energy: number | null;
    fomo: boolean;
    hesitation: boolean;
    dqs: number | null;
  } | null;
}

export async function runForensics(
  userId: string,
  tradeId: string,
): Promise<ForensicResult | null> {
  const trade = await prisma.trade.findFirst({
    where: { id: tradeId, userId },
    include: { checkIn: true },
  });
  if (!trade) return null;

  const t = trade as unknown as ForensicTrade;
  const lossR = t.pnlR !== null ? Math.abs(Number(t.pnlR.toString())) : 0;

  const dayStart = new Date(t.entryTime);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(t.entryTime);
  dayEnd.setHours(23, 59, 59, 999);

  const [tradesThatDay, priorLoss, recentAvgRisk, allTrades] = await Promise.all([
    prisma.trade.findMany({
      where: {
        userId,
        status: "CLOSED",
        entryTime: { gte: dayStart, lte: dayEnd },
      },
      orderBy: { entryTime: "asc" },
      select: { id: true, entryTime: true, pnlR: true, riskPct: true },
    }),
    prisma.trade.findFirst({
      where: {
        userId,
        status: "CLOSED",
        exitTime: { lt: t.entryTime },
        pnlR: { lt: 0 },
      },
      orderBy: { exitTime: "desc" },
      select: { exitTime: true, pnlR: true },
    }),
    prisma.trade.aggregate({
      where: { userId, status: "CLOSED" },
      _avg: { riskPct: true },
    }),
    prisma.trade.findMany({
      where: { userId, status: "CLOSED" },
      select: { pnlR: true },
      take: 200,
    }),
  ]);

  const tradeNumberOfDay = tradesThatDay.findIndex((x) => x.id === t.id) + 1;
  const sizeOfDay = tradesThatDay.findIndex((x) => x.id === t.id) === 0
    ? 1
    : tradesThatDay.length;
  const timeSinceLastLossMin = priorLoss?.exitTime
    ? Math.round((t.entryTime.getTime() - priorLoss.exitTime.getTime()) / 60000)
    : null;
  const priorLossR = priorLoss?.pnlR ? Number(priorLoss.pnlR.toString()) : null;
  const avgRisk = recentAvgRisk._avg.riskPct
    ? Number(recentAvgRisk._avg.riskPct.toString())
    : 1.5;
  const riskPctVsAvg = Number(t.riskPct.toString()) / Math.max(avgRisk, 0.1);
  const winRateBaseline = computeWinRateBaseline(allTrades);
  const expectedLossProb = 1 - winRateBaseline;
  const lossVsExpected = lossR / Math.max(expectedLossProb, 0.01);

  const evidenceSummary: ForensicResult["evidenceSummary"] = {
    timeSinceLastLossMin,
    preFlightMood: t.checkIn?.mood ?? null,
    preFlightFomo: t.checkIn?.fomo ?? false,
    preFlightHesitation: t.checkIn?.hesitation ?? false,
    dqs: t.checkIn?.dqs ?? null,
    tradeNumberOfDay: tradeNumberOfDay || null,
    session: t.session,
    riskPctVsAvg,
    sizeOfDay,
    setupDocumented: t.setupId !== null,
    whyLength: (t.whyITookThis ?? "").length,
    lossMagnitudeR: lossR,
  };

  const causes: ForensicCause[] = [];

  if (
    timeSinceLastLossMin !== null &&
    timeSinceLastLossMin <= 30 &&
    priorLossR !== null
  ) {
    causes.push({
      name: "Revenge Trade",
      probability: 0,
      evidence: [
        `Last loss closed ${timeSinceLastLossMin} min before this entry`,
        `Prior loss was ${priorLossR.toFixed(2)}R`,
      ],
      citation: [
        `gap_minutes=${timeSinceLastLossMin}`,
        `prior_pnl_r=${priorLossR.toFixed(2)}`,
      ],
    });
  }

  if (t.checkIn?.fomo) {
    causes.push({
      name: "FOMO",
      probability: 0,
      evidence: [
        "Pre-flight FOMO toggle: on",
        t.emotionEntry && ["FOMO", "EUPHORIC"].includes(t.emotionEntry)
          ? `Emotion on entry: ${t.emotionEntry}`
          : "FOMO flagged in pre-flight, even if emotion label is calmer",
      ],
      citation: ["pre_flight.fomo=true", `emotion_entry=${t.emotionEntry ?? "n/a"}`],
    });
  }

  if (
    t.checkIn?.mood !== null &&
    t.checkIn?.mood !== undefined &&
    t.checkIn.mood <= 4
  ) {
    causes.push({
      name: "Low Mood / Tilt",
      probability: 0,
      evidence: [
        `Pre-flight mood: ${t.checkIn.mood}/10`,
        t.checkIn.energy !== null && t.checkIn.energy <= 4
          ? `Energy: ${t.checkIn.energy}/10`
          : "Energy not recorded as low",
      ],
      citation: [
        `mood=${t.checkIn.mood}`,
        `energy=${t.checkIn.energy ?? "n/a"}`,
      ],
    });
  }

  if (riskPctVsAvg > 1.4) {
    causes.push({
      name: "Size Creep",
      probability: 0,
      evidence: [
        `Risk ${Number(t.riskPct.toString()).toFixed(2)}% is ${(riskPctVsAvg * 100).toFixed(0)}% of your average`,
        `Average risk across all trades: ${avgRisk.toFixed(2)}%`,
      ],
      citation: [
        `risk_pct=${Number(t.riskPct.toString()).toFixed(2)}`,
        `avg_risk_pct=${avgRisk.toFixed(2)}`,
      ],
    });
  }

  if (tradeNumberOfDay && tradeNumberOfDay >= 4) {
    causes.push({
      name: "Overtrading",
      probability: 0,
      evidence: [
        `Trade #${tradeNumberOfDay} of the day`,
        `Total trades that day: ${tradesThatDay.length}`,
      ],
      citation: [
        `trade_number_of_day=${tradeNumberOfDay}`,
        `trades_that_day=${tradesThatDay.length}`,
      ],
    });
  }

  if (t.emotionEntry === "BORED") {
    causes.push({
      name: "Boredom Entry",
      probability: 0,
      evidence: ["Emotion on entry: BORED"],
      citation: [`emotion_entry=BORED`],
    });
  }

  if (!t.setupId) {
    causes.push({
      name: "No Setup",
      probability: 0,
      evidence: [
        "Trade not tied to a documented setup",
        `Why-I-took-this length: ${(t.whyITookThis ?? "").length} chars`,
      ],
      citation: [
        `setup_id=null`,
        `why_length=${(t.whyITookThis ?? "").length}`,
      ],
    });
  }

  if (t.checkIn?.hesitation) {
    causes.push({
      name: "Hesitation Ignored",
      probability: 0,
      evidence: ["Pre-flight hesitation: true", "Proceeded anyway"],
      citation: ["pre_flight.hesitation=true"],
    });
  }

  if (causes.length === 0) {
    if (lossVsExpected < 1.2) {
      return {
        tradeId,
        primaryCause: {
          name: "Process Error",
          probability: 0.55,
          evidence: ["Loss within normal distribution"],
          citation: [`loss_r=${lossR.toFixed(2)}`],
        },
        secondaryCauses: [
          {
            name: "Bad Luck",
            probability: 0.45,
            evidence: ["Loss within statistical expectation"],
            citation: [`win_rate_baseline=${(winRateBaseline * 100).toFixed(0)}%`],
          },
        ],
        explanation: `Trade lost ${lossR.toFixed(2)}R but no behavioral flags fired. Likely process variance, not a recurring cause. Watch this one, but no structural fix needed.`,
        insufficientData: false,
        evidenceSummary,
      };
    }
    return {
      tradeId,
      primaryCause: {
        name: "Unknown",
        probability: 1.0,
        evidence: ["No flagged causes from available data"],
        citation: [],
      },
      secondaryCauses: [],
      explanation: "Insufficient signal. Only a small fraction of indicators fired. Could be a random loss.",
      insufficientData: true,
      evidenceSummary,
    };
  }

  const scored = causes.map((c) => {
    const evidenceCount = c.evidence.length;
    let raw = 0;
    if (c.name === "Revenge Trade" && timeSinceLastLossMin !== null && timeSinceLastLossMin <= 30) {
      raw = 0.6 + (30 - Math.min(timeSinceLastLossMin, 30)) / 100;
    } else if (c.name === "FOMO") {
      raw = 0.55 + (t.checkIn?.mood !== null && (t.checkIn?.mood ?? 10) < 5 ? 0.1 : 0);
    } else if (c.name === "Low Mood / Tilt") {
      raw = 0.45 + (10 - Math.max(t.checkIn?.mood ?? 5, 0)) / 30;
    } else if (c.name === "Size Creep") {
      raw = 0.4 + (riskPctVsAvg - 1) * 0.2;
    } else if (c.name === "Overtrading") {
      raw = 0.35 + Math.min((tradeNumberOfDay ?? 0) - 3, 5) * 0.05;
    } else if (c.name === "Boredom Entry") {
      raw = 0.3;
    } else if (c.name === "No Setup") {
      raw = 0.45;
    } else if (c.name === "Hesitation Ignored") {
      raw = 0.4;
    } else {
      raw = 0.2;
    }
    return { ...c, probability: Math.min(raw, 0.95), evidenceCount };
  });

  scored.sort((a, b) => b.probability - a.probability);
  const total = scored.reduce((sum, c) => sum + c.probability, 0);
  for (const c of scored) {
    c.probability = c.probability / Math.max(total, 0.0001);
  }
  const primary = scored[0];
  const secondaries = scored.slice(1, 4);
  if (!primary) {
    return {
      tradeId,
      primaryCause: {
        name: "Unknown",
        probability: 1.0,
        evidence: ["No scored causes"],
        citation: [],
      },
      secondaryCauses: [],
      explanation: "Insufficient signal.",
      insufficientData: true,
      evidenceSummary,
    };
  }
  const explanation = buildNarrative(primary, secondaries, t.pair, t.direction, lossR, evidenceSummary);

  return {
    tradeId,
    primaryCause: primary,
    secondaryCauses: secondaries,
    explanation,
    insufficientData: false,
    evidenceSummary,
  };
}

function buildNarrative(
  primary: ForensicCause,
  secondaries: ForensicCause[],
  pair: string,
  direction: string,
  lossR: number,
  ev: ForensicResult["evidenceSummary"],
): string {
  const lines: string[] = [];
  lines.push(
    `${primary.name} is the most likely cause (~${(primary.probability * 100).toFixed(0)}%).`,
  );
  if (ev.preFlightMood !== null && ev.preFlightMood <= 4) {
    lines.push(`Pre-flight mood was ${ev.preFlightMood}/10.`);
  }
  if (ev.preFlightFomo) {
    lines.push("FOMO was on.");
  }
  if (ev.timeSinceLastLossMin !== null && ev.timeSinceLastLossMin <= 30) {
    lines.push(`Last loss was ${ev.timeSinceLastLossMin} min before this trade.`);
  }
  if (ev.tradeNumberOfDay !== null && ev.tradeNumberOfDay >= 4) {
    lines.push(`Trade #${ev.tradeNumberOfDay} of the day.`);
  }
  if (ev.riskPctVsAvg > 1.4) {
    lines.push(`Size was ${(ev.riskPctVsAvg * 100).toFixed(0)}% of your average.`);
  }
  if (secondaries.length > 0) {
    const top = secondaries
      .filter((s) => s.probability > 0.05)
      .map((s) => `${s.name} (${(s.probability * 100).toFixed(0)}%)`)
      .join(", ");
    if (top) lines.push(`Secondary: ${top}.`);
  }
  lines.push(
    `Net: lost ${lossR.toFixed(2)}R on ${pair} ${direction}. Process outcome, not a verdict.`,
  );
  return lines.join(" ");
}

function computeWinRateBaseline(
  trades: Array<{ pnlR: { toString(): string } | null }>,
): number {
  if (trades.length === 0) return 0.5;
  const wins = trades.filter((t) => {
    if (!t.pnlR) return false;
    return Number(t.pnlR.toString()) > 0;
  }).length;
  return wins / trades.length;
}
