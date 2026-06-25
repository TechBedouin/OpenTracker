import { Decimal } from "decimal.js";

import type { Trade } from "@prisma/client";

export interface AsymmetryScoreInput {
  expectancy: number;
  winRate: number;
  avgRR: number;
  sharpe: number;
  adherence: number;
  decayPenalty: number;
}

export interface AsymmetryScoreComponents {
  expectancyScore: number;
  winRRScore: number;
  sharpeScore: number;
  adherenceScore: number;
  decayScore: number;
  total: number;
  grade: "ELITE" | "STRONG" | "FAIR" | "WEAK" | "BROKEN";
  notes: string[];
}

export function calculateAsymmetryScore(
  input: AsymmetryScoreInput
): AsymmetryScoreComponents {
  const expectancyScore = clamp01(input.expectancy / 1) * 30;
  const winRRScore = clamp01(input.winRate * input.avgRR) * 25;
  const sharpeScore = clamp01(input.sharpe / 2) * 20;
  const adherenceScore = clamp01(input.adherence) * 15;
  const decayScore = clamp01(1 - input.decayPenalty) * 10;
  const total = Math.round(
    expectancyScore + winRRScore + sharpeScore + adherenceScore + decayScore
  );

  let grade: AsymmetryScoreComponents["grade"] = "BROKEN";
  if (total >= 80) grade = "ELITE";
  else if (total >= 65) grade = "STRONG";
  else if (total >= 45) grade = "FAIR";
  else if (total >= 25) grade = "WEAK";

  const notes: string[] = [];
  if (input.expectancy < 0) {
    notes.push("Negative expectancy — system has no edge in this window.");
  } else if (input.expectancy < 0.2) {
    notes.push("Expectancy under 0.2R is statistically fragile.");
  } else if (input.expectancy > 0.6) {
    notes.push("Expectancy above 0.6R is elite territory.");
  }

  if (input.sharpe < 0.5) {
    notes.push("Sharpe below 0.5 — volatility is dominating the edge.");
  }

  if (input.decayPenalty > 0.2) {
    notes.push("One or more setups are drifting from baseline.");
  }

  if (input.adherence < 0.6) {
    notes.push("Setup adherence under 60% — process score is dragging the total.");
  }

  return {
    expectancyScore: Math.round(expectancyScore * 10) / 10,
    winRRScore: Math.round(winRRScore * 10) / 10,
    sharpeScore: Math.round(sharpeScore * 10) / 10,
    adherenceScore: Math.round(adherenceScore * 10) / 10,
    decayScore: Math.round(decayScore * 10) / 10,
    total,
    grade,
    notes,
  };
}

export interface ComputeAdherence {
  preFlightPassed: boolean | null;
  processGrade: string | null;
  grade: string | null;
}

export function computeAdherencePct(
  trades: Trade[],
  options: { withAdherence?: ComputeAdherence[] } = {}
): number {
  if (trades.length === 0) return 0;
  let passed = 0;
  for (const t of trades) {
    let ok = false;
    if (t.preFlightPassed) ok = true;
    if (!ok) {
      const g = t.grade ?? t.processGrade;
      if (g === "A_PLUS" || g === "A" || g === "B") ok = true;
    }
    if (ok) passed += 1;
  }
  void options;
  return passed / trades.length;
}

export function computeDecayPenalty(
  decayResults: Array<{ severity: "HEALTHY" | "DRIFTING" | "BROKEN" }>
): number {
  if (decayResults.length === 0) return 0;
  let penalty = 0;
  for (const r of decayResults) {
    if (r.severity === "BROKEN") penalty += 0.4;
    else if (r.severity === "DRIFTING") penalty += 0.15;
  }
  return Math.min(1, penalty);
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.min(Math.max(v, 0), 1);
}

export function aggregateAsymmetry(
  trades: Trade[],
  options: {
    expectancy: number;
    winRate: number;
    avgRR: number;
    sharpe: number;
    decayResults: Array<{ severity: "HEALTHY" | "DRIFTING" | "BROKEN" }>;
  }
): AsymmetryScoreComponents {
  const adherence = computeAdherencePct(trades);
  const decayPenalty = computeDecayPenalty(options.decayResults);
  return calculateAsymmetryScore({
    expectancy: options.expectancy,
    winRate: options.winRate / 100,
    avgRR: options.avgRR,
    sharpe: options.sharpe,
    adherence,
    decayPenalty,
  });
}

void Decimal;
