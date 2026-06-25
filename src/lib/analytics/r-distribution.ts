import type { Trade } from "@prisma/client";

export interface RDistributionBin {
  binStart: number;
  binEnd: number;
  count: number;
  frequency: number;
  cumulativeFreq: number;
  isWin: boolean;
}

export interface RDistribution {
  bins: RDistributionBin[];
  mean: number;
  median: number;
  mode: number;
  stdDev: number;
  skewness: number;
  kurtosis: number;
  total: number;
  pctAboveTwoR: number;
  pctBelowMinusOneR: number;
  minR: number;
  maxR: number;
  normalCurve: Array<{ x: number; y: number }>;
}

const BIN_SIZE = 0.25;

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

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const lower = sorted[base] ?? 0;
  const upper = sorted[base + 1];
  if (upper !== undefined) {
    return lower + rest * (upper - lower);
  }
  return lower;
}

export function computeRDistribution(trades: Trade[]): RDistribution {
  const rValues: number[] = [];
  for (const t of trades) {
    const r = toNumber(t.pnlR);
    if (r === null) continue;
    rValues.push(r);
  }

  if (rValues.length === 0) {
    return {
      bins: [],
      mean: 0,
      median: 0,
      mode: 0,
      stdDev: 0,
      skewness: 0,
      kurtosis: 0,
      total: 0,
      pctAboveTwoR: 0,
      pctBelowMinusOneR: 0,
      minR: 0,
      maxR: 0,
      normalCurve: [],
    };
  }

  const sorted = [...rValues].sort((a, b) => a - b);
  const n = rValues.length;
  const sum = rValues.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const variance = rValues.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / n;
  const stdDev = Math.sqrt(variance);
  const median = quantile(sorted, 0.5);

  const skewness =
    stdDev > 0
      ? rValues.reduce((s, v) => s + Math.pow((v - mean) / stdDev, 3), 0) / n
      : 0;
  const kurtosis =
    stdDev > 0
      ? rValues.reduce((s, v) => s + Math.pow((v - mean) / stdDev, 4), 0) / n -
        3
      : 0;

  const minR = sorted[0] ?? 0;
  const maxR = sorted[sorted.length - 1] ?? 0;

  const minBin = Math.floor(minR / BIN_SIZE) * BIN_SIZE;
  const maxBin = Math.ceil((maxR + 0.0001) / BIN_SIZE) * BIN_SIZE;
  const binCount = Math.max(1, Math.round((maxBin - minBin) / BIN_SIZE));

  const bins: RDistributionBin[] = [];
  for (let i = 0; i < binCount; i += 1) {
    const start = minBin + i * BIN_SIZE;
    const end = start + BIN_SIZE;
    bins.push({
      binStart: Number(start.toFixed(2)),
      binEnd: Number(end.toFixed(2)),
      count: 0,
      frequency: 0,
      cumulativeFreq: 0,
      isWin: start >= 0,
    });
  }
  for (const r of rValues) {
    let idx = Math.floor((r - minBin) / BIN_SIZE);
    if (idx < 0) idx = 0;
    if (idx >= bins.length) idx = bins.length - 1;
    const bin = bins[idx];
    if (bin) {
      bin.count += 1;
    }
  }
  let cumulative = 0;
  for (const bin of bins) {
    bin.frequency = bin.count / n;
    cumulative += bin.frequency;
    bin.cumulativeFreq = cumulative;
  }

  const modeBin = bins.reduce<RDistributionBin | null>(
    (best, cur) => (best === null || cur.count > best.count ? cur : best),
    null
  );
  const mode = modeBin ? (modeBin.binStart + modeBin.binEnd) / 2 : 0;

  const pctAboveTwoR: number =
    rValues.filter((r) => r > 2).length / n;
  const pctBelowMinusOneR: number =
    rValues.filter((r) => r < -1).length / n;

  const normalCurve: Array<{ x: number; y: number }> = [];
  if (stdDev > 0) {
    const binWidth = BIN_SIZE;
    for (let i = 0; i < bins.length; i += 1) {
      const x = (bins[i]!.binStart + bins[i]!.binEnd) / 2;
      const exponent = -Math.pow(x - mean, 2) / (2 * variance);
      const y = (1 / (stdDev * Math.sqrt(2 * Math.PI))) * Math.exp(exponent) * binWidth;
      normalCurve.push({ x, y });
    }
  }

  return {
    bins,
    mean,
    median,
    mode,
    stdDev,
    skewness,
    kurtosis,
    total: n,
    pctAboveTwoR,
    pctBelowMinusOneR,
    minR,
    maxR,
    normalCurve,
  };
}
