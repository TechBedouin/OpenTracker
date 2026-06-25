import { Decimal } from "decimal.js";

import type { Trade } from "@prisma/client";

export interface ClosedTradeInput {
  pnl: number | null;
  pnlR: number | null;
  exitTime: Date | null;
  entryTime: Date;
  direction: "LONG" | "SHORT";
}

export interface KPISet {
  totalTrades: number;
  wins: number;
  losses: number;
  breakEven: number;
  winRate: number;
  profitFactor: number;
  expectancy: number;
  expectancyPct: number;
  avgWin: number;
  avgLoss: number;
  avgWinR: number;
  avgLossR: number;
  rrRatio: number;
  payOffRatio: number;
  sharpe: number;
  sortino: number;
  maxDrawdownPct: number;
  maxDrawdownDollars: number;
  currentDrawdownPct: number;
  maxConsecutiveWins: number;
  maxConsecutiveLosses: number;
  currentStreak: number;
  currentStreakType: "win" | "loss" | "none";
  recoveryFactor: number;
  avgTimeInTradeMin: number;
  totalPnl: number;
  totalR: number;
  bestTrade: { id: string; pnl: number } | null;
  worstTrade: { id: string; pnl: number } | null;
  bestDay: { date: string; pnl: number } | null;
  worstDay: { date: string; pnl: number } | null;
  netReturnPct: number;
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

export function calculateWinRate(trades: Trade[]): number {
  const closed = trades.filter((t) => t.status === "CLOSED");
  if (closed.length === 0) return 0;
  const wins = closed.filter((t) => toNumber(t.pnlR) !== null && (toNumber(t.pnlR) ?? 0) > 0);
  return (wins.length / closed.length) * 100;
}

export function calculateProfitFactor(trades: Trade[]): number {
  let grossProfit = new Decimal(0);
  let grossLoss = new Decimal(0);
  for (const t of trades) {
    const pnl = toNumber(t.pnl);
    if (pnl === null) continue;
    if (pnl > 0) grossProfit = grossProfit.plus(pnl);
    else if (pnl < 0) grossLoss = grossLoss.plus(Math.abs(pnl));
  }
  if (grossLoss.lte(0)) {
    if (grossProfit.gt(0)) return Number.POSITIVE_INFINITY;
    return 0;
  }
  return grossProfit.div(grossLoss).toNumber();
}

export function calculateExpectancy(trades: Trade[]): number {
  const closed = trades.filter((t) => t.pnlR !== null && t.pnlR !== undefined);
  if (closed.length === 0) return 0;
  const sum = closed.reduce((acc, t) => {
    const r = toNumber(t.pnlR) ?? 0;
    return acc.plus(r);
  }, new Decimal(0));
  return sum.div(closed.length).toNumber();
}

export function calculateExpectancyPct(trades: Trade[], avgRiskPct: number): number {
  if (avgRiskPct <= 0) return 0;
  return (calculateExpectancy(trades) * avgRiskPct) / 100;
}

export function calculateAvgWinLoss(trades: Trade[]): {
  avgWin: number;
  avgLoss: number;
  avgWinR: number;
  avgLossR: number;
  payOffRatio: number;
} {
  const wins = trades.filter((t) => toNumber(t.pnlR) !== null && (toNumber(t.pnlR) ?? 0) > 0);
  const losses = trades.filter((t) => toNumber(t.pnlR) !== null && (toNumber(t.pnlR) ?? 0) < 0);

  const sumWinR = wins.reduce(
    (acc, t) => acc.plus(toNumber(t.pnlR) ?? 0),
    new Decimal(0)
  );
  const sumLossR = losses.reduce(
    (acc, t) => acc.plus(Math.abs(toNumber(t.pnlR) ?? 0)),
    new Decimal(0)
  );
  const sumWinDollars = wins.reduce(
    (acc, t) => acc.plus(toNumber(t.pnl) ?? 0),
    new Decimal(0)
  );
  const sumLossDollars = losses.reduce(
    (acc, t) => acc.plus(Math.abs(toNumber(t.pnl) ?? 0)),
    new Decimal(0)
  );

  const avgWinR = wins.length > 0 ? sumWinR.div(wins.length).toNumber() : 0;
  const avgLossR = losses.length > 0 ? sumLossR.div(losses.length).toNumber() : 0;
  const avgWin = wins.length > 0 ? sumWinDollars.div(wins.length).toNumber() : 0;
  const avgLoss = losses.length > 0 ? sumLossDollars.div(losses.length).toNumber() : 0;

  const payOffRatio = avgLossR > 0 ? avgWinR / avgLossR : 0;

  return { avgWin, avgLoss, avgWinR, avgLossR, payOffRatio };
}

export function calculateRRRatio(trades: Trade[]): number {
  const { payOffRatio } = calculateAvgWinLoss(trades);
  return payOffRatio;
}

export function calculateSharpe(
  dailyReturns: number[],
  riskFreeRate: number = 0
): number {
  if (dailyReturns.length < 2) return 0;
  const n = dailyReturns.length;
  const mean = dailyReturns.reduce((s, r) => s + r, 0) / n;
  const variance =
    dailyReturns.reduce((s, r) => s + Math.pow(r - mean, 2), 0) / (n - 1);
  const std = Math.sqrt(variance);
  if (std === 0) return 0;
  return ((mean - riskFreeRate) / std) * Math.sqrt(252);
}

export function calculateSortino(
  dailyReturns: number[],
  riskFreeRate: number = 0
): number {
  if (dailyReturns.length < 2) return 0;
  const n = dailyReturns.length;
  const mean = dailyReturns.reduce((s, r) => s + r, 0) / n;
  const downside = dailyReturns
    .map((r) => Math.min(0, r - riskFreeRate))
    .map((r) => r * r);
  const downsideDeviation = Math.sqrt(downside.reduce((s, v) => s + v, 0) / n);
  if (downsideDeviation === 0) {
    if (mean > riskFreeRate) return Number.POSITIVE_INFINITY;
    return 0;
  }
  return ((mean - riskFreeRate) / downsideDeviation) * Math.sqrt(252);
}

export function calculateMaxDrawdown(equity: number[]): {
  maxDD: number;
  currentDD: number;
  maxDDDollars: number;
} {
  if (equity.length === 0) {
    return { maxDD: 0, currentDD: 0, maxDDDollars: 0 };
  }
  let peak = equity[0] as number;
  let maxDD = 0;
  let maxDDDollars = 0;
  let currentDD = 0;
  for (const value of equity) {
    if (value > peak) peak = value;
    if (peak === 0) continue;
    const ddPct = (peak - value) / peak;
    const ddDollars = peak - value;
    if (ddPct > maxDD) {
      maxDD = ddPct;
      maxDDDollars = ddDollars;
    }
    currentDD = ddPct;
  }
  return {
    maxDD: maxDD * 100,
    currentDD: currentDD * 100,
    maxDDDollars,
  };
}

export function calculateRecoveryFactor(trades: Trade[]): number {
  let netProfit = new Decimal(0);
  let maxDDPct = 0;
  let running = new Decimal(0);
  let peak = new Decimal(0);
  const sorted = [...trades]
    .filter((t) => t.exitTime !== null)
    .sort(
      (a, b) =>
        (a.exitTime as Date).getTime() - (b.exitTime as Date).getTime()
    );
  for (const t of sorted) {
    const pnl = toNumber(t.pnl);
    if (pnl === null) continue;
    running = running.plus(pnl);
    if (running.gt(peak)) peak = running;
    if (peak.gt(0)) {
      const dd = peak.minus(running).div(peak).toNumber();
      if (dd > maxDDPct) maxDDPct = dd;
    }
    netProfit = netProfit.plus(pnl);
  }
  if (maxDDPct === 0) {
    if (netProfit.gt(0)) return Number.POSITIVE_INFINITY;
    return 0;
  }
  return netProfit.div(peak.mul(maxDDPct)).toNumber();
}

export interface StreakInfo {
  currentStreak: number;
  currentStreakType: "win" | "loss" | "none";
  maxWins: number;
  maxLosses: number;
  streakConditionalWinRate: number;
}

export function calculateStreaks(trades: Trade[]): StreakInfo {
  const closed = trades
    .filter((t) => t.status === "CLOSED" && t.exitTime !== null)
    .sort(
      (a, b) =>
        (a.exitTime as Date).getTime() - (b.exitTime as Date).getTime()
    );

  if (closed.length === 0) {
    return {
      currentStreak: 0,
      currentStreakType: "none",
      maxWins: 0,
      maxLosses: 0,
      streakConditionalWinRate: 0,
    };
  }

  let maxWins = 0;
  let maxLosses = 0;
  let runWins = 0;
  let runLosses = 0;

  for (const t of closed) {
    const r = toNumber(t.pnlR);
    if (r === null || r === 0) {
      runWins = 0;
      runLosses = 0;
      continue;
    }
    if (r > 0) {
      runWins += 1;
      runLosses = 0;
      if (runWins > maxWins) maxWins = runWins;
    } else {
      runLosses += 1;
      runWins = 0;
      if (runLosses > maxLosses) maxLosses = runLosses;
    }
  }

  const lastTrade = closed[closed.length - 1];
  const lastR = lastTrade ? toNumber(lastTrade.pnlR) : null;
  let currentStreakType: "win" | "loss" | "none" = "none";
  let currentStreak = 0;
  if (lastR !== null && lastR > 0) {
    currentStreakType = "win";
    currentStreak = runWins;
  } else if (lastR !== null && lastR < 0) {
    currentStreakType = "loss";
    currentStreak = runLosses;
  }

  let condWins = 0;
  let condTotal = 0;
  let prev: "win" | "loss" | "none" = "none";
  for (const t of closed) {
    if (prev === "loss") {
      const r = toNumber(t.pnlR);
      if (r !== null && r !== 0) {
        condTotal += 1;
        if (r > 0) condWins += 1;
      }
    }
    const r2 = toNumber(t.pnlR);
    if (r2 !== null && r2 > 0) prev = "win";
    else if (r2 !== null && r2 < 0) prev = "loss";
  }

  return {
    currentStreak,
    currentStreakType,
    maxWins,
    maxLosses,
    streakConditionalWinRate:
      condTotal > 0 ? (condWins / condTotal) * 100 : 0,
  };
}

export function calculateTimeInTrade(trades: Trade[]): number {
  const closed = trades.filter(
    (t) => t.exitTime !== null && t.entryTime !== null
  );
  if (closed.length === 0) return 0;
  const sum = closed.reduce((acc, t) => {
    const duration =
      ((t.exitTime as Date).getTime() - (t.entryTime as Date).getTime()) /
      60000;
    return acc + duration;
  }, 0);
  return sum / closed.length;
}

export function buildDailyReturns(trades: Trade[]): number[] {
  const map = new Map<string, number>();
  for (const t of trades) {
    if (t.exitTime === null) continue;
    const pnl = toNumber(t.pnl);
    if (pnl === null) continue;
    const day = (t.exitTime as Date).toISOString().slice(0, 10);
    map.set(day, (map.get(day) ?? 0) + pnl);
  }
  const days = Array.from(map.keys()).sort();
  return days.map((d) => map.get(d) ?? 0);
}

export function buildDailyReturnsPct(
  trades: Trade[],
  startingBalance: number
): number[] {
  const dailyDollars = new Map<string, number>();
  for (const t of trades) {
    if (t.exitTime === null) continue;
    const pnl = toNumber(t.pnl);
    if (pnl === null) continue;
    const day = (t.exitTime as Date).toISOString().slice(0, 10);
    dailyDollars.set(day, (dailyDollars.get(day) ?? 0) + pnl);
  }
  const days = Array.from(dailyDollars.keys()).sort();
  let runningBalance = startingBalance;
  const out: number[] = [];
  for (const d of days) {
    const dollars = dailyDollars.get(d) ?? 0;
    const prev = runningBalance;
    runningBalance += dollars;
    const ret = prev > 0 ? (dollars / prev) * 100 : 0;
    out.push(ret);
  }
  return out;
}

export function bestAndWorstTrades(
  trades: Trade[]
): {
  bestTrade: { id: string; pnl: number } | null;
  worstTrade: { id: string; pnl: number } | null;
  bestDay: { date: string; pnl: number } | null;
  worstDay: { date: string; pnl: number } | null;
} {
  let bestTrade: { id: string; pnl: number } | null = null;
  let worstTrade: { id: string; pnl: number } | null = null;
  const dayMap = new Map<string, number>();
  for (const t of trades) {
    const pnl = toNumber(t.pnl);
    if (pnl === null) continue;
    if (!bestTrade || pnl > bestTrade.pnl) {
      bestTrade = { id: t.id, pnl };
    }
    if (!worstTrade || pnl < worstTrade.pnl) {
      worstTrade = { id: t.id, pnl };
    }
    if (t.exitTime) {
      const day = (t.exitTime as Date).toISOString().slice(0, 10);
      dayMap.set(day, (dayMap.get(day) ?? 0) + pnl);
    }
  }
  let bestDay: { date: string; pnl: number } | null = null;
  let worstDay: { date: string; pnl: number } | null = null;
  for (const [date, pnl] of dayMap.entries()) {
    if (!bestDay || pnl > bestDay.pnl) bestDay = { date, pnl };
    if (!worstDay || pnl < worstDay.pnl) worstDay = { date, pnl };
  }
  return { bestTrade, worstTrade, bestDay, worstDay };
}

export function calculateKPIs(
  trades: Trade[],
  options: { startingBalance?: number; avgRiskPct?: number } = {}
): KPISet {
  const closed = trades.filter((t) => t.status === "CLOSED");
  const startingBalance = options.startingBalance ?? 10000;
  const avgRiskPct = options.avgRiskPct ?? 1;

  const totalTrades = closed.length;
  if (totalTrades === 0) {
    return {
      totalTrades: 0,
      wins: 0,
      losses: 0,
      breakEven: 0,
      winRate: 0,
      profitFactor: 0,
      expectancy: 0,
      expectancyPct: 0,
      avgWin: 0,
      avgLoss: 0,
      avgWinR: 0,
      avgLossR: 0,
      rrRatio: 0,
      payOffRatio: 0,
      sharpe: 0,
      sortino: 0,
      maxDrawdownPct: 0,
      maxDrawdownDollars: 0,
      currentDrawdownPct: 0,
      maxConsecutiveWins: 0,
      maxConsecutiveLosses: 0,
      currentStreak: 0,
      currentStreakType: "none",
      recoveryFactor: 0,
      avgTimeInTradeMin: 0,
      totalPnl: 0,
      totalR: 0,
      bestTrade: null,
      worstTrade: null,
      bestDay: null,
      worstDay: null,
      netReturnPct: 0,
    };
  }

  const wins = closed.filter((t) => (toNumber(t.pnlR) ?? 0) > 0).length;
  const losses = closed.filter((t) => (toNumber(t.pnlR) ?? 0) < 0).length;
  const breakEven = closed.length - wins - losses;
  const winRate = (wins / closed.length) * 100;

  const profitFactor = calculateProfitFactor(closed);
  const expectancy = calculateExpectancy(closed);
  const expectancyPct = calculateExpectancyPct(closed, avgRiskPct);

  const { avgWin, avgLoss, avgWinR, avgLossR, payOffRatio } =
    calculateAvgWinLoss(closed);
  const rrRatio = payOffRatio;

  const dailyReturns = buildDailyReturnsPct(closed, startingBalance);
  const sharpe = calculateSharpe(dailyReturns);
  const sortino = calculateSortino(dailyReturns);

  const equity = buildEquityCurveNumbers(closed, startingBalance);
  const { maxDD, currentDD, maxDDDollars } = calculateMaxDrawdown(equity);
  const recoveryFactor = calculateRecoveryFactor(closed);

  const streaks = calculateStreaks(closed);
  const avgTimeInTradeMin = calculateTimeInTrade(closed);

  const totalPnl = closed.reduce(
    (acc, t) => acc.plus(toNumber(t.pnl) ?? 0),
    new Decimal(0)
  );
  const totalR = closed.reduce(
    (acc, t) => acc.plus(toNumber(t.pnlR) ?? 0),
    new Decimal(0)
  );

  const { bestTrade, worstTrade, bestDay, worstDay } =
    bestAndWorstTrades(closed);

  const netReturnPct =
    startingBalance > 0
      ? (totalPnl.toNumber() / startingBalance) * 100
      : 0;

  return {
    totalTrades,
    wins,
    losses,
    breakEven,
    winRate,
    profitFactor: Number.isFinite(profitFactor) ? profitFactor : 99,
    expectancy,
    expectancyPct,
    avgWin,
    avgLoss,
    avgWinR,
    avgLossR,
    rrRatio,
    payOffRatio,
    sharpe,
    sortino,
    maxDrawdownPct: maxDD,
    maxDrawdownDollars: maxDDDollars,
    currentDrawdownPct: currentDD,
    maxConsecutiveWins: streaks.maxWins,
    maxConsecutiveLosses: streaks.maxLosses,
    currentStreak: streaks.currentStreak,
    currentStreakType: streaks.currentStreakType,
    recoveryFactor: Number.isFinite(recoveryFactor) ? recoveryFactor : 99,
    avgTimeInTradeMin,
    totalPnl: totalPnl.toNumber(),
    totalR: totalR.toNumber(),
    bestTrade,
    worstTrade,
    bestDay,
    worstDay,
    netReturnPct,
  };
}

function buildEquityCurveNumbers(
  trades: Trade[],
  startingBalance: number
): number[] {
  const sorted = [...trades]
    .filter((t) => t.exitTime !== null)
    .sort(
      (a, b) =>
        (a.exitTime as Date).getTime() - (b.exitTime as Date).getTime()
    );
  const equity: number[] = [startingBalance];
  let running = new Decimal(startingBalance);
  for (const t of sorted) {
    const pnl = toNumber(t.pnl);
    if (pnl === null) continue;
    running = running.plus(pnl);
    equity.push(running.toNumber());
  }
  return equity;
}
