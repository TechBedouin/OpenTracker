export interface ProcessScoreInput {
  ritualCompleted: number;
  ruleAdherence: number;
  noTradeDaysRespected: number;
  weeklyReviewDone: number;
}

export type ProcessScoreBand = 'excellent' | 'good' | 'warning' | 'critical';

export interface ProcessScoreBreakdown {
  score: number;
  ritual: number;
  adherence: number;
  noTrade: number;
  weeklyReview: number;
  ritualWeight: number;
  adherenceWeight: number;
  noTradeWeight: number;
  weeklyReviewWeight: number;
  band: ProcessScoreBand;
  inputs: ProcessScoreInput;
}

export const PROCESS_SCORE_WEIGHTS = {
  ritual: 0.4,
  adherence: 0.3,
  noTrade: 0.15,
  weeklyReview: 0.15,
} as const;

const MIN_SCORE = 0;
const MAX_SCORE = 100;

function clampRatio(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function calculateProcessScore(input: ProcessScoreInput): number {
  const ritual = clampRatio(input.ritualCompleted);
  const adherence = clampRatio(input.ruleAdherence);
  const noTrade = clampRatio(input.noTradeDaysRespected);
  const weeklyReview = clampRatio(input.weeklyReviewDone);

  const weighted =
    ritual * PROCESS_SCORE_WEIGHTS.ritual +
    adherence * PROCESS_SCORE_WEIGHTS.adherence +
    noTrade * PROCESS_SCORE_WEIGHTS.noTrade +
    weeklyReview * PROCESS_SCORE_WEIGHTS.weeklyReview;

  const score = Math.round(weighted * MAX_SCORE);
  return Math.min(MAX_SCORE, Math.max(MIN_SCORE, score));
}

export function scoreBand(score: number): ProcessScoreBand {
  if (score >= 80) return 'excellent';
  if (score >= 60) return 'good';
  if (score >= 40) return 'warning';
  return 'critical';
}

export function bandLabel(band: ProcessScoreBand): string {
  switch (band) {
    case 'excellent':
      return 'Elite process';
    case 'good':
      return 'Solid process';
    case 'warning':
      return 'Process slipping';
    case 'critical':
      return 'Reset required';
  }
}

export function bandColor(band: ProcessScoreBand): string {
  switch (band) {
    case 'excellent':
      return '#10B981';
    case 'good':
      return '#FBBF24';
    case 'warning':
      return '#F87171';
    case 'critical':
      return '#DC2626';
  }
}

export function calculateProcessScoreBreakdown(input: ProcessScoreInput): ProcessScoreBreakdown {
  const ritual = clampRatio(input.ritualCompleted);
  const adherence = clampRatio(input.ruleAdherence);
  const noTrade = clampRatio(input.noTradeDaysRespected);
  const weeklyReview = clampRatio(input.weeklyReviewDone);

  const score = calculateProcessScore(input);
  const maxContribution = MAX_SCORE;

  return {
    score,
    ritual: Math.round(ritual * PROCESS_SCORE_WEIGHTS.ritual * maxContribution),
    adherence: Math.round(adherence * PROCESS_SCORE_WEIGHTS.adherence * maxContribution),
    noTrade: Math.round(noTrade * PROCESS_SCORE_WEIGHTS.noTrade * maxContribution),
    weeklyReview: Math.round(weeklyReview * PROCESS_SCORE_WEIGHTS.weeklyReview * maxContribution),
    ritualWeight: PROCESS_SCORE_WEIGHTS.ritual,
    adherenceWeight: PROCESS_SCORE_WEIGHTS.adherence,
    noTradeWeight: PROCESS_SCORE_WEIGHTS.noTrade,
    weeklyReviewWeight: PROCESS_SCORE_WEIGHTS.weeklyReview,
    band: scoreBand(score),
    inputs: {
      ritualCompleted: ritual,
      ruleAdherence: adherence,
      noTradeDaysRespected: noTrade,
      weeklyReviewDone: weeklyReview,
    },
  };
}

export function formatProcessScore(score: number): string {
  return String(Math.round(score));
}
