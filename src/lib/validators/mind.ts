import { z } from "zod";

export const checkInTypeSchema = z.enum(["MORNING", "PRE_TRADE", "POST_TRADE"]);

export const patternTypeSchema = z.enum([
  "OVERTRADING",
  "REVENGE",
  "TILT",
  "SESSION_CREEP",
  "FOMO_CLUSTER",
  "SIZE_CREEP",
  "HESITATION_IGNORED",
]);

export const patternSeveritySchema = z.coerce.number().int().min(1).max(3);

export const scoreRange = z.coerce.number().int().min(1).max(10);
export const scoreRangeZero = z.coerce.number().int().min(0).max(10);
export const sleepQualityRange = z.coerce.number().int().min(1).max(5);
export const gutFeelRange = z.coerce.number().int().min(0).max(10);
export const energyRange = z.coerce.number().int().min(1).max(10);
export const confidenceRange = z.coerce.number().int().min(1).max(10);
export const sleepHoursRange = z.coerce.number().min(0).max(16);

export const morningCheckInSchema = z.object({
  type: z.literal("MORNING"),
  sleepHours: sleepHoursRange.optional(),
  sleepQuality: sleepQualityRange.optional(),
  mood: scoreRange.optional(),
  energy: energyRange.optional(),
  confidence: confidenceRange.optional(),
  intention: z.string().trim().max(500).optional(),
});

export const preTradeCheckInSchema = z.object({
  type: z.literal("PRE_TRADE"),
  tradeId: z.string().min(1).optional(),
  mood: scoreRange,
  gutFeel: gutFeelRange,
  confidence: confidenceRange.optional(),
  fomo: z.boolean(),
  hesitation: z.boolean(),
  hesitationMs: z.coerce.number().int().min(0).max(120000).optional(),
  intention: z.string().trim().max(280).optional(),
});

export const postTradeCheckInSchema = z.object({
  type: z.literal("POST_TRADE"),
  tradeId: z.string().min(1).optional(),
  satisfaction: scoreRangeZero.optional(),
  regret: scoreRangeZero.optional(),
  relief: scoreRangeZero.optional(),
  frustration: scoreRangeZero.optional(),
  lesson: z.string().trim().max(2000).optional(),
  dqs: z.coerce.number().int().min(0).max(100).optional(),
  voiceNoteId: z.string().min(1).optional(),
});

export const createCheckInSchema = z.discriminatedUnion("type", [
  morningCheckInSchema,
  preTradeCheckInSchema,
  postTradeCheckInSchema,
]);

export const updateCheckInSchema = z.object({
  mood: scoreRange.optional(),
  energy: energyRange.optional(),
  sleepHours: sleepHoursRange.optional(),
  sleepQuality: sleepQualityRange.optional(),
  confidence: confidenceRange.optional(),
  intention: z.string().trim().max(500).optional(),
  hesitation: z.boolean().optional(),
  hesitationMs: z.coerce.number().int().min(0).max(120000).optional(),
  fomo: z.boolean().optional(),
  gutFeel: gutFeelRange.optional(),
  satisfaction: scoreRangeZero.optional(),
  regret: scoreRangeZero.optional(),
  relief: scoreRangeZero.optional(),
  frustration: scoreRangeZero.optional(),
  lesson: z.string().trim().max(2000).optional(),
  dqs: z.coerce.number().int().min(0).max(100).optional(),
  voiceNoteId: z.string().min(1).optional(),
});

export const checkInFiltersSchema = z.object({
  type: checkInTypeSchema.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  take: z.coerce.number().int().min(1).max(200).optional(),
  skip: z.coerce.number().int().min(0).optional(),
});

export const voiceNoteCreateSchema = z.object({
  durationSec: z.coerce.number().int().min(1).max(600),
  audioUrl: z.string().min(1).max(2000),
  transcript: z.string().trim().max(20000).optional(),
  toneScore: z.coerce.number().min(0).max(1).optional(),
  sentiment: z.string().trim().max(40).optional(),
  pitchVar: z.coerce.number().min(0).max(1000).optional(),
  rateWPM: z.coerce.number().int().min(0).max(400).optional(),
});

export const behavioralPatternAckSchema = z.object({
  acknowledgedAt: z.coerce.date().optional(),
});

export const futureSelfLetterSchema = z.object({
  title: z.string().trim().min(1).max(120),
  content: z.string().trim().min(1).max(10000),
  triggers: z
    .object({
      afterLosses: z.coerce.number().int().min(0).max(20).optional(),
      afterDrawdown: z.coerce.number().min(0).max(100).optional(),
      onTilt: z.boolean().optional(),
    })
    .optional(),
});

export type MorningCheckIn = z.infer<typeof morningCheckInSchema>;
export type PreTradeCheckIn = z.infer<typeof preTradeCheckInSchema>;
export type PostTradeCheckIn = z.infer<typeof postTradeCheckInSchema>;
export type CreateCheckIn = z.infer<typeof createCheckInSchema>;
export type UpdateCheckIn = z.infer<typeof updateCheckInSchema>;
export type CheckInFilters = z.infer<typeof checkInFiltersSchema>;
export type VoiceNoteCreate = z.infer<typeof voiceNoteCreateSchema>;
export type FutureSelfLetterInput = z.infer<typeof futureSelfLetterSchema>;
export type PatternTypeValue = z.infer<typeof patternTypeSchema>;
