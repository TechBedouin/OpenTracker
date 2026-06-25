import { Decimal } from "decimal.js";

import { type SupportedPair } from "./currencies";

export interface PipConfig {
  pair: SupportedPair;
  pipSize: Decimal;
  pipValuePerLot: Decimal;
  microLotPipValue: Decimal;
  contractSize: number;
  displayPrecision: number;
}

const TEN = new Decimal(10);

const PIP_SIZE_BY_PAIR: Record<SupportedPair, string> = {
  XAUUSD: "0.1",
  XAGUSD: "0.01",
  EURUSD: "0.0001",
  GBPUSD: "0.0001",
  USDJPY: "0.01",
  GBPJPY: "0.01",
  EURJPY: "0.01",
  AUDUSD: "0.0001",
  USDCAD: "0.0001",
  NZDUSD: "0.0001",
  USDCHF: "0.0001",
};

const PIP_VALUE_PER_LOT_BY_PAIR: Record<SupportedPair, string> = {
  XAUUSD: "10",
  XAGUSD: "5",
  EURUSD: "10",
  GBPUSD: "10",
  USDJPY: "6.7",
  GBPJPY: "6.7",
  EURJPY: "6.7",
  AUDUSD: "10",
  USDCAD: "7.3",
  NZDUSD: "10",
  USDCHF: "11.2",
};

const DISPLAY_PRECISION_BY_PAIR: Record<SupportedPair, number> = {
  XAUUSD: 2,
  XAGUSD: 3,
  EURUSD: 5,
  GBPUSD: 5,
  USDJPY: 3,
  GBPJPY: 3,
  EURJPY: 3,
  AUDUSD: 5,
  USDCAD: 5,
  NZDUSD: 5,
  USDCHF: 5,
};

const CONTRACT_SIZE_BY_PAIR: Record<SupportedPair, number> = {
  XAUUSD: 100,
  XAGUSD: 5000,
  EURUSD: 100_000,
  GBPUSD: 100_000,
  USDJPY: 100_000,
  GBPJPY: 100_000,
  EURJPY: 100_000,
  AUDUSD: 100_000,
  USDCAD: 100_000,
  NZDUSD: 100_000,
  USDCHF: 100_000,
};

const CACHE = new Map<string, PipConfig>();

export function getPipConfig(pair: SupportedPair): PipConfig {
  const cached = CACHE.get(pair);
  if (cached) return cached;

  const pipSize = new Decimal(PIP_SIZE_BY_PAIR[pair]);
  const pipValuePerLot = new Decimal(PIP_VALUE_PER_LOT_BY_PAIR[pair]);
  const microLotPipValue = pipValuePerLot.dividedBy(100);

  const config: PipConfig = {
    pair,
    pipSize,
    pipValuePerLot,
    microLotPipValue,
    contractSize: CONTRACT_SIZE_BY_PAIR[pair],
    displayPrecision: DISPLAY_PRECISION_BY_PAIR[pair],
  };

  CACHE.set(pair, config);
  return config;
}

export function pipValuePerLot(pair: SupportedPair): number {
  return getPipConfig(pair).pipValuePerLot.toNumber();
}

export function pipValuePerMicroLot(pair: SupportedPair): number {
  return getPipConfig(pair).microLotPipValue.toNumber();
}

export function pipSize(pair: SupportedPair): number {
  return getPipConfig(pair).pipSize.toNumber();
}

export function computePipValuePerLotForRate(
  pair: SupportedPair,
  quoteToAccountRate: number,
): number {
  const config = getPipConfig(pair);
  const contractSize = new Decimal(config.contractSize);
  const pipSize = config.pipSize;
  const raw = contractSize.times(pipSize).dividedBy(TEN.pow(pipSize.decimalPlaces()));
  return raw.times(quoteToAccountRate).toNumber();
}

export function roundToLotStep(pair: SupportedPair, lotSize: number, lotStep: number): number {
  if (lotStep <= 0) return Number(lotSize.toFixed(2));
  const slots = Math.round(lotSize / lotStep);
  return Number((slots * lotStep).toFixed(2));
}
