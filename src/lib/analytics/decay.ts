import type { Trade } from "@prisma/client";
import type { SetupStat } from "@prisma/client";

export interface SetupDecayInput {
  setupTag: string;
  recent: Trade[];
  baseline: Trade[];
  windowSize: number;
  baselineSize: number;
  decayThreshold: number;
  alpha: number;
}

export interface DecayTestResult {
  setupTag: string;
  sampleSize: number;
  recentSize: number;
  baselineSize: number;
  recentWinRate: number;
  baselineWinRate: number;
  recentAvgR: number;
  baselineAvgR: number;
  winRateDelta: number;
  zStatistic: number;
  pValue: number;
  tStatistic: number;
  tPValue: number;
  driftFlag: boolean;
  severity: "HEALTHY" | "DRIFTING" | "BROKEN";
  message: string;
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

function isWin(t: Trade): boolean {
  return (toNumber(t.pnlR) ?? 0) > 0;
}

export function twoProportionZTest(
  successesA: number,
  nA: number,
  successesB: number,
  nB: number
): { z: number; pValue: number } {
  if (nA === 0 || nB === 0) {
    return { z: 0, pValue: 1 };
  }
  const pA = successesA / nA;
  const pB = successesB / nB;
  const pPool = (successesA + successesB) / (nA + nB);
  const variance = pPool * (1 - pPool) * (1 / nA + 1 / nB);
  if (variance === 0) {
    return { z: 0, pValue: 1 };
  }
  const z = (pA - pB) / Math.sqrt(variance);
  const pValue = twoTailedNormalPValue(z);
  return { z, pValue };
}

export function welchTTest(
  valuesA: number[],
  valuesB: number[]
): { t: number; pValue: number } {
  if (valuesA.length < 2 || valuesB.length < 2) {
    return { t: 0, pValue: 1 };
  }
  const meanA = valuesA.reduce((s, v) => s + v, 0) / valuesA.length;
  const meanB = valuesB.reduce((s, v) => s + v, 0) / valuesB.length;
  const varA =
    valuesA.reduce((s, v) => s + Math.pow(v - meanA, 2), 0) / (valuesA.length - 1);
  const varB =
    valuesB.reduce((s, v) => s + Math.pow(v - meanB, 2), 0) / (valuesB.length - 1);
  const seSquared = varA / valuesA.length + varB / valuesB.length;
  if (seSquared === 0) {
    return { t: 0, pValue: 1 };
  }
  const t = (meanA - meanB) / Math.sqrt(seSquared);
  const dfNum = Math.pow(seSquared, 2);
  const dfDenA = Math.pow(varA / valuesA.length, 2) / (valuesA.length - 1);
  const dfDenB = Math.pow(varB / valuesB.length, 2) / (valuesB.length - 1);
  const df =
    dfDenA + dfDenB > 0 ? dfNum / (dfDenA + dfDenB) : valuesA.length + valuesB.length - 2;
  const pValue = twoTailedTPValue(Math.abs(t), Math.max(2, df));
  return { t, pValue };
}

function twoTailedNormalPValue(z: number): number {
  const absZ = Math.abs(z);
  const p = 0.5 * erfc(absZ / Math.SQRT2);
  return Math.min(1, Math.max(0, 2 * p));
}

function twoTailedTPValue(t: number, df: number): number {
  if (!Number.isFinite(t) || df < 1) return 1;
  const x = df / (df + t * t);
  const p = 0.5 * regularizedIncompleteBeta(x, df / 2, 0.5);
  return Math.min(1, Math.max(0, 2 * p));
}

function erfc(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * absX);
  const y =
    1 -
    ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);
  return 1 - sign * y;
}

function logGamma(x: number): number {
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

function regularizedIncompleteBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const lbeta =
    logGamma(a) + logGamma(b) - logGamma(a + b);
  const front = Math.exp(
    Math.log(x) * a + Math.log(1 - x) * b - lbeta
  ) / a;
  let f = 1;
  let c = 1;
  let d = 0;
  for (let i = 0; i <= 200; i += 1) {
    let num: number;
    if (i === 0) num = 1;
    else if (i % 2 === 0) {
      const m = i / 2;
      num = (m * (b - m) * x) / ((a + 2 * m - 1) * (a + 2 * m));
    } else {
      const m = (i - 1) / 2;
      num = -((a + m) * (a + b + m) * x) / ((a + 2 * m) * (a + 2 * m + 1));
    }
    d = 1 + num * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    d = 1 / d;
    c = 1 + num / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    f *= c * d;
    if (Math.abs(c * d - 1) < 1e-7) break;
  }
  return (front * (f - 1));
}

export function detectSetupDecay(input: SetupDecayInput): DecayTestResult {
  const recent = input.recent;
  const baseline = input.baseline;

  const recentWins = recent.filter(isWin).length;
  const baselineWins = baseline.filter(isWin).length;
  const recentWinRate = recent.length > 0 ? (recentWins / recent.length) * 100 : 0;
  const baselineWinRate = baseline.length > 0 ? (baselineWins / baseline.length) * 100 : 0;
  const recentRs = recent.map((t) => toNumber(t.pnlR) ?? 0);
  const baselineRs = baseline.map((t) => toNumber(t.pnlR) ?? 0);
  const recentAvgR =
    recentRs.length > 0
      ? recentRs.reduce((s, v) => s + v, 0) / recentRs.length
      : 0;
  const baselineAvgR =
    baselineRs.length > 0
      ? baselineRs.reduce((s, v) => s + v, 0) / baselineRs.length
      : 0;

  const winRateDelta = recentWinRate - baselineWinRate;

  const { z, pValue } = twoProportionZTest(
    recentWins,
    recent.length,
    baselineWins,
    baseline.length
  );
  const { t, pValue: tPValue } = welchTTest(recentRs, baselineRs);

  const drop = baselineWinRate - recentWinRate;
  const driftFlag =
    recent.length >= input.windowSize &&
    baseline.length >= input.baselineSize &&
    drop >= input.decayThreshold &&
    pValue < input.alpha;

  let severity: DecayTestResult["severity"] = "HEALTHY";
  if (driftFlag && drop >= 30) severity = "BROKEN";
  else if (driftFlag) severity = "DRIFTING";

  const message = driftFlag
    ? `Setup '${input.setupTag}' has decayed. Recent WR ${recentWinRate.toFixed(1)}% vs baseline ${baselineWinRate.toFixed(1)}% (p=${pValue.toFixed(3)}). Consider pausing.`
    : `Setup '${input.setupTag}' is within expected variance (recent ${recentWinRate.toFixed(1)}% vs baseline ${baselineWinRate.toFixed(1)}%, p=${pValue.toFixed(3)}).`;

  return {
    setupTag: input.setupTag,
    sampleSize: recent.length + baseline.length,
    recentSize: recent.length,
    baselineSize: baseline.length,
    recentWinRate,
    baselineWinRate,
    recentAvgR,
    baselineAvgR,
    winRateDelta,
    zStatistic: z,
    pValue,
    tStatistic: t,
    tPValue,
    driftFlag,
    severity,
    message,
  };
}

export interface DecayScanResult {
  setupTags: string[];
  results: DecayTestResult[];
  flagCount: number;
  brokenCount: number;
}

export function scanSetupDecay(
  trades: Trade[],
  options: {
    windowSize?: number;
    baselineSize?: number;
    decayThresholdPct?: number;
    alpha?: number;
  } = {}
): DecayScanResult {
  const windowSize = options.windowSize ?? 30;
  const baselineSize = options.baselineSize ?? 100;
  const decayThreshold = options.decayThresholdPct ?? 15;
  const alpha = options.alpha ?? 0.05;

  const closed = trades
    .filter((t) => t.status === "CLOSED" && t.exitTime !== null)
    .sort(
      (a, b) =>
        (a.exitTime as Date).getTime() - (b.exitTime as Date).getTime()
    );

  const groups = new Map<string, Trade[]>();
  for (const t of closed) {
    const tag = t.setupId
      ? `setup-${t.setupId.slice(-6)}`
      : (t.tags?.[0] ?? "untagged");
    const list = groups.get(tag) ?? [];
    list.push(t);
    groups.set(tag, list);
  }

  const results: DecayTestResult[] = [];
  for (const [tag, list] of groups.entries()) {
    if (list.length < windowSize) {
      results.push({
        setupTag: tag,
        sampleSize: list.length,
        recentSize: list.length,
        baselineSize: 0,
        recentWinRate:
          list.length > 0
            ? (list.filter(isWin).length / list.length) * 100
            : 0,
        baselineWinRate: 0,
        recentAvgR:
          list.length > 0
            ? list.reduce((s, t) => s + (toNumber(t.pnlR) ?? 0), 0) / list.length
            : 0,
        baselineAvgR: 0,
        winRateDelta: 0,
        zStatistic: 0,
        pValue: 1,
        tStatistic: 0,
        tPValue: 1,
        driftFlag: false,
        severity: "HEALTHY",
        message: `Setup '${tag}' has insufficient data (${list.length} < ${windowSize}).`,
      });
      continue;
    }
    const recent = list.slice(-windowSize);
    const baseline = list.slice(0, Math.max(baselineSize, list.length - windowSize));
    const result = detectSetupDecay({
      setupTag: tag,
      recent,
      baseline,
      windowSize,
      baselineSize,
      decayThreshold,
      alpha,
    });
    results.push(result);
  }

  return {
    setupTags: Array.from(groups.keys()),
    results: results.sort((a, b) => (b.driftFlag ? 1 : 0) - (a.driftFlag ? 1 : 0)),
    flagCount: results.filter((r) => r.driftFlag).length,
    brokenCount: results.filter((r) => r.severity === "BROKEN").length,
  };
}

export function buildSetupStatFromDecay(
  decay: DecayTestResult,
  recent: Trade[],
  baseline: Trade[]
): Pick<
  SetupStat,
  | "sampleSize"
  | "winRate"
  | "expectancyR"
  | "profitFactor"
  | "baselineWinRate"
  | "decayFlag"
  | "decayPValue"
> {
  const recentR = recent.map((t) => toNumber(t.pnlR) ?? 0);
  const baselineWins = baseline.filter(isWin).length;
  const recentWins = recent.filter(isWin).length;
  const totalR = recentR.reduce((s, v) => s + v, 0);
  let grossProfit = 0;
  let grossLoss = 0;
  for (const t of recent) {
    const pnl = toNumber(t.pnl) ?? 0;
    if (pnl > 0) grossProfit += pnl;
    else if (pnl < 0) grossLoss += Math.abs(pnl);
  }
  return {
    sampleSize: recent.length + baseline.length,
    winRate: recent.length > 0 ? (recentWins / recent.length) * 100 : 0,
    expectancyR: recent.length > 0 ? totalR / recent.length : 0,
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99 : 0,
    baselineWinRate:
      baseline.length > 0 ? (baselineWins / baseline.length) * 100 : 0,
    decayFlag: decay.driftFlag,
    decayPValue: decay.pValue,
  };
}
