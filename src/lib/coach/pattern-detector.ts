import { prisma } from "@/lib/db";
import { Decimal } from "decimal.js";

export interface DetectedPattern {
  id: string;
  title: string;
  description: string;
  confidence: number;
  evidence: Record<string, unknown>;
  category:
    | "session"
    | "day"
    | "pair"
    | "behavior"
    | "size"
    | "emotion"
    | "tempo"
    | "ritual";
}

export interface PatternDetectionResult {
  patterns: DetectedPattern[];
  sampleSize: number;
  runAt: Date;
}

export async function detectPatterns(
  userId: string,
  options: { minConfidence?: number; persist?: boolean } = {},
): Promise<PatternDetectionResult> {
  const minConfidence = options.minConfidence ?? 0.4;
  const trades = await prisma.trade.findMany({
    where: { userId, status: "CLOSED" },
    orderBy: { entryTime: "desc" },
    take: 150,
    include: {
      checkIn: { select: { mood: true, fomo: true, hesitation: true, dqs: true } },
    },
  });
  if (trades.length < 20) {
    return { patterns: [], sampleSize: trades.length, runAt: new Date() };
  }
  const patterns: DetectedPattern[] = [];

  const byDay: Record<number, { wins: number; total: number; totalR: Decimal }> = {};
  const bySession: Record<string, { wins: number; total: number; totalR: Decimal }> = {};
  const byPair: Record<string, { wins: number; total: number; totalR: Decimal }> = {};
  const byEmotion: Record<string, { wins: number; total: number; totalR: Decimal }> = {};

  let postLossWins = 0;
  let postLossTotal = 0;
  let postWinWins = 0;
  let postWinTotal = 0;
  let fomoTotal = 0;
  let fomoLosses = 0;
  let fomoWins = 0;
  let lowMoodTotal = 0;
  let lowMoodWins = 0;
  let hesTotal = 0;
  let hesLosses = 0;
  let sizeCreepCount = 0;
  let sizeCreepAfterWin = 0;
  let lastSize = 0;
  let lastResult = 0;
  let lastEntry = new Date(0);
  let lateNightTrades = 0;
  let lateNightLosses = 0;
  let tradesWithoutCheckIn = 0;
  const noSetupLosses: { id: string; pnlR: number; count: number } = {
    id: "",
    pnlR: 0,
    count: 0,
  };
  for (let i = trades.length - 1; i >= 0; i -= 1) {
    const t = trades[i];
    if (!t) continue;
    const r = t.pnlR ? new Decimal(t.pnlR.toString()) : new Decimal(0);
    const win = r.gt(0);
    const day = new Date(t.entryTime).getUTCDay();
    const dayStats = byDay[day] ?? { wins: 0, total: 0, totalR: new Decimal(0) };
    dayStats.total += 1;
    dayStats.totalR = dayStats.totalR.plus(r);
    if (win) dayStats.wins += 1;
    byDay[day] = dayStats;
    if (t.session) {
      const s = bySession[t.session] ?? { wins: 0, total: 0, totalR: new Decimal(0) };
      s.total += 1;
      s.totalR = s.totalR.plus(r);
      if (win) s.wins += 1;
      bySession[t.session] = s;
    }
    const p = byPair[t.pair] ?? { wins: 0, total: 0, totalR: new Decimal(0) };
    p.total += 1;
    p.totalR = p.totalR.plus(r);
    if (win) p.wins += 1;
    byPair[t.pair] = p;
    if (t.emotionEntry) {
      const e = byEmotion[t.emotionEntry] ?? { wins: 0, total: 0, totalR: new Decimal(0) };
      e.total += 1;
      e.totalR = e.totalR.plus(r);
      if (win) e.wins += 1;
      byEmotion[t.emotionEntry] = e;
    }
    if (lastEntry.getTime() > 0) {
      const gapMin = (t.entryTime.getTime() - lastEntry.getTime()) / 60000;
      if (gapMin < 30 && lastResult < 0) {
        postLossTotal += 1;
        if (win) postLossWins += 1;
      } else if (lastResult > 0 && gapMin < 60) {
        postWinTotal += 1;
        if (win) postWinWins += 1;
      }
    }
    if (t.checkIn?.fomo) {
      fomoTotal += 1;
      if (win) fomoWins += 1;
      else fomoLosses += 1;
    }
    if (t.checkIn?.mood !== null && t.checkIn?.mood !== undefined && t.checkIn.mood < 5) {
      lowMoodTotal += 1;
      if (win) lowMoodWins += 1;
    }
    if (t.checkIn?.hesitation) {
      hesTotal += 1;
      if (!win) hesLosses += 1;
    }
    if (!t.checkIn) {
      tradesWithoutCheckIn += 1;
    }
    if (!t.setupId) {
      noSetupLosses.count += 1;
      noSetupLosses.pnlR += r.toNumber();
    }
    const hour = new Date(t.entryTime).getUTCHours();
    if (hour >= 22 || hour < 6) {
      lateNightTrades += 1;
      if (r.lt(0)) lateNightLosses += 1;
    }
    const size = Number(t.riskPct.toString());
    if (lastSize > 0 && size > lastSize * 1.3) {
      sizeCreepCount += 1;
      if (lastResult > 0) sizeCreepAfterWin += 1;
    }
    lastSize = size;
    lastResult = r.toNumber();
    lastEntry = t.entryTime;
  }

  for (const [dayStr, stats] of Object.entries(byDay)) {
    if (stats.total < 5) continue;
    const wr = stats.wins / stats.total;
    const conf = Math.min(0.95, 0.4 + stats.total * 0.05);
    if (wr < 0.4 && conf >= minConfidence) {
      const dayName = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][Number(dayStr)] ?? dayStr;
      patterns.push({
        id: `day-loss-${dayStr}`,
        title: `Loss-heavy on ${dayName}`,
        description: `You win only ${(wr * 100).toFixed(0)}% of ${dayName} trades (${stats.total} total, ${stats.totalR.toFixed(2)}R).`,
        confidence: conf,
        evidence: { dayOfWeek: dayStr, total: stats.total, winRate: wr, totalR: stats.totalR.toNumber() },
        category: "day",
      });
    } else if (wr > 0.7 && conf >= minConfidence) {
      const dayName = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][Number(dayStr)] ?? dayStr;
      patterns.push({
        id: `day-win-${dayStr}`,
        title: `Strong on ${dayName}`,
        description: `You win ${(wr * 100).toFixed(0)}% of ${dayName} trades. Protect this day.`,
        confidence: conf,
        evidence: { dayOfWeek: dayStr, total: stats.total, winRate: wr, totalR: stats.totalR.toNumber() },
        category: "day",
      });
    }
  }

  for (const [session, stats] of Object.entries(bySession)) {
    if (stats.total < 5) continue;
    const wr = stats.wins / stats.total;
    const conf = Math.min(0.9, 0.4 + stats.total * 0.04);
    if (wr < 0.4 && conf >= minConfidence) {
      patterns.push({
        id: `session-loss-${session}`,
        title: `Loss-heavy in ${session}`,
        description: `Win rate in ${session} is ${(wr * 100).toFixed(0)}% across ${stats.total} trades.`,
        confidence: conf,
        evidence: { session, total: stats.total, winRate: wr, totalR: stats.totalR.toNumber() },
        category: "session",
      });
    } else if (wr > 0.65 && conf >= minConfidence) {
      patterns.push({
        id: `session-win-${session}`,
        title: `Edge in ${session}`,
        description: `Win rate in ${session} is ${(wr * 100).toFixed(0)}% across ${stats.total} trades.`,
        confidence: conf,
        evidence: { session, total: stats.total, winRate: wr, totalR: stats.totalR.toNumber() },
        category: "session",
      });
    }
  }

  for (const [pair, stats] of Object.entries(byPair)) {
    if (stats.total < 5) continue;
    const wr = stats.wins / stats.total;
    const conf = Math.min(0.9, 0.4 + stats.total * 0.04);
    if (wr < 0.35 && conf >= minConfidence) {
      patterns.push({
        id: `pair-loss-${pair}`,
        title: `${pair} is bleeding`,
        description: `${(wr * 100).toFixed(0)}% win rate on ${pair} (${stats.total} trades, ${stats.totalR.toFixed(2)}R).`,
        confidence: conf,
        evidence: { pair, total: stats.total, winRate: wr, totalR: stats.totalR.toNumber() },
        category: "pair",
      });
    }
  }

  if (postLossTotal >= 5 && postWinTotal >= 5) {
    const wrPostLoss = postLossWins / postLossTotal;
    const wrPostWin = postWinWins / postWinTotal;
    const ratio = wrPostLoss / Math.max(wrPostWin, 0.01);
    const conf = Math.min(0.85, 0.4 + postLossTotal * 0.04);
    if (ratio < 0.75 && conf >= minConfidence) {
      patterns.push({
        id: "tilt-after-loss",
        title: "Tilt after loss",
        description: `Win rate within 30 min of a loss: ${(wrPostLoss * 100).toFixed(0)}%. After a win: ${(wrPostWin * 100).toFixed(0)}%. Possible tilt.`,
        confidence: conf,
        evidence: { postLoss: { wins: postLossWins, total: postLossTotal, winRate: wrPostLoss }, postWin: { wins: postWinWins, total: postWinTotal, winRate: wrPostWin } },
        category: "tempo",
      });
    }
  }

  if (fomoTotal >= 3) {
    const wrFomo = fomoWins / fomoTotal;
    const conf = Math.min(0.9, 0.4 + fomoTotal * 0.05);
    if (wrFomo < 0.4 && conf >= minConfidence) {
      patterns.push({
        id: "fomo-loss",
        title: "FOMO = loss",
        description: `Trades with FOMO on win only ${(wrFomo * 100).toFixed(0)}% (${fomoTotal} trades).`,
        confidence: conf,
        evidence: { fomoTrades: fomoTotal, winRate: wrFomo, losses: fomoLosses },
        category: "emotion",
      });
    }
  }

  if (lowMoodTotal >= 3) {
    const wrLow = lowMoodWins / lowMoodTotal;
    const conf = Math.min(0.85, 0.4 + lowMoodTotal * 0.05);
    if (wrLow < 0.4 && conf >= minConfidence) {
      patterns.push({
        id: "low-mood-loss",
        title: "Low mood = loss",
        description: `Trades with pre-flight mood < 5 win only ${(wrLow * 100).toFixed(0)}% (${lowMoodTotal} trades).`,
        confidence: conf,
        evidence: { lowMoodTrades: lowMoodTotal, winRate: wrLow },
        category: "emotion",
      });
    }
  }

  if (hesTotal >= 3) {
    const lossRate = hesLosses / hesTotal;
    const conf = Math.min(0.8, 0.4 + hesTotal * 0.05);
    if (lossRate > 0.65 && conf >= minConfidence) {
      patterns.push({
        id: "hesitation-loss",
        title: "Hesitation ignored",
        description: `Trades where pre-flight hesitation was flagged lost ${(lossRate * 100).toFixed(0)}% of the time.`,
        confidence: conf,
        evidence: { hesitationTrades: hesTotal, lossRate, losses: hesLosses },
        category: "emotion",
      });
    }
  }

  if (sizeCreepCount >= 3 && sizeCreepAfterWin >= 2) {
    const conf = Math.min(0.8, 0.4 + sizeCreepAfterWin * 0.08);
    if (conf >= minConfidence) {
      patterns.push({
        id: "size-creep",
        title: "Size creep after wins",
        description: `${sizeCreepAfterWin} size-ups after winning trades in the last ${trades.length} trades.`,
        confidence: conf,
        evidence: { sizeCreepCount, sizeCreepAfterWin, sampleSize: trades.length },
        category: "size",
      });
    }
  }

  if (noSetupLosses.count >= 5) {
    const conf = Math.min(0.8, 0.4 + noSetupLosses.count * 0.04);
    if (conf >= minConfidence) {
      patterns.push({
        id: "no-setup",
        title: "Trades without setups lose",
        description: `${noSetupLosses.count} trades had no setup. Net ${noSetupLosses.pnlR.toFixed(2)}R.`,
        confidence: conf,
        evidence: { count: noSetupLosses.count, totalR: noSetupLosses.pnlR },
        category: "behavior",
      });
    }
  }

  if (tradesWithoutCheckIn >= 5) {
    const conf = Math.min(0.7, 0.4 + tradesWithoutCheckIn * 0.03);
    if (conf >= minConfidence) {
      patterns.push({
        id: "no-checkin",
        title: "Skipping pre-flight",
        description: `${tradesWithoutCheckIn} of ${trades.length} trades had no pre-flight check-in.`,
        confidence: conf,
        evidence: { noCheckIn: tradesWithoutCheckIn, total: trades.length },
        category: "ritual",
      });
    }
  }

  if (lateNightTrades >= 3) {
    const lossRate = lateNightLosses / lateNightTrades;
    const conf = Math.min(0.75, 0.4 + lateNightTrades * 0.05);
    if (lossRate > 0.6 && conf >= minConfidence) {
      patterns.push({
        id: "late-night",
        title: "Late-night losses",
        description: `${lateNightTrades} trades between 22:00-06:00 UTC. Loss rate ${(lossRate * 100).toFixed(0)}%.`,
        confidence: conf,
        evidence: { lateNightTrades, lateNightLosses },
        category: "tempo",
      });
    }
  }

  patterns.sort((a, b) => b.confidence - a.confidence);

  if (options.persist) {
    for (const p of patterns) {
      try {
        await prisma.aIPattern.create({
          data: {
            userId,
            title: p.title,
            description: p.description,
            confidence: p.confidence,
            evidence: p.evidence as unknown as object,
          },
        });
      } catch {
        // Idempotency: skip if a write fails; new patterns surface weekly.
      }
    }
  }

  return {
    patterns,
    sampleSize: trades.length,
    runAt: new Date(),
  };
}
