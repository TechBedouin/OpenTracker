import { z } from 'zod';

export const goalTypeEnum = z.enum(['BOOLEAN', 'COUNT', 'DURATION', 'VALUE']);
export const frequencyEnum = z.enum(['DAILY', 'WEEKLY', 'MONTHLY']);
export const goalCategoryEnum = z.enum(['PROCESS', 'ANTI_BAD_HABIT', 'MILESTONE', 'CUSTOM']);
export const ritualTypeEnum = z.enum(['MORNING', 'EVENING']);
export const marketBiasEnum = z.enum(['BULLISH', 'BEARISH', 'NEUTRAL']);

export const GOAL_TYPE_LABELS: Record<z.infer<typeof goalTypeEnum>, string> = {
  BOOLEAN: 'Yes / No',
  COUNT: 'Count',
  DURATION: 'Duration',
  VALUE: 'Value',
};

export const FREQUENCY_LABELS: Record<z.infer<typeof frequencyEnum>, string> = {
  DAILY: 'Daily',
  WEEKLY: 'Weekly',
  MONTHLY: 'Monthly',
};

export const GOAL_CATEGORY_LABELS: Record<z.infer<typeof goalCategoryEnum>, string> = {
  PROCESS: 'Process',
  ANTI_BAD_HABIT: 'Anti bad-habit',
  MILESTONE: 'Milestone',
  CUSTOM: 'Custom',
};

export const MARKET_BIAS_LABELS: Record<z.infer<typeof marketBiasEnum>, string> = {
  BULLISH: 'Bullish',
  BEARISH: 'Bearish',
  NEUTRAL: 'Neutral',
};

export const createGoalSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  description: z.string().trim().max(2000).optional().nullable(),
  type: goalTypeEnum,
  target: z.number().positive().optional().nullable(),
  unit: z.string().trim().max(40).optional().nullable(),
  frequency: frequencyEnum.default('DAILY'),
  category: goalCategoryEnum.default('PROCESS'),
  successCriteria: z.string().trim().max(500).optional().nullable(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default('#10B981'),
  icon: z.string().trim().max(40).optional().nullable(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional().nullable(),
  templateId: z.string().min(1).optional(),
  isAiSuggested: z.boolean().optional(),
});

export type CreateGoalInput = z.infer<typeof createGoalSchema>;

export const updateGoalSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  type: goalTypeEnum.optional(),
  target: z.number().positive().optional().nullable(),
  unit: z.string().trim().max(40).optional().nullable(),
  frequency: frequencyEnum.optional(),
  category: goalCategoryEnum.optional(),
  successCriteria: z.string().trim().max(500).optional().nullable(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  icon: z.string().trim().max(40).optional().nullable(),
  isActive: z.boolean().optional(),
  endDate: z.coerce.date().optional().nullable(),
});

export type UpdateGoalInput = z.infer<typeof updateGoalSchema>;

export const morningRitualSchema = z.object({
  date: z.coerce.date().optional(),
  accountId: z.string().min(1).optional().nullable(),
  sleepHours: z.number().min(0).max(24).optional().nullable(),
  marketBias: marketBiasEnum.optional().nullable(),
  maxTrades: z.number().int().min(0).max(10).optional().nullable(),
  maxRiskPct: z.number().min(0).max(10).optional().nullable(),
  isNoTradeDay: z.boolean().default(false),
  affirmation: z.string().trim().max(280).optional().nullable(),
});

export type MorningRitualInput = z.infer<typeof morningRitualSchema>;

export const eveningRitualSchema = z.object({
  date: z.coerce.date().optional(),
  accountId: z.string().min(1).optional().nullable(),
  emotionScore: z.number().int().min(1).max(10).optional().nullable(),
  gratitude: z.string().trim().max(280).optional().nullable(),
  tomorrowFocus: z.string().trim().max(280).optional().nullable(),
});

export type EveningRitualInput = z.infer<typeof eveningRitualSchema>;

export const weeklyReviewSchema = z.object({
  weekStartDate: z.coerce.date().optional(),
  wentWell: z.string().trim().max(200, 'Keep it under 200 characters').optional().nullable(),
  brokeProcess: z.string().trim().max(200).optional().nullable(),
  adjustment: z.string().trim().max(200).optional().nullable(),
  gratitude: z.string().trim().max(200).optional().nullable(),
  weekRating: z.number().int().min(1).max(10).optional().nullable(),
});

export type WeeklyReviewInput = z.infer<typeof weeklyReviewSchema>;

export const habitLogSchema = z.object({
  date: z.coerce.date().optional(),
  value: z.number().optional().nullable(),
  completed: z.boolean().default(true),
  isFreezeDay: z.boolean().optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export type HabitLogInput = z.infer<typeof habitLogSchema>;

export const goalFiltersSchema = z.object({
  category: goalCategoryEnum.optional(),
  active: z.enum(['true', 'false']).optional(),
  search: z.string().trim().max(120).optional(),
});

export type GoalFilters = z.infer<typeof goalFiltersSchema>;

export const unlockMilestoneSchema = z.object({
  milestoneId: z.string().min(1),
});

export type UnlockMilestoneInput = z.infer<typeof unlockMilestoneSchema>;
