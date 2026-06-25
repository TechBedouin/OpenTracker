import { aiComplete, type AIMessage } from "@/lib/ai";
import { prisma } from "@/lib/db";
import { Decimal } from "decimal.js";
import { WEEKLY_REVIEW_SYSTEM_PROMPT } from "@/lib/coach/system-prompts";

export interface WeeklyReviewResult {
  period: string;
  weekOf: Date;
  weekEnd: Date;
  content: string;
  metrics: {
    totalTrades: number;
    wins: number;
    losses: number;
    winRate: number;
    totalR: number;
    avgR: number;
    bestTrade: { id: string; pnlR: number; pair: string; date: string } | null;
    worstTrade: { id: string; pnlR: number; pair: string; date: string } | null;
    bySession: Array<{ session: string; total: number; wins: number; winRate: number; totalR: number }>;
    byPair: Array<{ pair: string; total: number; wins: number; winRate: number; totalR: number }>;
    byDay: Array<{ dayOfWeek: number; total: number; wins: number; winRate: number }>;
  };
  focusAreas: string[];
}

function startOfWeek(d: Date): Date {
  const day = d.getUTCDay();
  const diff = (day + 6) % 7;
  const start = new Date(d);
  start.setUTCDate(d.getUTCDate() - diff);
  start.setUTCHours(0, 0, 0, 0);
  return start;
}

function endOfWeek(d: Date): Date {
  const start = startOfWeek(d);
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 7);
  end.setUTCHours(0, 0, 0, 0);
  return end;
}

export function getCurrentWeekPeriod(now: Date = new Date()): string {
  const start = startOfWeek(now);
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);
  const y = start.getUTCFullYear();
  const startMonth = start.getUTCMonth() + 1;
  return `${y}-${String(startMonth).padStart(2, "0")}-W${getWeekNumber(start)}`;
}

function getWeekNumber(d: Date): number {
  const target = new Date(d.valueOf());
  const dayNr = (d.getUTCDay() + 6) % 7;
  target.setUTCDate(target.getUTCDate() - dayNr + 3);
  const firstThursday = target.valueOf();
  target.setUTCMonth(0, 1);
  if (target.getUTCDay() !== 4) {
    target.setUTCMonth(0, 1 + ((4 - target.getUTCDay()) + 7) % 7);
  }
  return 1 + Math.ceil((firstThursday - target.valueOf()) / 604800000);
}

export async function buildWeeklyReviewMetrics(
  userId: string,
  weekOf: Date,
): Promise<WeeklyReviewResult["metrics"]> {
  const start = startOfWeek(weekOf);
  const end = endOfWeek(weekOf);
  const trades = await prisma.trade.findMany({
    where: {
      userId,
      status: "CLOSED",
      entryTime: { gte: start, lt: end },
    },
    select: {
      id: true,
      pair: true,
      pnlR: true,
      session: true,
      entryTime: true,
    },
    orderBy: { entryTime: "asc" },
  });

  const bySessionMap: Record<string, { total: number; wins: number; totalR: Decimal }> = {};
  const byPairMap: Record<string, { total: number; wins: number; totalR: Decimal }> = {};
  const byDayMap: Record<number, { total: number; wins: number }> = {};
  let totalR = new Decimal(0);
  let wins = 0;
  let losses = 0;
  let bestTrade: WeeklyReviewResult["metrics"]["bestTrade"] = null;
  let worstTrade: WeeklyReviewResult["metrics"]["worstTrade"] = null;
  for (const t of trades) {
    const r = t.pnlR ? new Decimal(t.pnlR.toString()) : new Decimal(0);
    totalR = totalR.plus(r);
    if (r.gt(0)) wins += 1;
    else if (r.lt(0)) losses += 1;
    if (t.session) {
      const s = bySessionMap[t.session] ?? { total: 0, wins: 0, totalR: new Decimal(0) };
      s.total += 1;
      s.totalR = s.totalR.plus(r);
      if (r.gt(0)) s.wins += 1;
      bySessionMap[t.session] = s;
    }
    const p = byPairMap[t.pair] ?? { total: 0, wins: 0, totalR: new Decimal(0) };
    p.total += 1;
    p.totalR = p.totalR.plus(r);
    if (r.gt(0)) p.wins += 1;
    byPairMap[t.pair] = p;
    const day = t.entryTime.getUTCDay();
    const d = byDayMap[day] ?? { total: 0, wins: 0 };
    d.total += 1;
    if (r.gt(0)) d.wins += 1;
    byDayMap[day] = d;
    const rNum = r.toNumber();
    const dateStr = t.entryTime.toISOString();
    if (!bestTrade || rNum > bestTrade.pnlR) {
      bestTrade = { id: t.id, pnlR: rNum, pair: t.pair, date: dateStr };
    }
    if (!worstTrade || rNum < worstTrade.pnlR) {
      worstTrade = { id: t.id, pnlR: rNum, pair: t.pair, date: dateStr };
    }
  }
  const total = wins + losses;
  const winRate = total > 0 ? (wins / total) * 100 : 0;
  const avgR = trades.length > 0 ? totalR.toNumber() / trades.length : 0;

  return {
    totalTrades: trades.length,
    wins,
    losses,
    winRate,
    totalR: totalR.toNumber(),
    avgR,
    bestTrade,
    worstTrade,
    bySession: Object.entries(bySessionMap).map(([session, s]) => ({
      session,
      total: s.total,
      wins: s.wins,
      winRate: s.total > 0 ? (s.wins / s.total) * 100 : 0,
      totalR: s.totalR.toNumber(),
    })),
    byPair: Object.entries(byPairMap).map(([pair, p]) => ({
      pair,
      total: p.total,
      wins: p.wins,
      winRate: p.total > 0 ? (p.wins / p.total) * 100 : 0,
      totalR: p.totalR.toNumber(),
    })),
    byDay: Object.entries(byDayMap).map(([day, d]) => ({
      dayOfWeek: Number(day),
      total: d.total,
      wins: d.wins,
      winRate: d.total > 0 ? (d.wins / d.total) * 100 : 0,
    })),
  };
}

export async function generateWeeklyReview(
  userId: string,
  options: { weekOf?: Date; period?: string; persist?: boolean } = {},
): Promise<WeeklyReviewResult> {
  const weekOf = options.weekOf ?? new Date();
  const start = startOfWeek(weekOf);
  const end = endOfWeek(weekOf);
  const period = options.period ?? getCurrentWeekPeriod(weekOf);
  const metrics = await buildWeeklyReviewMetrics(userId, weekOf);

  const tradeDetails = await prisma.trade.findMany({
    where: {
      userId,
      status: "CLOSED",
      entryTime: { gte: start, lt: end },
    },
    select: {
      id: true,
      pair: true,
      direction: true,
      session: true,
      pnlR: true,
      confidenceEntry: true,
      emotionEntry: true,
      entryTime: true,
      whyITookThis: true,
      lessonsLearned: true,
      tags: true,
    },
    orderBy: { entryTime: "asc" },
  });

  const formatTrade = (t: (typeof tradeDetails)[number]) => {
    const r = t.pnlR ? Number(t.pnlR.toString()) : 0;
    const date = new Date(t.entryTime).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
    const why = t.whyITookThis ? ` | why: "${t.whyITookThis.slice(0, 80)}${t.whyITookThis.length > 80 ? "…" : ""}"` : "";
    return `Trade ${t.id.slice(0, 8)} — ${date} ${t.pair} ${t.direction} ${t.session ?? ""} ${r >= 0 ? "+" : ""}${r.toFixed(2)}R${why}`;
  };
  const tradeLines = tradeDetails.length
    ? tradeDetails.map(formatTrade).join("\n")
    : "No closed trades this week.";

  const systemWithContext = WEEKLY_REVIEW_SYSTEM_PROMPT
    .replace("{date range}", `${start.toISOString().slice(0, 10)} → ${end.toISOString().slice(0, 10)}`);

  const userPrompt = `Week summary for ${period}:
- Total trades: ${metrics.totalTrades}
- Wins / Losses: ${metrics.wins} / ${metrics.losses}
- Win rate: ${metrics.winRate.toFixed(1)}%
- Total R: ${metrics.totalR.toFixed(2)}R
- Avg R / trade: ${metrics.avgR.toFixed(2)}R

By session:
${metrics.bySession.map((s) => `- ${s.session}: ${s.total} trades, ${s.winRate.toFixed(0)}% WR, ${s.totalR.toFixed(2)}R`).join("\n") || "- (no session data)"}

By pair:
${metrics.byPair.map((p) => `- ${p.pair}: ${p.total} trades, ${p.winRate.toFixed(0)}% WR, ${p.totalR.toFixed(2)}R`).join("\n") || "- (no pair data)"}

Trade log:
${tradeLines}

Write the weekly review in markdown. Lead with the number, then the story. Cite specific trades. Identify one hidden pattern. Suggest 2-3 next-week process targets. No flattery. No financial advice.`;

  const messages: AIMessage[] = [{ role: "user", content: userPrompt }];
  const response = await aiComplete({
    system: systemWithContext,
    messages,
    temperature: 0.7,
    maxTokens: 1800,
  });

  const content = response.content;

  let focusAreas: string[] = [];
  const focusMatch = content.match(/## Next Week['']?s Focus[\s\S]*?(?=\n##|$)/i);
  if (focusMatch) {
    focusAreas = focusMatch[0]
      .split("\n")
      .filter((l) => l.match(/^[-*]\s+/))
      .map((l) => l.replace(/^[-*]\s+/, "").trim())
      .slice(0, 5);
  }

  if (options.persist) {
    await prisma.aIReview.create({
      data: {
        userId,
        period,
        type: "WEEKLY",
        content,
        focusAreas: focusAreas as unknown as object,
        metrics: {
          ...metrics,
          bestTrade: metrics.bestTrade,
          worstTrade: metrics.worstTrade,
        } as unknown as object,
      },
    });
  }

  return {
    period,
    weekOf: start,
    weekEnd: new Date(end.getTime() - 1),
    content,
    metrics,
    focusAreas,
  };
}
