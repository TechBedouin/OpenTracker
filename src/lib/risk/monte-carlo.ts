import { Decimal } from "decimal.js";

export interface MonteCarloInput {
  winRate: number;
  avgRR: number;
  riskPct: number;
  trades: number;
  startingBalance: number;
  paths?: number;
  ruinThresholdPct?: number;
  seed?: number;
}

export interface MonteCarloPath {
  index: number;
  endingBalance: number;
  peakBalance: number;
  troughBalance: number;
  maxDrawdownPct: number;
  ruinReached: boolean;
  equityCurve: number[];
}

export interface MonteCarloResult {
  paths: MonteCarloPath[];
  survivalProbability: number;
  ruinProbability: number;
  medianEndingBalance: number;
  meanEndingBalance: number;
  p5EndingBalance: number;
  p95EndingBalance: number;
  medianMaxDrawdownPct: number;
  analyticalRiskOfRuin: number;
  pathsRun: number;
  finalBalanceDistribution: number[];
}

const DEFAULT_PATHS = 2000;
const DEFAULT_RUIN_PCT = 50;

export function runMonteCarlo(input: MonteCarloInput): MonteCarloResult {
  const totalPaths = clampInt(input.paths ?? DEFAULT_PATHS, 100, 20_000);
  const winRate = clampPct(input.winRate);
  const avgRR = Math.max(0, input.avgRR);
  const risk = Math.max(0, Math.min(100, input.riskPct)) / 100;
  const trades = Math.max(1, Math.floor(input.trades));
  const startingBalance = Math.max(1, input.startingBalance);
  const ruinThreshold = Math.max(0, Math.min(99, input.ruinThresholdPct ?? DEFAULT_RUIN_PCT));
  const ruinFraction = (100 - ruinThreshold) / 100;
  const seed = input.seed ?? 0xc0ffee;
  const rng = mulberry32(seed);

  const paths: MonteCarloPath[] = [];
  const finalBalances: number[] = [];
  let survived = 0;

  for (let i = 0; i < totalPaths; i += 1) {
    let balance = startingBalance;
    let peak = startingBalance;
    let trough = startingBalance;
    let ruinReached = false;
    const curve: number[] = [startingBalance];

    for (let t = 0; t < trades; t += 1) {
      const isWin = rng() < winRate;
      const rMultiple = isWin ? avgRR : -1;
      const rDecimal = new Decimal(rMultiple);
      const riskAmount = new Decimal(balance).times(risk);
      const pnl = riskAmount.times(rDecimal);
      balance = Math.max(0, new Decimal(balance).plus(pnl).toNumber());
      if (balance > peak) peak = balance;
      if (balance < trough) trough = balance;
      if (balance <= startingBalance * ruinFraction) {
        ruinReached = true;
        balance = startingBalance * ruinFraction;
      }
      curve.push(balance);
    }

    if (!ruinReached) survived += 1;
    const maxDdPct = peak > 0 ? ((peak - trough) / peak) * 100 : 0;
    paths.push({
      index: i,
      endingBalance: balance,
      peakBalance: peak,
      troughBalance: trough,
      maxDrawdownPct: maxDdPct,
      ruinReached,
      equityCurve: curve,
    });
    finalBalances.push(balance);
  }

  finalBalances.sort((a, b) => a - b);
  const survivalProbability = survived / totalPaths;
  const ruinProbability = 1 - survivalProbability;
  const medianEndingBalance = percentile(finalBalances, 0.5);
  const meanEndingBalance =
    finalBalances.reduce((sum, val) => sum + val, 0) / finalBalances.length;
  const p5EndingBalance = percentile(finalBalances, 0.05);
  const p95EndingBalance = percentile(finalBalances, 0.95);
  const drawdowns = paths.map((p) => p.maxDrawdownPct).sort((a, b) => a - b);
  const medianMaxDrawdownPct = percentile(drawdowns, 0.5);
  const analytical = analyticalRiskOfRuin({
    winRate,
    avgRR,
    riskPct: risk * 100,
  });

  return {
    paths,
    survivalProbability,
    ruinProbability,
    medianEndingBalance,
    meanEndingBalance,
    p5EndingBalance,
    p95EndingBalance,
    medianMaxDrawdownPct,
    analyticalRiskOfRuin: analytical,
    pathsRun: totalPaths,
    finalBalanceDistribution: finalBalances,
  };
}

export function analyticalRiskOfRuin(input: {
  winRate: number;
  avgRR: number;
  riskPct: number;
}): number {
  const p = clampPct(input.winRate);
  const q = 1 - p;
  const b = Math.max(0, input.avgRR);
  const f = Math.max(0.0001, Math.min(1, input.riskPct / 100));
  if (b <= 0) return 1;
  const edge = p * b - q;
  if (edge <= 0) return 1;
  const ratio = q / p;
  const exponent = 2 * edge / (b * f);
  const safeRatio = ratio >= 1 ? 0.999 : ratio;
  const ror = Math.pow(safeRatio, exponent);
  return Math.min(1, Math.max(0, ror));
}

function mulberry32(a: number): () => number {
  let t = a >>> 0;
  return function next(): number {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(value, 0), 100) / 100;
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(Math.floor(value), min), max);
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0] ?? 0;
  const clampedP = Math.min(Math.max(p, 0), 1);
  const idx = clampedP * (sorted.length - 1);
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  const lo = sorted[lower] ?? 0;
  const hi = sorted[upper] ?? lo;
  const weight = idx - lower;
  return lo + (hi - lo) * weight;
}
