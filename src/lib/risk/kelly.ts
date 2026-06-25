import { Decimal } from "decimal.js";

export interface KellyInput {
  winRate: number;
  avgWinR: number;
  avgLossR: number;
}

export interface KellyResult {
  full: number;
  half: number;
  quarter: number;
  edge: number;
  hasPositiveEdge: boolean;
  expectedValueR: number;
}

export function calculateKelly(input: KellyInput): KellyResult {
  const p = clampPct(input.winRate);
  const q = 1 - p;
  const winR = toFinite(input.avgWinR, 0);
  const lossR = toFinite(input.avgLossR, 0);

  if (lossR <= 0) {
    return {
      full: 0,
      half: 0,
      quarter: 0,
      edge: 0,
      hasPositiveEdge: false,
      expectedValueR: 0,
    };
  }

  const b = winR / lossR;
  const edge = p * b - q;
  const f = edge / b;

  const full = clampFraction(f);
  const half = full / 2;
  const quarter = full / 4;

  const evR = p * winR - q * lossR;

  return {
    full,
    half,
    quarter,
    edge,
    hasPositiveEdge: edge > 0,
    expectedValueR: evR,
  };
}

export function kellyFromTrades(
  wins: number,
  losses: number,
  avgWinR: number,
  avgLossR: number,
): KellyResult {
  const total = wins + losses;
  if (total === 0) {
    return {
      full: 0,
      half: 0,
      quarter: 0,
      edge: 0,
      hasPositiveEdge: false,
      expectedValueR: 0,
    };
  }
  return calculateKelly({
    winRate: (wins / total) * 100,
    avgWinR,
    avgLossR,
  });
}

export interface TradeRMultiple {
  rMultiple: number;
}

export function empiricalKelly(trades: ReadonlyArray<TradeRMultiple>): KellyResult {
  if (trades.length === 0) {
    return {
      full: 0,
      half: 0,
      quarter: 0,
      edge: 0,
      hasPositiveEdge: false,
      expectedValueR: 0,
    };
  }

  let wins = 0;
  let totalWinR = new Decimal(0);
  let totalLossR = new Decimal(0);
  let losses = 0;

  for (const trade of trades) {
    const r = new Decimal(trade.rMultiple);
    if (r.gt(0)) {
      wins += 1;
      totalWinR = totalWinR.plus(r);
    } else if (r.lt(0)) {
      losses += 1;
      totalLossR = totalLossR.plus(r.abs());
    }
  }

  const winCount = wins;
  const lossCount = losses;
  const total = winCount + lossCount;
  if (total === 0 || lossCount === 0) {
    return {
      full: 0,
      half: 0,
      quarter: 0,
      edge: 0,
      hasPositiveEdge: false,
      expectedValueR: 0,
    };
  }

  const winRate = winCount / total;
  const avgWinR = totalWinR.dividedBy(winCount).toNumber();
  const avgLossR = totalLossR.dividedBy(lossCount).toNumber();

  return calculateKelly({
    winRate: winRate * 100,
    avgWinR,
    avgLossR,
  });
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(value, 0), 100) / 100;
}

function toFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clampFraction(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  return Math.min(value, 1);
}
