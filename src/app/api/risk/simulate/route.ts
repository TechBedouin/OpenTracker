import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { runMonteCarlo, type MonteCarloResult } from "@/lib/risk/monte-carlo";
import { projectEquityCurve, type ProjectEquityResult } from "@/lib/risk/project-equity";
import { simulateSchema, type SimulateInput } from "@/lib/validators/risk";
import { createRateLimiter, getClientIdentifier } from "@/lib/rate-limit";

export const runtime = "nodejs";

interface MonteCarloPreview {
  kind: "MONTE_CARLO_ROR";
  summary: {
    pathsRun: number;
    survivalProbability: number;
    ruinProbability: number;
    medianEndingBalance: number;
    meanEndingBalance: number;
    p5EndingBalance: number;
    p95EndingBalance: number;
    medianMaxDrawdownPct: number;
    analyticalRiskOfRuin: number;
  };
  finalBalanceDistribution: number[];
}

interface CompoundPreview {
  kind: "COMPOUND_PROJECTION";
  points: ProjectEquityResult["points"];
  finalExpected: number;
  finalBest: number;
  finalWorst: number;
  finalMedian: number;
  totalTrades: number;
  expectedRoiPct: number;
  expectedMonthlyReturnPct: number;
  growthMultiple: number;
}

const riskSimulateRateLimit = createRateLimiter("risk:simulate", {
  max: 30,
  windowMs: 1000 * 60,
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const identifier = getClientIdentifier(request.headers);
  const limit = await riskSimulateRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many simulation requests. Slow down." },
      { status: 429 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = simulateSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid simulation payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const payload: SimulateInput = parsed.data;

  if (payload.kind === "MONTE_CARLO_ROR") {
    const result: MonteCarloResult = runMonteCarlo({
      winRate: payload.winRate,
      avgRR: payload.avgRR,
      riskPct: payload.riskPct,
      trades: payload.trades,
      startingBalance: payload.startingBalance,
      paths: payload.paths,
      ruinThresholdPct: payload.ruinThresholdPct,
    });

    const slim: MonteCarloPreview = {
      kind: "MONTE_CARLO_ROR",
      summary: {
        pathsRun: result.pathsRun,
        survivalProbability: result.survivalProbability,
        ruinProbability: result.ruinProbability,
        medianEndingBalance: result.medianEndingBalance,
        meanEndingBalance: result.meanEndingBalance,
        p5EndingBalance: result.p5EndingBalance,
        p95EndingBalance: result.p95EndingBalance,
        medianMaxDrawdownPct: result.medianMaxDrawdownPct,
        analyticalRiskOfRuin: result.analyticalRiskOfRuin,
      },
      finalBalanceDistribution: result.finalBalanceDistribution,
    };

    await persistSimulation(session.user.id, payload, slim, result);
    return NextResponse.json(slim);
  }

  const projection: ProjectEquityResult = projectEquityCurve({
    winRate: payload.winRate,
    avgRR: payload.avgRR,
    riskPct: payload.riskPct,
    tradesPerMonth: payload.tradesPerMonth,
    months: payload.months,
    startingBalance: payload.startingBalance,
    compound: payload.compound,
  });

  const slim: CompoundPreview = {
    kind: "COMPOUND_PROJECTION",
    points: projection.points,
    finalExpected: projection.finalExpected,
    finalBest: projection.finalBest,
    finalWorst: projection.finalWorst,
    finalMedian: projection.finalMedian,
    totalTrades: projection.totalTrades,
    expectedRoiPct: projection.expectedRoiPct,
    expectedMonthlyReturnPct: projection.expectedMonthlyReturnPct,
    growthMultiple: projection.growthMultiple,
  };

  await persistSimulation(session.user.id, payload, slim, null, projection);
  return NextResponse.json(slim);
}

async function persistSimulation(
  userId: string,
  payload: SimulateInput,
  slim: unknown,
  monteCarlo: MonteCarloResult | null,
  projection?: ProjectEquityResult,
) {
  try {
    await prisma.simulation.create({
      data: {
        userId,
        kind: payload.kind,
        inputs: payload as unknown as object,
        outputs: slim as unknown as object,
        paths: monteCarlo
          ? (monteCarlo.paths as unknown as object)
          : (projection?.points as unknown as object) ?? undefined,
      },
    });
  } catch {
    // Persist failures are non-fatal for read-only simulations.
  }
}
