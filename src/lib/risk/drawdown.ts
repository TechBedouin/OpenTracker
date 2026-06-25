import { Decimal } from "decimal.js";

export type DrawdownSeverity = "safe" | "warning" | "danger" | "breached";

export interface DrawdownState {
  consumedPct: number;
  consumedDollars: number;
  remainingPct: number;
  remainingAmount: number;
  startingBalance: number;
  currentBalance: number;
  currentEquity: number;
  drawdownAmount: number;
  drawdownPct: number;
  severity: DrawdownSeverity;
  isLocked: boolean;
}

export interface DailyDrawdownInput {
  startingBalance: Decimal | string | number;
  currentEquity: Decimal | string | number;
  dailyLimitPct: Decimal | string | number;
  baseCurrency?: string;
}

export function calculateDailyDrawdown(input: DailyDrawdownInput): DrawdownState {
  const start = new Decimal(input.startingBalance);
  const equity = new Decimal(input.currentEquity);
  const limit = new Decimal(input.dailyLimitPct);

  if (start.lte(0)) {
    return zeroState(equity, start, 0);
  }

  const drawdown = start.minus(equity);
  const drawdownPct = drawdown.isPositive()
    ? drawdown.dividedBy(start).times(100).toNumber()
    : 0;
  const consumedPct = limit.lte(0)
    ? 0
    : Math.min(100, Math.max(0, (drawdownPct / limit.toNumber()) * 100));

  const remainingPct = Math.max(0, 100 - consumedPct);
  const dailyLimitAmount = start.times(limit).dividedBy(100);
  const remainingAmount = dailyLimitAmount.minus(drawdown).toNumber();
  const isLocked = remainingAmount <= 0;

  return {
    consumedPct,
    consumedDollars: Math.max(0, drawdown.toNumber()),
    remainingPct,
    remainingAmount: Math.max(0, remainingAmount),
    startingBalance: start.toNumber(),
    currentBalance: equity.toNumber(),
    currentEquity: equity.toNumber(),
    drawdownAmount: Math.max(0, drawdown.toNumber()),
    drawdownPct,
    severity: severityFor(consumedPct, isLocked),
    isLocked,
  };
}

export interface WeeklyDrawdownInput {
  startingBalance: Decimal | string | number;
  currentEquity: Decimal | string | number;
  weeklyLimitPct: Decimal | string | number;
}

export function calculateWeeklyDrawdown(input: WeeklyDrawdownInput): DrawdownState {
  return calculateDailyDrawdown({
    startingBalance: input.startingBalance,
    currentEquity: input.currentEquity,
    dailyLimitPct: input.weeklyLimitPct,
  });
}

export interface MaxDrawdownInput {
  highWaterBalance: Decimal | string | number;
  currentEquity: Decimal | string | number;
  maxLimitPct: Decimal | string | number;
}

export function calculateMaxDrawdown(input: MaxDrawdownInput): DrawdownState {
  const high = new Decimal(input.highWaterBalance);
  const equity = new Decimal(input.currentEquity);
  const limit = new Decimal(input.maxLimitPct);

  if (high.lte(0)) {
    return zeroState(equity, high, 0);
  }

  const drawdown = high.minus(equity);
  const drawdownPct = drawdown.isPositive()
    ? drawdown.dividedBy(high).times(100).toNumber()
    : 0;
  const consumedPct = limit.lte(0)
    ? 0
    : Math.min(100, Math.max(0, (drawdownPct / limit.toNumber()) * 100));

  const remainingPct = Math.max(0, 100 - consumedPct);
  const maxLimitAmount = high.times(limit).dividedBy(100);
  const remainingAmount = maxLimitAmount.minus(drawdown).toNumber();
  const isLocked = remainingAmount <= 0;

  return {
    consumedPct,
    consumedDollars: Math.max(0, drawdown.toNumber()),
    remainingPct,
    remainingAmount: Math.max(0, remainingAmount),
    startingBalance: high.toNumber(),
    currentBalance: equity.toNumber(),
    currentEquity: equity.toNumber(),
    drawdownAmount: Math.max(0, drawdown.toNumber()),
    drawdownPct,
    severity: severityFor(consumedPct, isLocked),
    isLocked,
  };
}

export interface DayCapitalInput {
  startingBalance: Decimal | string | number;
  currentEquity: Decimal | string | number;
  dailyLossLimitPct: Decimal | string | number;
  openRiskAmount?: number;
  tiltFactor?: number;
}

export interface DayCapitalState {
  startingBalance: number;
  remainingDollars: number;
  consumedDollars: number;
  consumedPct: number;
  remainingPct: number;
  effectiveLimitPct: number;
  tiltAdjusted: boolean;
  isLocked: boolean;
  severity: DrawdownSeverity;
}

export function calculateDayCapital(input: DayCapitalInput): DayCapitalState {
  const start = new Decimal(input.startingBalance);
  const equity = new Decimal(input.currentEquity);
  const limit = new Decimal(input.dailyLossLimitPct);
  const tilt = clampTilt(input.tiltFactor ?? 1);

  if (start.lte(0) || limit.lte(0)) {
    return {
      startingBalance: start.toNumber(),
      remainingDollars: 0,
      consumedDollars: 0,
      consumedPct: 0,
      remainingPct: 100,
      effectiveLimitPct: 0,
      tiltAdjusted: tilt < 1,
      isLocked: true,
      severity: "safe",
    };
  }

  const drawdown = start.minus(equity);
  const consumedDollars = Decimal.max(0, drawdown).toNumber();
  const dailyLimitDollars = start.times(limit).dividedBy(100).times(tilt);
  const effectiveLimitPct = limit.times(tilt).toNumber();

  const consumedPct = dailyLimitDollars.lte(0)
    ? 0
    : Math.min(100, (consumedDollars / dailyLimitDollars.toNumber()) * 100);
  const remainingPct = Math.max(0, 100 - consumedPct);
  const remainingDollars = Math.max(0, dailyLimitDollars.toNumber() - consumedDollars);
  const openRisk = input.openRiskAmount ?? 0;
  const effectiveRemaining = Math.max(0, remainingDollars - openRisk);
  const isLocked = effectiveRemaining <= 0;

  return {
    startingBalance: start.toNumber(),
    remainingDollars: effectiveRemaining,
    consumedDollars,
    consumedPct,
    remainingPct,
    effectiveLimitPct,
    tiltAdjusted: tilt < 1,
    isLocked,
    severity: severityFor(consumedPct, isLocked),
  };
}

function severityFor(consumedPct: number, isLocked: boolean): DrawdownSeverity {
  if (isLocked || consumedPct >= 100) return "breached";
  if (consumedPct >= 80) return "danger";
  if (consumedPct >= 50) return "warning";
  return "safe";
}

function zeroState(
  equity: Decimal,
  start: Decimal,
  consumedPct: number,
): DrawdownState {
  return {
    consumedPct,
    consumedDollars: 0,
    remainingPct: 100,
    remainingAmount: equity.toNumber(),
    startingBalance: start.toNumber(),
    currentBalance: equity.toNumber(),
    currentEquity: equity.toNumber(),
    drawdownAmount: 0,
    drawdownPct: 0,
    severity: "safe",
    isLocked: false,
  };
}

function clampTilt(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(Math.max(value, 0.1), 1);
}
