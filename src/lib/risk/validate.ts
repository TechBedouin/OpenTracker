import { Decimal } from "decimal.js";

import { calculateDayCapital, type DayCapitalState } from "./drawdown";
import {
  calculatePositionSize,
  DEFAULT_SPREAD_BUFFER_PIPS,
  type PositionSizeResult,
} from "./position-size";
import { type SupportedPair, isSupportedPair } from "./currencies";

export type ValidationSeverity = "info" | "warning" | "block";

export interface ValidationItem {
  code: string;
  severity: ValidationSeverity;
  message: string;
  field?: string;
}

export interface PreTradeValidationInput {
  account: AccountSnapshot;
  proposed: ProposedTrade;
  riskProfile?: RiskProfileSnapshot;
  todayPnl?: Decimal | string | number;
  openPositions?: ReadonlyArray<OpenPosition>;
  lastTradeAt?: Date | null;
  tiltFactor?: number;
}

export interface AccountSnapshot {
  id: string;
  startingBalance: Decimal | string | number;
  currentBalance: Decimal | string | number;
  currentEquity: Decimal | string | number;
  dailyDDLimit: Decimal | string | number;
  weeklyDDLimit: Decimal | string | number;
  maxDDLimit: Decimal | string | number;
  leverage?: number;
  currency?: string;
}

export interface RiskProfileSnapshot {
  defaultRiskPct: Decimal | string | number;
  maxRiskPct: Decimal | string | number;
  cooldownAfterLoss: number;
  preferredPairs: ReadonlyArray<string>;
  kellyFraction: number;
  useKelly: boolean;
}

export interface ProposedTrade {
  pair: string;
  entry: Decimal | string | number;
  stopLoss: Decimal | string | number;
  takeProfit?: Decimal | string | number | null;
  riskPct: Decimal | string | number;
  direction?: "LONG" | "SHORT";
}

export interface OpenPosition {
  pair: string;
  riskAmount: number;
  direction?: "LONG" | "SHORT";
}

export interface PreTradeValidationResult {
  allowed: boolean;
  warnings: ValidationItem[];
  blocks: ValidationItem[];
  info: ValidationItem[];
  position: PositionSizeResult | null;
  dayCapital: DayCapitalState;
  effectiveRiskPct: number;
  effectiveRiskAmount: number;
}

export function validatePreTrade(input: PreTradeValidationInput): PreTradeValidationResult {
  const warnings: ValidationItem[] = [];
  const blocks: ValidationItem[] = [];
  const info: ValidationItem[] = [];

  if (!isSupportedPair(input.proposed.pair)) {
    blocks.push({
      code: "UNSUPPORTED_PAIR",
      severity: "block",
      field: "pair",
      message: `Pair ${input.proposed.pair} is not supported by the risk engine.`,
    });
    return buildResult(input, [], blocks, info, null);
  }

  const pair = input.proposed.pair as SupportedPair;
  const accountBalance = new Decimal(input.account.currentBalance);
  const accountEquity = new Decimal(input.account.currentEquity);
  const startingBalance = new Decimal(input.account.startingBalance);

  const openRisk = (input.openPositions ?? []).reduce(
    (sum, pos) => sum + (Number.isFinite(pos.riskAmount) ? pos.riskAmount : 0),
    0,
  );

  const todayPnl = new Decimal(input.todayPnl ?? 0);
  const projectedEquity = accountEquity.plus(todayPnl);

  const dayCapital = calculateDayCapital({
    startingBalance,
    currentEquity: projectedEquity,
    dailyLossLimitPct: input.account.dailyDDLimit,
    openRiskAmount: openRisk,
    tiltFactor: input.tiltFactor,
  });

  const riskPctNum = new Decimal(input.proposed.riskPct).toNumber();
  if (!Number.isFinite(riskPctNum) || riskPctNum <= 0) {
    blocks.push({
      code: "INVALID_RISK_PCT",
      severity: "block",
      field: "riskPct",
      message: "Risk percent must be greater than 0.",
    });
    return buildResult(input, warnings, blocks, info, null, dayCapital, 0, 0);
  }

  let position: PositionSizeResult | null = null;
  try {
    position = calculatePositionSize({
      accountBalance,
      riskPct: riskPctNum,
      entry: input.proposed.entry,
      stopLoss: input.proposed.stopLoss,
      pair,
      spreadBufferPips: DEFAULT_SPREAD_BUFFER_PIPS,
    });
  } catch (err) {
    blocks.push({
      code: "POSITION_SIZE_FAILED",
      severity: "block",
      field: "entry",
      message: err instanceof Error ? err.message : "Unable to compute position size.",
    });
    return buildResult(input, warnings, blocks, info, null, dayCapital, 0, 0);
  }

  const effectiveRiskPct = position.effectiveRiskPct;
  const effectiveRiskAmount = position.dollarRisk;
  const dailyLimitPct = new Decimal(input.account.dailyDDLimit).toNumber();
  const weeklyLimitPct = new Decimal(input.account.weeklyDDLimit).toNumber();
  const maxLimitPct = new Decimal(input.account.maxDDLimit).toNumber();

  if (input.riskProfile) {
    const maxAllowed = new Decimal(input.riskProfile.maxRiskPct).toNumber();
    if (riskPctNum > maxAllowed) {
      blocks.push({
        code: "EXCEEDS_MAX_RISK",
        severity: "block",
        field: "riskPct",
        message: `Risk ${riskPctNum.toFixed(2)}% exceeds profile max of ${maxAllowed.toFixed(2)}%.`,
      });
    }
    if (
      input.riskProfile.preferredPairs.length > 0 &&
      !input.riskProfile.preferredPairs.includes(pair)
    ) {
      warnings.push({
        code: "OFF_PREFERRED_PAIR",
        severity: "warning",
        field: "pair",
        message: `${pair} is not in your preferred pairs list.`,
      });
    }
  }

  const projectedDailyConsumedPct = dayCapital.consumedPct;
  const projectedRemainingDollars = dayCapital.remainingDollars;
  const dailyLimitDollars = accountBalance.times(dailyLimitPct).dividedBy(100);
  const projectedDrawdownAfterTrade = new Decimal(dayCapital.consumedDollars).plus(
    effectiveRiskAmount,
  );
  const projectedConsumedPctAfter = dailyLimitDollars.lte(0)
    ? 0
    : Math.min(
        100,
        (projectedDrawdownAfterTrade.toNumber() / dailyLimitDollars.toNumber()) * 100,
      );

  if (projectedConsumedPctAfter > 100) {
    blocks.push({
      code: "DAILY_DD_BREACH",
      severity: "block",
      field: "riskPct",
      message: `Trade would push daily drawdown to ${projectedConsumedPctAfter.toFixed(1)}% of limit.`,
    });
  } else if (projectedConsumedPctAfter > 80) {
    warnings.push({
      code: "DAILY_DD_NEAR_LIMIT",
      severity: "warning",
      field: "riskPct",
      message: `Trade would push daily drawdown to ${projectedConsumedPctAfter.toFixed(1)}% of limit.`,
    });
  } else if (projectedConsumedPctAfter > 50) {
    warnings.push({
      code: "DAILY_DD_ELEVATED",
      severity: "warning",
      field: "riskPct",
      message: `Trade would push daily drawdown to ${projectedConsumedPctAfter.toFixed(1)}% of limit.`,
    });
  }

  if (projectedRemainingDollars <= 0) {
    blocks.push({
      code: "DAY_CAPITAL_EXHAUSTED",
      severity: "block",
      field: "riskPct",
      message: "Day Capital is exhausted. No more trades today.",
    });
  }

  const weeklyState: {
    consumedPct: number;
    projectedPctAfter: number;
    limit: number;
  } = (() => {
    const limit = new Decimal(input.account.weeklyDDLimit);
    if (startingBalance.lte(0) || limit.lte(0))
      return { consumedPct: 0, projectedPctAfter: 0, limit: 0 };
    const drawdown = startingBalance.minus(projectedEquity);
    const drawdownPct = drawdown.isPositive()
      ? drawdown.dividedBy(startingBalance).times(100).toNumber()
      : 0;
    const projectedWeeklyPctAfter = limit.lte(0)
      ? 0
      : ((drawdown.toNumber() + effectiveRiskAmount) /
          startingBalance.times(limit).dividedBy(100).toNumber()) *
        100;
    return {
      consumedPct: drawdownPct,
      projectedPctAfter: projectedWeeklyPctAfter,
      limit: limit.toNumber(),
    };
  })();

  if (weeklyState.projectedPctAfter > 100) {
    blocks.push({
      code: "WEEKLY_DD_BREACH",
      severity: "block",
      field: "riskPct",
      message: `Trade would push weekly drawdown past 100% of limit.`,
    });
  } else if (weeklyState.projectedPctAfter > 80) {
    warnings.push({
      code: "WEEKLY_DD_NEAR_LIMIT",
      severity: "warning",
      field: "riskPct",
      message: `Trade would push weekly drawdown to ${weeklyState.projectedPctAfter.toFixed(1)}% of limit.`,
    });
  }

  if (effectiveRiskAmount > startingBalance.times(maxLimitPct).dividedBy(100).toNumber()) {
    blocks.push({
      code: "MAX_DD_RISK",
      severity: "block",
      field: "riskPct",
      message: `Trade dollar risk ${effectiveRiskAmount.toFixed(2)} exceeds max drawdown budget.`,
    });
  }

  if (position.lotSize < 0.01) {
    warnings.push({
      code: "MICRO_LOT_WARNING",
      severity: "warning",
      field: "lotSize",
      message: `Lot size ${position.lotSize} is below 0.01 — broker may round or reject.`,
    });
  }

  if (input.openPositions && input.openPositions.length > 0) {
    const samePair = input.openPositions.find((p) => p.pair === pair);
    if (samePair) {
      warnings.push({
        code: "EXISTING_PAIR_EXPOSURE",
        severity: "warning",
        field: "pair",
        message: `You already have open exposure on ${pair}.`,
      });
    }
    if (input.openPositions.length >= 3) {
      warnings.push({
        code: "HIGH_EXPOSURE",
        severity: "warning",
        field: "riskPct",
        message: `You have ${input.openPositions.length} open positions. Consider correlation.`,
      });
    }
  }

  if (input.riskProfile?.cooldownAfterLoss) {
    const last = input.lastTradeAt;
    if (last) {
      const minutes = (Date.now() - last.getTime()) / 60000;
      if (minutes < input.riskProfile.cooldownAfterLoss) {
        warnings.push({
          code: "COOLDOWN_ACTIVE",
          severity: "warning",
          field: "riskPct",
          message: `Cooldown active — wait ${(input.riskProfile.cooldownAfterLoss - minutes).toFixed(0)} more minutes.`,
        });
      }
    }
  }

  if (input.tiltFactor !== undefined && input.tiltFactor < 0.7) {
    warnings.push({
      code: "TILT_GUARD",
      severity: "warning",
      message: "Mind State indicates elevated stress. Day Capital reduced 30%.",
    });
  }

  if (input.proposed.takeProfit != null) {
    const entry = new Decimal(input.proposed.entry);
    const sl = new Decimal(input.proposed.stopLoss);
    const tp = new Decimal(input.proposed.takeProfit);
    const slDist = entry.minus(sl).abs();
    const tpDist = tp.minus(entry).abs();
    const rr = slDist.lte(0) ? 0 : tpDist.dividedBy(slDist).toNumber();
    if (rr < 1) {
      warnings.push({
        code: "POOR_RR",
        severity: "warning",
        field: "takeProfit",
        message: `R:R is ${rr.toFixed(2)}:1. Below 1:1 minimum.`,
      });
    } else {
      info.push({
        code: "RR_OK",
        severity: "info",
        field: "takeProfit",
        message: `R:R is ${rr.toFixed(2)}:1.`,
      });
    }
  }

  info.push({
    code: "DAILY_LIMIT",
    severity: "info",
    message: `Daily DD limit: ${dailyLimitPct.toFixed(2)}%. Weekly: ${weeklyLimitPct.toFixed(2)}%. Max: ${maxLimitPct.toFixed(2)}%.`,
  });
  info.push({
    code: "RISK_PCT",
    severity: "info",
    message: `Stated risk: ${riskPctNum.toFixed(2)}% → effective ${effectiveRiskPct.toFixed(2)}% (incl. spread buffer).`,
  });
  info.push({
    code: "DAY_CAPITAL_CONSUMED",
    severity: "info",
    message: `Day Capital consumed: ${projectedDailyConsumedPct.toFixed(1)}% before this trade.`,
  });

  return buildResult(input, warnings, blocks, info, position, dayCapital, effectiveRiskPct, effectiveRiskAmount);
}

function buildResult(
  input: PreTradeValidationInput,
  warnings: ValidationItem[],
  blocks: ValidationItem[],
  info: ValidationItem[],
  position: PositionSizeResult | null,
  dayCapital?: DayCapitalState,
  effectiveRiskPct?: number,
  effectiveRiskAmount?: number,
): PreTradeValidationResult {
  return {
    allowed: blocks.length === 0,
    warnings,
    blocks,
    info,
    position,
    dayCapital: dayCapital ?? {
      startingBalance: new Decimal(input.account.currentBalance).toNumber(),
      remainingDollars: 0,
      consumedDollars: 0,
      consumedPct: 0,
      remainingPct: 100,
      effectiveLimitPct: 0,
      tiltAdjusted: false,
      isLocked: false,
      severity: "safe",
    },
    effectiveRiskPct: effectiveRiskPct ?? 0,
    effectiveRiskAmount: effectiveRiskAmount ?? 0,
  };
}
