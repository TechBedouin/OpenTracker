import { Decimal } from "decimal.js";

export interface ProjectEquityInput {
  startingBalance: number;
  winRate: number;
  avgRR: number;
  riskPct: number;
  tradesPerMonth: number;
  months: number;
  compound: boolean;
}

export interface ProjectEquityPoint {
  month: number;
  trades: number;
  expectedBalance: number;
  bestCase: number;
  worstCase: number;
  medianCase: number;
}

export interface ProjectEquityResult {
  points: ProjectEquityPoint[];
  finalExpected: number;
  finalBest: number;
  finalWorst: number;
  finalMedian: number;
  totalTrades: number;
  expectedRoiPct: number;
  expectedMonthlyReturnPct: number;
  growthMultiple: number;
}

export function projectEquityCurve(input: ProjectEquityInput): ProjectEquityResult {
  const months = Math.max(1, Math.floor(input.months));
  const tradesPerMonth = Math.max(1, Math.floor(input.tradesPerMonth));
  const starting = new Decimal(Math.max(0, input.startingBalance));
  const p = Math.min(Math.max(input.winRate, 0), 100) / 100;
  const q = 1 - p;
  const rMultiple = Math.max(0, input.avgRR);
  const f = Math.min(Math.max(input.riskPct, 0), 100) / 100;

  const expectedPerTrade = new Decimal(p * rMultiple - q);
  const monthlyReturn = new Decimal(1)
    .plus(expectedPerTrade.times(f))
    .pow(tradesPerMonth)
    .minus(1);

  const points: ProjectEquityPoint[] = [];
  let bestMultiple = new Decimal(1);
  let worstMultiple = new Decimal(1);
  let medianMultiple = new Decimal(1);
  let expectedMultiple = new Decimal(1);

  for (let m = 1; m <= months; m += 1) {
    const trades = m * tradesPerMonth;
    const monthlyGrowth = new Decimal(1).plus(monthlyReturn);
    const monthlyBestGrowth = new Decimal(1)
      .plus(new Decimal(f).times(rMultiple))
      .pow(tradesPerMonth);
    const monthlyWorstGrowth = new Decimal(1).minus(f).pow(tradesPerMonth);
    const monthlyMedianGrowth = computeMedianGrowth(p, rMultiple, f, tradesPerMonth);

    bestMultiple = bestMultiple.times(monthlyBestGrowth);
    worstMultiple = worstMultiple.times(monthlyWorstGrowth);
    medianMultiple = medianMultiple.times(monthlyMedianGrowth);
    expectedMultiple = expectedMultiple.times(monthlyGrowth);

    const balance = input.compound ? expectedMultiple.times(starting) : starting;
    const best = input.compound ? bestMultiple.times(starting) : starting;
    const worst = input.compound ? worstMultiple.times(starting) : starting;
    const median = input.compound ? medianMultiple.times(starting) : starting;

    points.push({
      month: m,
      trades,
      expectedBalance: balance.toNumber(),
      bestCase: best.toNumber(),
      worstCase: worst.toNumber(),
      medianCase: median.toNumber(),
    });
  }

  const totalTrades = months * tradesPerMonth;
  const finalExpected = points[points.length - 1]?.expectedBalance ?? starting.toNumber();
  const finalBest = points[points.length - 1]?.bestCase ?? starting.toNumber();
  const finalWorst = points[points.length - 1]?.worstCase ?? starting.toNumber();
  const finalMedian = points[points.length - 1]?.medianCase ?? starting.toNumber();

  const expectedRoiPct =
    starting.gt(0) && finalExpected > 0
      ? new Decimal(finalExpected).minus(starting).dividedBy(starting).times(100).toNumber()
      : 0;
  const expectedMonthlyReturnPct = monthlyReturn.times(100).toNumber();
  const growthMultiple = starting.gt(0) ? finalExpected / starting.toNumber() : 0;

  return {
    points,
    finalExpected,
    finalBest,
    finalWorst,
    finalMedian,
    totalTrades,
    expectedRoiPct,
    expectedMonthlyReturnPct,
    growthMultiple,
  };
}

function computeMedianGrowth(
  p: number,
  rMultiple: number,
  f: number,
  trades: number,
): number {
  if (p <= 0) {
    return Math.pow(1 - f, trades);
  }
  if (p >= 1) {
    return Math.pow(1 + f * rMultiple, trades);
  }
  const losses = (1 - p) * trades;
  const wins = p * trades;
  return Math.pow(1 - f, losses) * Math.pow(1 + f * rMultiple, wins);
}
