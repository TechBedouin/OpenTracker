import { z } from "zod";

export const SUPPORTED_PAIRS = [
  "XAUUSD",
  "XAGUSD",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "GBPJPY",
  "EURJPY",
  "AUDUSD",
  "USDCAD",
  "NZDUSD",
  "USDCHF",
] as const;

export type SupportedPair = (typeof SUPPORTED_PAIRS)[number];

export const SUPPORTED_PAIR_SET = new Set<string>(SUPPORTED_PAIRS);

export const pairSchema = z.enum(SUPPORTED_PAIRS);

export const PAIR_LABELS: Record<SupportedPair, string> = {
  XAUUSD: "XAU/USD · Gold",
  XAGUSD: "XAG/USD · Silver",
  EURUSD: "EUR/USD",
  GBPUSD: "GBP/USD",
  USDJPY: "USD/JPY",
  GBPJPY: "GBP/JPY",
  EURJPY: "EUR/JPY",
  AUDUSD: "AUD/USD",
  USDCAD: "USD/CAD",
  NZDUSD: "NZD/USD",
  USDCHF: "USD/CHF",
};

export const PAIR_CATEGORIES: Record<SupportedPair, "metal" | "major" | "cross"> = {
  XAUUSD: "metal",
  XAGUSD: "metal",
  EURUSD: "major",
  GBPUSD: "major",
  USDJPY: "major",
  GBPJPY: "cross",
  EURJPY: "cross",
  AUDUSD: "major",
  USDCAD: "major",
  NZDUSD: "major",
  USDCHF: "major",
};

export const PAIR_PRICE_PRECISION: Record<SupportedPair, number> = {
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

export const PAIR_DEFAULT_PRICES: Record<SupportedPair, number> = {
  XAUUSD: 2650.0,
  XAGUSD: 31.5,
  EURUSD: 1.085,
  GBPUSD: 1.27,
  USDJPY: 149.5,
  GBPJPY: 189.5,
  EURJPY: 162.2,
  AUDUSD: 0.66,
  USDCAD: 1.36,
  NZDUSD: 0.61,
  USDCHF: 0.88,
};

export const STANDARD_LOT_UNITS: Record<SupportedPair, number> = {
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

export const LOT_STEP: Record<SupportedPair, number> = {
  XAUUSD: 0.01,
  XAGUSD: 0.01,
  EURUSD: 0.01,
  GBPUSD: 0.01,
  USDJPY: 0.01,
  GBPJPY: 0.01,
  EURJPY: 0.01,
  AUDUSD: 0.01,
  USDCAD: 0.01,
  NZDUSD: 0.01,
  USDCHF: 0.01,
};

export function isSupportedPair(value: string): value is SupportedPair {
  return SUPPORTED_PAIR_SET.has(value);
}
