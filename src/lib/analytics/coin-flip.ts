import { Decimal } from "decimal.js";

import type { Trade } from "@prisma/client";

export interface CoinFlipResult {
  wins: number;
  total: number;
  winRate: number;
  pValue: number;
  isRandom: boolean;
  zScore: number;
  confidence: number;
  interpretation: string;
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

function lnGamma(x: number): number {
  const c = [
    76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155,
    0.1208650973866179e-2, -0.5395239384953e-5,
  ];
  let y = x;
  const tmp = x + 5.5 - (x + 0.5) * Math.log(x + 5.5);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j += 1) {
    y += 1;
    ser += c[j]! / y;
  }
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

function logBinomialCoefficient(n: number, k: number): number {
  if (k < 0 || k > n) return -Infinity;
  return lnGamma(n + 1) - lnGamma(k + 1) - lnGamma(n - k + 1);
}

function binomialPMF(k: number, n: number, p: number): number {
  if (k < 0 || k > n) return 0;
  if (p <= 0) return k === 0 ? 1 : 0;
  if (p >= 1) return k === n ? 1 : 0;
  const logCoeff = logBinomialCoefficient(n, k);
  const logProb = logCoeff + k * Math.log(p) + (n - k) * Math.log(1 - p);
  return Math.exp(logProb);
}

export function coinFlipTest(
  wins: number,
  total: number,
  p: number = 0.5,
  alpha: number = 0.05
): CoinFlipResult {
  if (total <= 0) {
    return {
      wins: 0,
      total: 0,
      winRate: 0,
      pValue: 1,
      isRandom: true,
      zScore: 0,
      confidence: 0,
      interpretation: "Insufficient data.",
    };
  }
  for (let k = 0; k <= total; k += 1) {
    void binomialPMF(k, total, p);
  }
  let twoTailed = 0;
  const expected = p * total;
  for (let k = 0; k <= total; k += 1) {
    if (Math.abs(k - expected) >= Math.abs(wins - expected)) {
      twoTailed += binomialPMF(k, total, p);
    }
  }
  twoTailed = Math.min(1, twoTailed);
  const winRate = wins / total;
  const zScore =
    total > 0
      ? (winRate - p) / Math.sqrt((p * (1 - p)) / total)
      : 0;
  const isRandom = twoTailed > alpha;
  const confidence = (1 - twoTailed) * 100;
  let interpretation: string;
  if (total < 20) {
    interpretation = `Sample too small (${total} trades). Need 20+ for meaningful test.`;
  } else if (isRandom) {
    interpretation = `Win rate ${(winRate * 100).toFixed(1)}% is statistically indistinguishable from a coin flip (p=${twoTailed.toFixed(3)}).`;
  } else if (winRate > p) {
    interpretation = `Win rate ${(winRate * 100).toFixed(1)}% is significantly above 50% (p=${twoTailed.toFixed(3)}). Real edge.`;
  } else {
    interpretation = `Win rate ${(winRate * 100).toFixed(1)}% is significantly below 50% (p=${twoTailed.toFixed(3)}). Loser system.`;
  }
  return {
    wins,
    total,
    winRate: winRate * 100,
    pValue: twoTailed,
    isRandom,
    zScore,
    confidence,
    interpretation,
  };
}

export interface SetupCoinFlipInput {
  trades: Trade[];
  setupTag: string;
}

export function setupCoinFlip(
  input: SetupCoinFlipInput
): CoinFlipResult & { setupTag: string } {
  const wins = input.trades.filter(
    (t) => (toNumber(t.pnlR) ?? 0) > 0
  ).length;
  const total = input.trades.length;
  const result = coinFlipTest(wins, total);
  return { ...result, setupTag: input.setupTag };
}

export function bulkCoinFlipBySetup(
  trades: Trade[]
): Array<CoinFlipResult & { setupTag: string }> {
  const groups = new Map<string, Trade[]>();
  for (const t of trades) {
    if (t.status !== "CLOSED") continue;
    const tag = t.setupId
      ? `setup-${t.setupId.slice(-6)}`
      : (t.tags?.[0] ?? "untagged");
    const list = groups.get(tag) ?? [];
    list.push(t);
    groups.set(tag, list);
  }
  const results: Array<CoinFlipResult & { setupTag: string }> = [];
  for (const [tag, list] of groups.entries()) {
    if (list.length === 0) continue;
    results.push(setupCoinFlip({ trades: list, setupTag: tag }));
  }
  return results.sort((a, b) => a.pValue - b.pValue);
}

void Decimal;
