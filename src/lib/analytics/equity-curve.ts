import { Decimal } from "decimal.js";

import type { Trade } from "@prisma/client";

export interface EquityPoint {
  date: string;
  equity: number;
  highWater: number;
  drawdownPct: number;
  drawdownDollars: number;
  tradePnl: number;
  tradeId: string | null;
  tradeR: number | null;
  cumR: number;
}

export interface EquityCurve {
  points: EquityPoint[];
  startingBalance: number;
  endingBalance: number;
  highWater: number;
  maxDrawdownPct: number;
  maxDrawdownDollars: number;
  totalPnl: number;
  totalR: number;
  winCount: number;
  lossCount: number;
}

export type EquityMode = "dollars" | "r" | "percent";

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  if (typeof (value as { toNumber?: () => number }).toNumber === "function") {
    return (value as { toNumber: () => number }).toNumber();
  }
  return null;
}

export function buildEquityCurve(
  trades: Trade[],
  options: { startingBalance?: number; mode?: EquityMode } = {}
): EquityCurve {
  const startingBalance = options.startingBalance ?? 0;
  const mode: EquityMode = options.mode ?? "dollars";

  const sorted = [...trades]
    .filter((t) => t.exitTime !== null)
    .sort(
      (a, b) =>
        (a.exitTime as Date).getTime() - (b.exitTime as Date).getTime()
    );

  if (sorted.length === 0) {
    return {
      points: [],
      startingBalance,
      endingBalance: startingBalance,
      highWater: startingBalance,
      maxDrawdownPct: 0,
      maxDrawdownDollars: 0,
      totalPnl: 0,
      totalR: 0,
      winCount: 0,
      lossCount: 0,
    };
  }

  let running = new Decimal(startingBalance);
  let cumR = new Decimal(0);
  let highWater = running;
  let maxDrawdownPct = 0;
  let maxDrawdownDollars = 0;
  let totalPnl = new Decimal(0);
  let totalR = new Decimal(0);
  let winCount = 0;
  let lossCount = 0;
  const points: EquityPoint[] = [];

  for (const t of sorted) {
    const pnl = toNumber(t.pnl) ?? 0;
    const r = toNumber(t.pnlR) ?? 0;
    running = running.plus(pnl);
    cumR = cumR.plus(r);
    totalPnl = totalPnl.plus(pnl);
    totalR = totalR.plus(r);
    if (r > 0) winCount += 1;
    else if (r < 0) lossCount += 1;
    if (running.gt(highWater)) highWater = running;

    const ddDollars = highWater.minus(running);
    const ddPct = highWater.gt(0)
      ? ddDollars.div(highWater).times(100).toNumber()
      : 0;
    if (ddPct > maxDrawdownPct) {
      maxDrawdownPct = ddPct;
      maxDrawdownDollars = ddDollars.toNumber();
    }

    points.push({
      date: (t.exitTime as Date).toISOString(),
      equity: running.toNumber(),
      highWater: highWater.toNumber(),
      drawdownPct: ddPct,
      drawdownDollars: ddDollars.toNumber(),
      tradePnl: pnl,
      tradeId: t.id,
      tradeR: r,
      cumR: cumR.toNumber(),
    });
  }

  void mode;

  return {
    points,
    startingBalance,
    endingBalance: running.toNumber(),
    highWater: highWater.toNumber(),
    maxDrawdownPct,
    maxDrawdownDollars,
    totalPnl: totalPnl.toNumber(),
    totalR: totalR.toNumber(),
    winCount,
    lossCount,
  };
}

export function buildDailyEquityBuckets(
  curve: EquityCurve
): Array<{ date: string; equity: number; drawdownPct: number; pnl: number }> {
  const buckets = new Map<
    string,
    { date: string; equity: number; drawdownPct: number; pnl: number }
  >();
  for (const point of curve.points) {
    const day = point.date.slice(0, 10);
    const existing = buckets.get(day);
    if (existing) {
      existing.equity = point.equity;
      existing.drawdownPct = point.drawdownPct;
      existing.pnl += point.tradePnl;
    } else {
      buckets.set(day, {
        date: day,
        equity: point.equity,
        drawdownPct: point.drawdownPct,
        pnl: point.tradePnl,
      });
    }
  }
  return Array.from(buckets.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );
}

export function buildDrawdownSeries(
  curve: EquityCurve
): Array<{ date: string; drawdownPct: number }> {
  return curve.points.map((p) => ({
    date: p.date,
    drawdownPct: p.drawdownPct,
  }));
}
