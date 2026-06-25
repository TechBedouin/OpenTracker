export type GoalTypeCode = 'BOOLEAN' | 'COUNT' | 'DURATION' | 'VALUE';

export interface HabitLogPoint {
  date: string;
  goalId: string;
  goalTitle: string;
  goalType: GoalTypeCode;
  unit: string | null;
  value: number | null;
  completed: boolean;
}

export interface TradeDayPoint {
  date: string;
  wins: number;
  losses: number;
  breakeven: number;
  total: number;
  pnl: number;
}

export interface HabitCorrelation {
  goalId: string;
  goalTitle: string;
  goalType: GoalTypeCode;
  unit: string | null;
  n: number;
  method: 'chi-square' | 'pearson';
  statistic: number;
  pValue: number;
  significant: boolean;
  direction: 'positive' | 'negative' | 'neutral';
  effectText: string;
  trueWinRate: number | null;
  falseWinRate: number | null;
  baseWinRate: number;
  correlation: number | null;
}

export interface FindCorrelationsInput {
  habitLogs: HabitLogPoint[];
  tradeDays: TradeDayPoint[];
  minN?: number;
  alpha?: number;
}

const LANCZOS_G = 7;
const LANCZOS_C = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
  1.5056327351493116e-7,
];
const ITMAX = 200;
const EPS = 3e-12;
const FPMIN = 1e-300;

function lgamma(x: number): number {
  if (x < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
  }
  x -= 1;
  let a = LANCZOS_C[0]!;
  const t = x + LANCZOS_G + 0.5;
  for (let i = 1; i < LANCZOS_C.length; i += 1) {
    a += LANCZOS_C[i]! / (x + i);
  }
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

function gser(a: number, x: number): number {
  if (x <= 0) return 0;
  const gln = lgamma(a);
  let ap = a;
  let sum = 1 / a;
  let del = sum;
  for (let n = 0; n < ITMAX; n += 1) {
    ap += 1;
    del *= x / ap;
    sum += del;
    if (Math.abs(del) < Math.abs(sum) * EPS) break;
  }
  return sum * Math.exp(-x + a * Math.log(x) - gln);
}

function gcf(a: number, x: number): number {
  const gln = lgamma(a);
  let b = x + 1 - a;
  let c = 1 / FPMIN;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= ITMAX; i += 1) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = b + an / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return Math.exp(-x + a * Math.log(x) - gln) * h;
}

function gammq(a: number, x: number): number {
  if (x < 0 || a <= 0) return 1;
  if (x === 0) return 1;
  if (x < a + 1) return 1 - gser(a, x);
  return gcf(a, x);
}

function betacf(a: number, b: number, x: number): number {
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= ITMAX; m += 1) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

function betai(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x),
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betacf(a, b, x)) / a;
  }
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

export function chiSquarePValue(x2: number, df = 1): number {
  if (x2 <= 0) return 1;
  return gammq(df / 2, x2 / 2);
}

export function pearsonPValue(r: number, n: number): number {
  if (n <= 2) return 1;
  const df = n - 2;
  const denom = 1 - r * r;
  if (denom <= 0) return r >= 0 ? 0 : 0;
  const t = (r * Math.sqrt(df)) / Math.sqrt(denom);
  return betai(df / 2, 0.5, df / (df + t * t));
}

export function pearsonR(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < n; i += 1) {
    sx += xs[i]!;
    sy += ys[i]!;
  }
  const mx = sx / n;
  const my = sy / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i]! - mx;
    const dy = ys[i]! - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  const denom = Math.sqrt(sxx * syy);
  if (denom === 0) return 0;
  return sxy / denom;
}

interface Contingency {
  trueWins: number;
  trueLosses: number;
  falseWins: number;
  falseLosses: number;
}

function chiSquareYates(c: Contingency): number {
  const n = c.trueWins + c.trueLosses + c.falseWins + c.falseLosses;
  if (n === 0) return 0;
  const r1 = c.trueWins + c.trueLosses;
  const r2 = c.falseWins + c.falseLosses;
  const c1 = c.trueWins + c.falseWins;
  const c2 = c.trueLosses + c.falseLosses;
  if (r1 === 0 || r2 === 0 || c1 === 0 || c2 === 0) return 0;
  const det = c.trueWins * c.falseLosses - c.trueLosses * c.falseWins;
  const corrected = Math.abs(det) - n / 2;
  return (n * corrected * corrected) / (r1 * r2 * c1 * c2);
}

function pct(value: number): number {
  return Math.round(value * 1000) / 10;
}

function groupLogsByGoal(logs: HabitLogPoint[]): Map<string, HabitLogPoint[]> {
  const map = new Map<string, HabitLogPoint[]>();
  for (const log of logs) {
    const arr = map.get(log.goalId) ?? [];
    arr.push(log);
    map.set(log.goalId, arr);
  }
  return map;
}

function analyzeBoolean(
  goalId: string,
  goalTitle: string,
  unit: string | null,
  habitPoints: HabitLogPoint[],
  tradeByDate: Map<string, TradeDayPoint>,
  minN: number,
  alpha: number,
  baseWinRate: number,
): HabitCorrelation | null {
  const contingency: Contingency = {
    trueWins: 0,
    trueLosses: 0,
    falseWins: 0,
    falseLosses: 0,
  };
  let trueTotal = 0;
  let falseTotal = 0;

  for (const point of habitPoints) {
    const tradeDay = tradeByDate.get(point.date);
    if (!tradeDay || tradeDay.total === 0) continue;
    const wins = tradeDay.wins;
    const losses = tradeDay.losses;
    if (point.completed) {
      contingency.trueWins += wins;
      contingency.trueLosses += losses;
      trueTotal += wins + losses;
    } else {
      contingency.falseWins += wins;
      contingency.falseLosses += losses;
      falseTotal += wins + losses;
    }
  }

  const n = trueTotal + falseTotal;
  if (n < minN || trueTotal === 0 || falseTotal === 0) return null;

  const x2 = chiSquareYates(contingency);
  const pValue = chiSquarePValue(x2, 1);
  const trueWinRate = trueTotal > 0 ? contingency.trueWins / trueTotal : 0;
  const falseWinRate = falseTotal > 0 ? contingency.falseWins / falseTotal : 0;
  const direction =
    trueWinRate > falseWinRate ? 'positive' : trueWinRate < falseWinRate ? 'negative' : 'neutral';
  const significant = pValue < alpha;

  const effectText = `On days you completed "${goalTitle}", win rate ${pct(
    trueWinRate,
  )}% vs ${pct(falseWinRate)}% on days you didn't.`;

  return {
    goalId,
    goalTitle,
    goalType: 'BOOLEAN',
    unit,
    n,
    method: 'chi-square',
    statistic: x2,
    pValue,
    significant,
    direction,
    effectText,
    trueWinRate,
    falseWinRate,
    baseWinRate,
    correlation: null,
  };
}

function analyzeContinuous(
  goalId: string,
  goalTitle: string,
  goalType: GoalTypeCode,
  unit: string | null,
  habitPoints: HabitLogPoint[],
  tradeByDate: Map<string, TradeDayPoint>,
  minN: number,
  alpha: number,
  baseWinRate: number,
): HabitCorrelation | null {
  const xs: number[] = [];
  const ys: number[] = [];

  for (const point of habitPoints) {
    if (point.value === null || !Number.isFinite(point.value)) continue;
    const tradeDay = tradeByDate.get(point.date);
    if (!tradeDay || tradeDay.total === 0) continue;
    xs.push(point.value);
    ys.push(tradeDay.wins / tradeDay.total);
  }

  const n = xs.length;
  if (n < minN) return null;

  const r = pearsonR(xs, ys);
  const pValue = pearsonPValue(r, n);
  const significant = pValue < alpha;
  const direction = r > 0.05 ? 'positive' : r < -0.05 ? 'negative' : 'neutral';

  const higherLower = r > 0 ? 'higher' : 'lower';
  const effectText = `More ${goalTitle}${
    unit ? ` (${unit})` : ''
  } is linked to ${higherLower} win rate (r=${r.toFixed(2)}, n=${n}).`;

  return {
    goalId,
    goalTitle,
    goalType,
    unit,
    n,
    method: 'pearson',
    statistic: r,
    pValue,
    significant,
    direction,
    effectText,
    trueWinRate: null,
    falseWinRate: null,
    baseWinRate,
    correlation: r,
  };
}

export function findHabitCorrelations(input: FindCorrelationsInput): HabitCorrelation[] {
  const minN = input.minN ?? 30;
  const alpha = input.alpha ?? 0.05;

  const tradeByDate = new Map<string, TradeDayPoint>();
  let baseWins = 0;
  let baseTotal = 0;
  for (const day of input.tradeDays) {
    tradeByDate.set(day.date, day);
    baseWins += day.wins;
    baseTotal += day.wins + day.losses;
  }
  const baseWinRate = baseTotal > 0 ? baseWins / baseTotal : 0;

  const grouped = groupLogsByGoal(input.habitLogs);
  const results: HabitCorrelation[] = [];

  for (const [goalId, points] of grouped.entries()) {
    const first = points[0];
    if (!first) continue;
    const isBoolean = first.goalType === 'BOOLEAN';
    const correlation = isBoolean
      ? analyzeBoolean(
          goalId,
          first.goalTitle,
          first.unit,
          points,
          tradeByDate,
          minN,
          alpha,
          baseWinRate,
        )
      : analyzeContinuous(
          goalId,
          first.goalTitle,
          first.goalType,
          first.unit,
          points,
          tradeByDate,
          minN,
          alpha,
          baseWinRate,
        );
    if (correlation) results.push(correlation);
  }

  return results.sort((a, b) => {
    if (a.significant !== b.significant) {
      return a.significant ? -1 : 1;
    }
    return a.pValue - b.pValue;
  });
}
