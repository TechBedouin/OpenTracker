export type DriftState = "HEALTHY" | "DRIFTING" | "BROKEN";

export interface DriftInput {
  baselineWR: number;
  baselineN: number;
  recentWR: number;
  recentN: number;
  baselineAvgR?: number;
  recentAvgR?: number;
}

export interface DriftOutput {
  driftState: DriftState;
  confidence: number;
  zScore: number;
  pValue: number;
  dropMagnitude: number;
  message: string;
}

function normalCDF(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x) / Math.sqrt(2);
  const t = 1.0 / (1.0 + p * absX);
  const y =
    1.0 -
    (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) *
      t *
      Math.exp(-absX * absX);
  return 0.5 * (1.0 + sign * y);
}

function safeRate(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.max(0, Math.min(1, numerator / denominator));
}

export function detectDrift(input: DriftInput): DriftOutput {
  const baselineWR = safeRate(input.baselineWR, 1);
  const recentWR = safeRate(input.recentWR, 1);
  const baselineN = Math.max(0, Math.floor(input.baselineN));
  const recentN = Math.max(0, Math.floor(input.recentN));

  if (baselineN < 5 || recentN < 5) {
    return {
      driftState: "HEALTHY",
      confidence: 0,
      zScore: 0,
      pValue: 1,
      dropMagnitude: 0,
      message: "Insufficient data for drift detection (need 5+ trades per window)",
    };
  }

  const baselineWins = baselineWR * baselineN;
  const recentWins = recentWR * recentN;

  const p = (baselineWins + recentWins) / (baselineN + recentN);
  const se = Math.sqrt(p * (1 - p) * (1 / baselineN + 1 / recentN));
  const z = se === 0 ? 0 : (recentWR - baselineWR) / se;
  const pValue = 2 * (1 - normalCDF(Math.abs(z)));
  const dropMagnitude = baselineWR - recentWR;

  let driftState: DriftState = "HEALTHY";
  const confidence = 1 - pValue;

  if (pValue < 0.05 && dropMagnitude >= 0.15) {
    driftState = "BROKEN";
  } else if (pValue < 0.1 && dropMagnitude >= 0.1) {
    driftState = "DRIFTING";
  }

  const message = (() => {
    if (driftState === "BROKEN") {
      return `Win rate dropped ${(dropMagnitude * 100).toFixed(1)}pp below baseline. Statistically significant (p=${pValue.toFixed(3)}). Consider retirement.`;
    }
    if (driftState === "DRIFTING") {
      return `Win rate down ${(dropMagnitude * 100).toFixed(1)}pp vs baseline. Monitor closely (p=${pValue.toFixed(3)}).`;
    }
    if (dropMagnitude < 0) {
      return `Win rate is ${Math.abs(dropMagnitude * 100).toFixed(1)}pp above baseline. Edge may be strengthening.`;
    }
    return `Win rate within statistical noise of baseline (p=${pValue.toFixed(3)}).`;
  })();

  return {
    driftState,
    confidence: Math.max(0, Math.min(1, confidence)),
    zScore: z,
    pValue: Math.max(0, Math.min(1, pValue)),
    dropMagnitude,
    message,
  };
}

export function driftColor(
  state: DriftState
): "success" | "warning" | "destructive" | "muted" {
  switch (state) {
    case "HEALTHY":
      return "success";
    case "DRIFTING":
      return "warning";
    case "BROKEN":
      return "destructive";
    default:
      return "muted";
  }
}

export function driftLabel(state: DriftState): string {
  switch (state) {
    case "HEALTHY":
      return "Healthy";
    case "DRIFTING":
      return "Drifting";
    case "BROKEN":
      return "Broken";
  }
}
