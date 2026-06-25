import { Decimal } from "decimal.js";

import type { Trade } from "@prisma/client";

export type TimeQuadrant =
  | "QUICK_WIN"
  | "HELD_WINNER"
  | "SCALP_LOSS"
  | "BAG_HOLDER"
  | "NEUTRAL";

export interface TimeInTradePoint {
  tradeId: string;
  pair: string;
  minutes: number;
  logMinutes: number;
  rMultiple: number;
  pnl: number;
  quadrant: TimeQuadrant;
  direction: "LONG" | "SHORT";
}

export interface TimeInTradeStats {
  points: TimeInTradePoint[];
  medianMinutes: number;
  medianR: number;
  medianMinutesByQuadrant: Record<TimeQuadrant, number>;
  medianRByQuadrant: Record<TimeQuadrant, number>;
  countByQuadrant: Record<TimeQuadrant, number>;
  totalTrades: number;
  boundaries: {
    quickMin: number;
    heldMin: number;
  };
}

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

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1]! + sorted[mid]!) / 2;
  }
  return sorted[mid]!;
}

export function classifyTimeInTrade(
  minutes: number,
  r: number,
  quickMin: number,
  heldMin: number
): TimeQuadrant {
  if (r > 0) {
    if (minutes <= quickMin) return "QUICK_WIN";
    return "HELD_WINNER";
  }
  if (r < 0) {
    if (minutes <= quickMin) return "SCALP_LOSS";
    if (minutes >= heldMin) return "BAG_HOLDER";
    return "NEUTRAL";
  }
  return "NEUTRAL";
}

export function buildTimeInTrade(
  trades: Trade[],
  options: {
    quickMin?: number;
    heldMin?: number;
    limit?: number;
  } = {}
): TimeInTradeStats {
  const quickMin = options.quickMin ?? 15;
  const heldMin = options.heldMin ?? 240;
  const limit = options.limit ?? 500;

  const closed = trades.filter(
    (t) =>
      t.status === "CLOSED" &&
      t.exitTime !== null &&
      t.entryTime !== null
  );

  const points: TimeInTradePoint[] = [];
  for (const t of closed) {
    const minutes = Math.max(
      0.5,
      ((t.exitTime as Date).getTime() - (t.entryTime as Date).getTime()) /
        60000
    );
    const r = toNumber(t.pnlR) ?? 0;
    const pnl = toNumber(t.pnl) ?? 0;
    const quadrant = classifyTimeInTrade(minutes, r, quickMin, heldMin);
    points.push({
      tradeId: t.id,
      pair: t.pair,
      minutes,
      logMinutes: Math.log10(Math.max(0.5, minutes)),
      rMultiple: r,
      pnl,
      quadrant,
      direction: t.direction as "LONG" | "SHORT",
    });
  }

  points.sort((a, b) => b.minutes - a.minutes);
  const trimmed = points.slice(0, limit);

  const countByQuadrant: Record<TimeQuadrant, number> = {
    QUICK_WIN: 0,
    HELD_WINNER: 0,
    SCALP_LOSS: 0,
    BAG_HOLDER: 0,
    NEUTRAL: 0,
  };
  const rByQuadrant: Record<TimeQuadrant, number[]> = {
    QUICK_WIN: [],
    HELD_WINNER: [],
    SCALP_LOSS: [],
    BAG_HOLDER: [],
    NEUTRAL: [],
  };
  const minByQuadrant: Record<TimeQuadrant, number[]> = {
    QUICK_WIN: [],
    HELD_WINNER: [],
    SCALP_LOSS: [],
    BAG_HOLDER: [],
    NEUTRAL: [],
  };
  for (const p of points) {
    countByQuadrant[p.quadrant] += 1;
    rByQuadrant[p.quadrant].push(p.rMultiple);
    minByQuadrant[p.quadrant].push(p.minutes);
  }

  const medianRByQuadrant: Record<TimeQuadrant, number> = {
    QUICK_WIN: median(rByQuadrant.QUICK_WIN),
    HELD_WINNER: median(rByQuadrant.HELD_WINNER),
    SCALP_LOSS: median(rByQuadrant.SCALP_LOSS),
    BAG_HOLDER: median(rByQuadrant.BAG_HOLDER),
    NEUTRAL: median(rByQuadrant.NEUTRAL),
  };
  const medianMinutesByQuadrant: Record<TimeQuadrant, number> = {
    QUICK_WIN: median(minByQuadrant.QUICK_WIN),
    HELD_WINNER: median(minByQuadrant.HELD_WINNER),
    SCALP_LOSS: median(minByQuadrant.SCALP_LOSS),
    BAG_HOLDER: median(minByQuadrant.BAG_HOLDER),
    NEUTRAL: median(minByQuadrant.NEUTRAL),
  };

  return {
    points: trimmed,
    medianMinutes: median(points.map((p) => p.minutes)),
    medianR: median(points.map((p) => p.rMultiple)),
    medianMinutesByQuadrant,
    medianRByQuadrant,
    countByQuadrant,
    totalTrades: points.length,
    boundaries: { quickMin, heldMin },
  };
}

void Decimal;
