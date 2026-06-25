import { Decimal } from "decimal.js";

import { LOT_STEP, type SupportedPair } from "./currencies";
import { getPipConfig, roundToLotStep } from "./pip-value";

export interface PositionSizeInput {
  accountBalance: Decimal | string | number;
  riskPct: number;
  entry: Decimal | string | number;
  stopLoss: Decimal | string | number;
  pair: SupportedPair;
  spreadBufferPips?: number;
  lotStep?: number;
}

export interface PositionSizeResult {
  pair: SupportedPair;
  lotSize: number;
  dollarRisk: number;
  pipValuePerLot: number;
  stopLossPips: number;
  effectiveStopLossPips: number;
  riskPct: number;
  effectiveRiskPct: number;
  entryPrice: number;
  stopLossPrice: number;
  spreadBufferPips: number;
  pipValuePerStandardLotUsd: number;
}

export const DEFAULT_SPREAD_BUFFER_PIPS = 1.5;

export class PositionSizeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PositionSizeError";
  }
}

export function calculatePositionSize(input: PositionSizeInput): PositionSizeResult {
  if (input.riskPct <= 0 || input.riskPct > 100) {
    throw new PositionSizeError("Risk percentage must be between 0 and 100.");
  }

  const config = getPipConfig(input.pair);

  const balance = new Decimal(input.accountBalance);
  if (balance.lte(0)) {
    throw new PositionSizeError("Account balance must be positive.");
  }

  const entry = new Decimal(input.entry);
  const sl = new Decimal(input.stopLoss);
  if (entry.lte(0) || sl.lte(0)) {
    throw new PositionSizeError("Entry and stop loss must be positive prices.");
  }
  if (entry.eq(sl)) {
    throw new PositionSizeError("Entry and stop loss must differ.");
  }

  const slDistance = entry.minus(sl).abs();
  const slPipsRaw = slDistance.dividedBy(config.pipSize);

  const bufferPips = input.spreadBufferPips ?? DEFAULT_SPREAD_BUFFER_PIPS;
  if (bufferPips < 0) {
    throw new PositionSizeError("Spread buffer cannot be negative.");
  }

  const slPipsEffective = slPipsRaw.plus(bufferPips);
  if (slPipsEffective.lte(0)) {
    throw new PositionSizeError("Effective stop distance must be positive.");
  }

  const riskAmount = balance.times(input.riskPct).dividedBy(100);

  const pipValuePerLot = config.pipValuePerLot;
  const rawLotSize = riskAmount.dividedBy(slPipsEffective.times(pipValuePerLot));
  const lotStep = input.lotStep ?? LOT_STEP[input.pair];
  const lotSize = roundToLotStep(input.pair, rawLotSize.toNumber(), lotStep);

  const actualRisk = new Decimal(lotSize)
    .times(slPipsEffective)
    .times(pipValuePerLot);
  const effectiveRiskPct = actualRisk.dividedBy(balance).times(100);

  return {
    pair: input.pair,
    lotSize,
    dollarRisk: actualRisk.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber(),
    pipValuePerLot: pipValuePerLot.toNumber(),
    stopLossPips: Number(slPipsRaw.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toString()),
    effectiveStopLossPips: Number(
      slPipsEffective.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toString(),
    ),
    riskPct: input.riskPct,
    effectiveRiskPct: Number(
      effectiveRiskPct.toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toString(),
    ),
    entryPrice: entry.toNumber(),
    stopLossPrice: sl.toNumber(),
    spreadBufferPips: bufferPips,
    pipValuePerStandardLotUsd: pipValuePerLot.toNumber(),
  };
}

export interface RMultipleResult {
  risk: number;
  reward: number;
  rMultiple: number;
}

export function calculateRMultiple(
  entry: number,
  stopLoss: number,
  takeProfit: number,
): RMultipleResult {
  const risk = Math.abs(entry - stopLoss);
  if (risk === 0) {
    return { risk, reward: 0, rMultiple: 0 };
  }
  const reward = Math.abs(takeProfit - entry);
  return { risk, reward, rMultiple: reward / risk };
}

export interface MarginRequirementInput {
  accountBalance: Decimal | string | number;
  pair: SupportedPair;
  lotSize: number;
  leverage: number;
  entryPrice?: number;
}

export function calculateMarginRequirement(input: MarginRequirementInput): number {
  const config = getPipConfig(input.pair);
  const price = input.entryPrice ?? 1;
  const notional = new Decimal(input.lotSize)
    .times(config.contractSize)
    .times(price);
  const leverage = new Decimal(input.leverage);
  if (leverage.lte(0)) return 0;
  return notional.dividedBy(leverage).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}
