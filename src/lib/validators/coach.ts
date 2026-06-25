import { z } from "zod";

export const toneSchema = z.enum(["MENTOR", "DRILL_SERGEANT", "THERAPIST", "PEER"]);
export const modeSchema = z.enum([
  "CHAT",
  "GRADING",
  "DEVILS_ADVOCATE",
  "REVIEW",
  "REPLAY",
  "FORENSICS",
]);

export const attachmentSchema = z.object({
  kind: z.enum(["image", "audio", "text"]),
  url: z.string().min(1).max(2000).optional(),
  mimeType: z.string().min(1).max(120).optional(),
  width: z.number().int().min(1).max(20000).optional(),
  height: z.number().int().min(1).max(20000).optional(),
  text: z.string().max(4000).optional(),
});

export const citationSchema = z.object({
  type: z.enum(["trade", "goal", "rule", "checkin", "pattern", "stat"]),
  id: z.string().min(1).max(120),
  label: z.string().min(1).max(160),
  detail: z.string().max(400).optional(),
  href: z.string().min(1).max(400).optional(),
});

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  tone: toneSchema.default("MENTOR"),
  mode: modeSchema.default("CHAT"),
  pinned: z.boolean().default(false),
  seedPrompt: z.string().trim().max(2000).optional(),
});

export const updateConversationSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  tone: toneSchema.optional(),
  pinned: z.boolean().optional(),
});

export const sendMessageSchema = z.object({
  content: z.string().trim().min(1).max(8000),
  attachments: z.array(attachmentSchema).max(6).optional(),
  context: z
    .object({
      tradeId: z.string().min(1).max(120).optional(),
      reviewId: z.string().min(1).max(120).optional(),
      mode: modeSchema.optional(),
    })
    .optional(),
});

export const gradeTradeRequestSchema = z.object({
  tradeId: z.string().min(1).max(120),
  rationale: z.string().trim().max(4000).optional(),
  persist: z.boolean().default(true),
});

export const devilsAdvocateRequestSchema = z.object({
  pair: z.string().min(1).max(40),
  direction: z.enum(["LONG", "SHORT"]),
  session: z.string().min(1).max(40).optional(),
  htfBias: z.enum(["BULLISH", "BEARISH", "NEUTRAL"]).optional(),
  setupId: z.string().min(1).max(120).optional(),
  why: z.string().trim().max(1000).optional(),
  accountId: z.string().min(1).max(120).optional(),
});

export const weeklyReviewRequestSchema = z.object({
  period: z.string().trim().min(4).max(20).optional(),
  persist: z.boolean().default(true),
  accountId: z.string().min(1).max(120).optional(),
});

export const saveReviewSchema = z.object({
  period: z.string().trim().min(4).max(20),
  type: z.enum(["WEEKLY", "MONTHLY", "CUSTOM"]).default("WEEKLY"),
  content: z.string().trim().min(20).max(60000),
  focusAreas: z.array(z.string().min(1).max(60)).max(12).default([]),
  metrics: z.record(z.string(), z.union([z.string(), z.number(), z.null()])).default({}),
});

export const patternsQuerySchema = z.object({
  minConfidence: z.coerce.number().min(0).max(1).default(0.4),
  persist: z.boolean().default(true),
});

export const createCoachGoalSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2000).optional(),
  type: z.enum(["BOOLEAN", "COUNT", "DURATION", "VALUE"]),
  target: z.number().min(0).max(100000).optional(),
  unit: z.string().trim().max(40).optional(),
  frequency: z.enum(["DAILY", "WEEKLY", "MONTHLY"]),
  category: z.enum(["PROCESS", "ANTI_BAD_HABIT", "MILESTONE", "CUSTOM"]).default("PROCESS"),
});

export const flagRuleBreakSchema = z.object({
  tradeId: z.string().min(1).max(120),
  rule: z.string().trim().min(1).max(280),
  explanation: z.string().trim().max(2000).optional(),
});

export type Tone = z.infer<typeof toneSchema>;
export type Mode = z.infer<typeof modeSchema>;
export type Attachment = z.infer<typeof attachmentSchema>;
export type Citation = z.infer<typeof citationSchema>;
export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type UpdateConversationInput = z.infer<typeof updateConversationSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type GradeTradeRequest = z.infer<typeof gradeTradeRequestSchema>;
export type DevilsAdvocateRequest = z.infer<typeof devilsAdvocateRequestSchema>;
export type WeeklyReviewRequest = z.infer<typeof weeklyReviewRequestSchema>;
export type SaveReviewInput = z.infer<typeof saveReviewSchema>;
export type PatternsQuery = z.infer<typeof patternsQuerySchema>;
export type CreateCoachGoalInput = z.infer<typeof createCoachGoalSchema>;
export type FlagRuleBreakInput = z.infer<typeof flagRuleBreakSchema>;
