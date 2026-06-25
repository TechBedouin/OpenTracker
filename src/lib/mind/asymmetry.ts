import { prisma } from "@/lib/db";

export interface AsymmetryInput {
  userId: string;
  accountId?: string;
  fromDate?: Date;
  toDate?: Date;
}

export interface AsymmetryResult {
  totalTrades: number;
  wins: number;
  losses: number;
  breakEven: number;
  winRate: number;
  avgR: number;
  profitFactor: number;
  expectancy: number;
  bestHour: string | null;
  bestDay: string | null;
  bestPair: string | null;
}

interface TradeRow {
  id: string;
  pair: string;
  pnl: number | null;
  pnlR: number | null;
  exitTime: Date | null;
  entryTime: Date;
  direction: "LONG" | "SHORT";
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  if (typeof (value as { toNumber?: () => number }).toNumber === "function") {
    return (value as { toNumber: () => number }).toNumber();
  }
  return null;
}

export async function computeAsymmetry(input: AsymmetryInput): Promise<AsymmetryResult> {
  const trades = await prisma.trade.findMany({
    where: {
      userId: input.userId,
      status: "CLOSED",
      ...(input.accountId ? { accountId: input.accountId } : {}),
      ...(input.fromDate || input.toDate
        ? {
            exitTime: {
              ...(input.fromDate ? { gte: input.fromDate } : {}),
              ...(input.toDate ? { lte: input.toDate } : {}),
            },
          }
        : {}),
    },
    select: {
      id: true,
      pair: true,
      pnl: true,
      pnlR: true,
      entryTime: true,
      exitTime: true,
      direction: true,
    },
    orderBy: { entryTime: "asc" },
  });

  if (trades.length === 0) {
    return {
      totalTrades: 0,
      wins: 0,
      losses: 0,
      breakEven: 0,
      winRate: 0,
      avgR: 0,
      profitFactor: 0,
      expectancy: 0,
      bestHour: null,
      bestDay: null,
      bestPair: null,
    };
  }

  const rows: TradeRow[] = trades.map((t) => ({
    id: t.id,
    pair: t.pair,
    pnl: toNumber(t.pnl),
    pnlR: toNumber(t.pnlR),
    entryTime: t.entryTime,
    exitTime: t.exitTime,
    direction: t.direction as "LONG" | "SHORT",
  }));

  const rValues = rows.map((r) => r.pnlR ?? 0);
  const wins = rValues.filter((r) => r > 0);
  const losses = rValues.filter((r) => r < 0);
  const breakEven = rValues.filter((r) => r === 0);

  const totalProfit = wins.reduce((a, b) => a + b, 0);
  const totalLoss = Math.abs(losses.reduce((a, b) => a + b, 0));
  const profitFactor = totalLoss > 0 ? totalProfit / totalLoss : totalProfit > 0 ? 99 : 0;
  const avgR = rValues.reduce((a, b) => a + b, 0) / rValues.length;
  const winRate = wins.length / rValues.length;

  return {
    totalTrades: rValues.length,
    wins: wins.length,
    losses: losses.length,
    breakEven: breakEven.length,
    winRate,
    avgR,
    profitFactor: Number.isFinite(profitFactor) ? Number(profitFactor.toFixed(2)) : 0,
    expectancy: Number(avgR.toFixed(2)),
    bestHour: bestKey(rows, (r) => r.entryTime.getUTCHours().toString().padStart(2, "0")),
    bestDay: bestKey(
      rows,
      (r) =>
        ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][r.entryTime.getUTCDay()] ??
        "SUN"
    ),
    bestPair: bestKey(rows, (r) => r.pair),
  };
}

function bestKey(
  rows: TradeRow[],
  keyFn: (row: TradeRow) => string
): string | null {
  const buckets = new Map<string, { sum: number; count: number }>();
  for (const row of rows) {
    const r = row.pnlR ?? 0;
    const k = keyFn(row);
    const current = buckets.get(k) ?? { sum: 0, count: 0 };
    current.sum += r;
    current.count += 1;
    buckets.set(k, current);
  }
  let bestKeyValue: string | null = null;
  let bestAvg = -Infinity;
  for (const [key, value] of buckets.entries()) {
    if (value.count < 3) continue;
    const avg = value.sum / value.count;
    if (avg > bestAvg) {
      bestAvg = avg;
      bestKeyValue = key;
    }
  }
  return bestKeyValue;
}
