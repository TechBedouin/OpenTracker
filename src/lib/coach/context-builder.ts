import { prisma } from "@/lib/db";
import { Decimal } from "decimal.js";

export interface CoachContext {
  winRate: string;
  avgR: string;
  streak: string;
  goals: string;
  rules: string;
  recentTrades: string;
  todaysCheckIns: string;
  drawdown: string;
  sessionContext: string;
  fullRecentTrades: Array<{
    id: string;
    pair: string;
    direction: string;
    session: string | null;
    pnlR: number;
    emotion: string | null;
    pnl: number;
    entryTime: string;
    why: string;
  }>;
  openPositionCount: number;
  todayPnl: number;
  totalTrades: number;
  accountSummary: {
    id: string;
    name: string;
    currency: string;
    currentBalance: number | null;
    dailyDD: number | null;
  } | null;
}

function getCurrentSession(now: Date): string {
  const hour = now.getUTCHours();
  if (hour >= 0 && hour < 7) return "Asia";
  if (hour >= 7 && hour < 12) return "London";
  if (hour >= 12 && hour < 16) return "NY";
  if (hour >= 16 && hour < 21) return "Overlap";
  return "Off-hours";
}

export async function buildCoachContext(userId: string): Promise<CoachContext> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [trades, openTrades, accounts, goals, setups, checkIns, todayAgg] =
    await Promise.all([
      prisma.trade.findMany({
        where: { userId, status: "CLOSED", entryTime: { gte: since } },
        orderBy: { entryTime: "desc" },
        take: 40,
        select: {
          id: true,
          pair: true,
          direction: true,
          session: true,
          pnlR: true,
          pnl: true,
          emotionEntry: true,
          entryTime: true,
          whyITookThis: true,
        },
      }),
      prisma.trade.count({ where: { userId, status: "OPEN" } }),
      prisma.account.findMany({
        where: { userId, archivedAt: null, status: "ACTIVE" },
        orderBy: { createdAt: "asc" },
        take: 1,
        select: {
          id: true,
          name: true,
          currency: true,
          currentBalance: true,
          dailyDDLimit: true,
        },
      }),
      prisma.goal.findMany({
        where: { userId, isActive: true },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { title: true, type: true, frequency: true, category: true },
      }),
      prisma.setup.findMany({
        where: { userId, status: { not: "RETIRED" } },
        orderBy: { name: "asc" },
        take: 8,
        include: { rules: { take: 3, orderBy: { order: "asc" } } },
      }),
      prisma.checkIn.findMany({
        where: { userId, createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          type: true,
          mood: true,
          energy: true,
          fomo: true,
          hesitation: true,
          dqs: true,
          lesson: true,
        },
      }),
      prisma.trade.aggregate({
        where: {
          userId,
          status: "CLOSED",
          exitTime: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        },
        _sum: { pnl: true },
      }),
    ]);

  const totalTrades = await prisma.trade.count({
    where: { userId, status: "CLOSED" },
  });

  let wins = 0;
  let totalR = new Decimal(0);
  const lastResults: boolean[] = [];
  for (const t of trades) {
    const r = t.pnlR ? new Decimal(t.pnlR.toString()) : new Decimal(0);
    totalR = totalR.plus(r);
    if (r.gt(0)) {
      wins += 1;
      lastResults.push(true);
    } else if (r.lt(0)) {
      lastResults.push(false);
    }
  }
  const winRate = trades.length > 0 ? (wins / trades.length) * 100 : 0;
  const avgR = trades.length > 0 ? totalR.toNumber() / trades.length : 0;

  let streak = "0W/0L (no data)";
  if (lastResults.length > 0) {
    const first = lastResults[0];
    let count = 0;
    for (const r of lastResults) {
      if (r === first) count += 1;
      else break;
    }
    streak = `${count}${first ? "W" : "L"}`;
  }

  const recentLines: string[] = [];
  for (const t of trades.slice(0, 15)) {
    const r = t.pnlR ? Number(t.pnlR.toString()) : 0;
    const rStr = r > 0 ? `+${r.toFixed(2)}R` : `${r.toFixed(2)}R`;
    const date = new Date(t.entryTime).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    const why = (t.whyITookThis ?? "").slice(0, 60);
    recentLines.push(
      `${date} ${t.pair} ${t.direction} ${rStr}${t.emotionEntry ? ` [${t.emotionEntry}]` : ""}${why ? ` — "${why}${why.length === 60 ? "…" : ""}"` : ""}`,
    );
  }

  const goalLines = goals.length
    ? goals.map((g) => `${g.title} (${g.frequency.toLowerCase()})`).join("; ")
    : "no active goals";

  const ruleLines: string[] = [];
  for (const s of setups) {
    for (const r of s.rules) {
      ruleLines.push(`[${s.name}] ${r.humanText}`);
    }
  }
  const rules = ruleLines.length
    ? ruleLines.slice(0, 12).join(" | ")
    : "no documented rules yet";

  const checkInLines: string[] = [];
  for (const c of checkIns) {
    const mood = c.mood !== null ? `mood ${c.mood}/10` : "";
    const energy = c.energy !== null ? `energy ${c.energy}/10` : "";
    const fomo = c.fomo ? "FOMO" : "";
    const hes = c.hesitation ? "hesitation" : "";
    const dqs = c.dqs !== null ? `DQS ${c.dqs}` : "";
    const parts = [mood, energy, fomo, hes, dqs].filter(Boolean);
    checkInLines.push(`${c.type}: ${parts.join(", ") || "no data"}`);
  }
  const todaysCheckIns = checkInLines.length
    ? checkInLines.join(" | ")
    : "no check-ins yet today";

  const account = accounts[0] ?? null;
  const drawdown = account
    ? `Daily limit ${account.dailyDDLimit.toString()}%, equity ${account.currentBalance ? new Decimal(account.currentBalance.toString()).toFixed(2) : "—"}`
    : "no active account";

  const sessionContext = `Right now: ${getCurrentSession(new Date())} session.`;

  const todayPnl = todayAgg._sum.pnl
    ? new Decimal(todayAgg._sum.pnl.toString()).toNumber()
    : 0;

  return {
    winRate: `${winRate.toFixed(1)}% across ${trades.length} trades (30d)`,
    avgR: `${avgR >= 0 ? "+" : ""}${avgR.toFixed(2)}R per trade`,
    streak,
    goals: goalLines,
    rules,
    recentTrades: recentLines.length ? recentLines.join(" | ") : "no recent trades",
    todaysCheckIns,
    drawdown,
    sessionContext,
    fullRecentTrades: trades.slice(0, 12).map((t) => ({
      id: t.id,
      pair: t.pair,
      direction: t.direction,
      session: t.session,
      pnlR: t.pnlR ? Number(t.pnlR.toString()) : 0,
      pnl: t.pnl ? Number(t.pnl.toString()) : 0,
      emotion: t.emotionEntry,
      entryTime: t.entryTime.toISOString(),
      why: (t.whyITookThis ?? "").slice(0, 80),
    })),
    openPositionCount: openTrades,
    todayPnl,
    totalTrades,
    accountSummary: account
      ? {
          id: account.id,
          name: account.name,
          currency: account.currency,
          currentBalance: account.currentBalance
            ? Number(account.currentBalance.toString())
            : null,
          dailyDD: Number(account.dailyDDLimit.toString()),
        }
      : null,
  };
}
