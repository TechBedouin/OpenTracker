import type { pairEnum, sessionEnum } from "@/lib/validators/trade";

type PAIRS = (typeof pairEnum.options)[number];

type TimeframeValue =
  | "1m"
  | "3m"
  | "5m"
  | "15m"
  | "30m"
  | "1h"
  | "2h"
  | "4h"
  | "1d"
  | "1w"
  | "MN";

type SessionValue = (typeof sessionEnum.options)[number];

const SESSION_PATTERNS: Array<{ session: SessionValue; rx: RegExp }> = [
  { session: "ASIA", rx: /\basia(n)?\b/i },
  { session: "LONDON", rx: /\blondon\b/i },
  { session: "NY", rx: /\bnew\s*york\b|\bny\b|\bus\s*session\b/i },
  { session: "OVERLAP", rx: /\boverlap\b|\blondon[-\s]?ny\b/i },
];

export interface ParsedOcr {
  ocrText: string;
  detectedPair: PAIRS | null;
  detectedTimeframe: TimeframeValue | null;
  detectedSession: SessionValue | null;
  priceLevels: string[];
}

const PAIR_RX: Array<{ value: PAIRS; rx: RegExp }> = [
  { value: "XAUUSD", rx: /\bXAU\/?USD\b|\bGOLD\b|\bXAUUSD\b/i },
  { value: "EURUSD", rx: /\bEUR\/?USD\b|\bEURUSD\b/i },
  { value: "GBPUSD", rx: /\bGBP\/?USD\b|\bGBPUSD\b|\bCABLE\b/i },
  { value: "USDJPY", rx: /\bUSD\/?JPY\b|\bUSDJPY\b/i },
  { value: "AUDUSD", rx: /\bAUD\/?USD\b|\bAUDUSD\b/i },
  { value: "USDCAD", rx: /\bUSD\/?CAD\b|\bUSDCAD\b/i },
  { value: "NZDUSD", rx: /\bNZD\/?USD\b|\bNZDUSD\b/i },
  { value: "EURJPY", rx: /\bEUR\/?JPY\b|\bEURJPY\b/i },
  { value: "GBPJPY", rx: /\bGBP\/?JPY\b|\bGBPJPY\b/i },
];

const TF_RX: Array<{ value: TimeframeValue; rx: RegExp }> = [
  { value: "1m", rx: /\b1\s*(?:m|min)\b/i },
  { value: "3m", rx: /\b3\s*(?:m|min)\b/i },
  { value: "5m", rx: /\b5\s*(?:m|min)\b/i },
  { value: "15m", rx: /\b15\s*(?:m|min)\b/i },
  { value: "30m", rx: /\b30\s*(?:m|min)\b/i },
  { value: "1h", rx: /\b1\s*(?:h|hour)\b/i },
  { value: "2h", rx: /\b2\s*(?:h|hour)\b/i },
  { value: "4h", rx: /\b4\s*(?:h|hour)\b/i },
  { value: "1d", rx: /\b1\s*(?:d|day)\b|\bDaily\b/i },
  { value: "1w", rx: /\b1\s*(?:w|week)\b|\bWeekly\b/i },
  { value: "MN", rx: /\bMN\b|\bMonthly\b/i },
];

export function parseOcr(ocr: string | null | undefined): ParsedOcr {
  const text = (ocr ?? "").trim();
  let detectedPair: PAIRS | null = null;
  let detectedTimeframe: TimeframeValue | null = null;
  let detectedSession: SessionValue | null = null;

  for (const { value, rx } of PAIR_RX) {
    if (rx.test(text)) {
      detectedPair = value;
      break;
    }
  }
  for (const { value, rx } of TF_RX) {
    if (rx.test(text)) {
      detectedTimeframe = value;
      break;
    }
  }
  for (const { session, rx } of SESSION_PATTERNS) {
    if (rx.test(text)) {
      detectedSession = session;
      break;
    }
  }

  const priceLevels: string[] = [];
  const priceRx = /\b\d{4,5}\.\d{2,5}\b/g;
  let m: RegExpExecArray | null;
  while ((m = priceRx.exec(text)) !== null) {
    if (m[0]) priceLevels.push(m[0]);
    if (priceLevels.length >= 12) break;
  }

  return {
    ocrText: text,
    detectedPair,
    detectedTimeframe,
    detectedSession,
    priceLevels,
  };
}

export function mergeParsedOcr(
  parsed: ParsedOcr,
  existing: { detectedPair?: string | null; detectedTimeframe?: string | null; detectedSession?: string | null }
): {
  detectedPair: PAIRS | null;
  detectedTimeframe: TimeframeValue | null;
  detectedSession: SessionValue | null;
} {
  return {
    detectedPair:
      (existing.detectedPair as PAIRS | null | undefined) ??
      parsed.detectedPair,
    detectedTimeframe:
      (existing.detectedTimeframe as TimeframeValue | null | undefined) ??
      parsed.detectedTimeframe,
    detectedSession:
      (existing.detectedSession as SessionValue | null | undefined) ??
      parsed.detectedSession,
  };
}
