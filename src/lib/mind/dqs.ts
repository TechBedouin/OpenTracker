export interface DQSFactors {
  hesitationMs: number;
  voiceToneScore: number;
  fomo: boolean;
  regretScore: number;
  sleepHours: number;
}

export interface DQSBreakdown {
  total: number;
  hesitationScore: number;
  voiceToneScore: number;
  fomoAbsence: number;
  regretInverse: number;
  sleepAdequacy: number;
}

const HESITATION_CAP_MS = 5000;
const SLEEP_MIN_HOURS = 4;
const SLEEP_MAX_HOURS = 8;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

export function calculateDQS(factors: DQSFactors): number {
  return calculateDQSBreakdown(factors).total;
}

export function calculateDQSBreakdown(factors: DQSFactors): DQSBreakdown {
  const hesitationMs = Math.max(0, factors.hesitationMs);
  const hesitationScore = clamp01(hesitationMs / HESITATION_CAP_MS);
  const voiceToneScore = clamp01(factors.voiceToneScore);
  const fomoAbsence = factors.fomo ? 0 : 1;
  const regretScore = Math.max(0, Math.min(10, factors.regretScore));
  const regretInverse = clamp01(1 - regretScore / 10);
  const sleepHours = Math.max(0, factors.sleepHours);
  const sleepAdequacy = clamp01(
    (sleepHours - SLEEP_MIN_HOURS) / (SLEEP_MAX_HOURS - SLEEP_MIN_HOURS)
  );

  const weighted =
    hesitationScore * 0.15 +
    voiceToneScore * 0.25 +
    fomoAbsence * 0.2 +
    regretInverse * 0.25 +
    sleepAdequacy * 0.15;

  return {
    total: Math.round(weighted * 100),
    hesitationScore,
    voiceToneScore,
    fomoAbsence,
    regretInverse,
    sleepAdequacy,
  };
}

export type DQSGrade = "elite" | "strong" | "neutral" | "weak" | "critical";

export function dqsGrade(score: number): DQSGrade {
  if (score >= 85) return "elite";
  if (score >= 70) return "strong";
  if (score >= 50) return "neutral";
  if (score >= 30) return "weak";
  return "critical";
}

export const DQS_LABELS: Record<DQSGrade, string> = {
  elite: "Elite",
  strong: "Strong",
  neutral: "Neutral",
  weak: "Weak",
  critical: "Critical",
};
