import { z } from "zod";

import { pairSchema } from "@/lib/risk/currencies";

export const positionSizeInputSchema = z.object({
  accountBalance: z
    .union([z.string(), z.number()])
    .transform((value) => Number(value))
    .refine((value) => Number.isFinite(value) && value > 0, {
      message: "Account balance must be a positive number.",
    }),
  riskPct: z
    .number()
    .min(0.01, "Risk percent must be at least 0.01%.")
    .max(100, "Risk percent cannot exceed 100%."),
  entry: z
    .union([z.string(), z.number()])
    .transform((value) => Number(value))
    .refine((value) => Number.isFinite(value) && value > 0, {
      message: "Entry must be a positive price.",
    }),
  stopLoss: z
    .union([z.string(), z.number()])
    .transform((value) => Number(value))
    .refine((value) => Number.isFinite(value) && value > 0, {
      message: "Stop loss must be a positive price.",
    }),
  takeProfit: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((value) => (value === null || value === undefined ? null : Number(value)))
    .refine((value) => value === null || (Number.isFinite(value) && value > 0), {
      message: "Take profit must be a positive price.",
    })
    .nullable()
    .optional(),
  pair: pairSchema,
  spreadBufferPips: z.number().min(0).max(20).optional(),
  lotStep: z.number().positive().max(1).optional(),
});

export type PositionSizeInputValues = z.infer<typeof positionSizeInputSchema>;

export const validatePreTradeSchema = z.object({
  accountId: z.string().min(1),
  proposed: z.object({
    pair: pairSchema,
    entry: z
      .union([z.string(), z.number()])
      .transform((value) => Number(value))
      .refine((value) => Number.isFinite(value) && value > 0, {
        message: "Entry must be a positive price.",
      }),
    stopLoss: z
      .union([z.string(), z.number()])
      .transform((value) => Number(value))
      .refine((value) => Number.isFinite(value) && value > 0, {
        message: "Stop loss must be a positive price.",
      }),
    takeProfit: z
      .union([z.string(), z.number(), z.null(), z.undefined()])
      .transform((value) => (value === null || value === undefined ? null : Number(value)))
      .nullable()
      .optional(),
    riskPct: z.number().min(0.01).max(100),
    direction: z.enum(["LONG", "SHORT"]).optional(),
  }),
  todayPnl: z.number().optional(),
  tiltFactor: z.number().min(0.1).max(1).optional(),
});

export type ValidatePreTradeValues = z.infer<typeof validatePreTradeSchema>;

export const simulateSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("MONTE_CARLO_ROR"),
    winRate: z.number().min(0).max(100),
    avgRR: z.number().min(0).max(20),
    riskPct: z.number().min(0.01).max(50),
    trades: z.number().int().min(1).max(5000),
    paths: z.number().int().min(100).max(20000).optional(),
    startingBalance: z.number().positive().max(10_000_000),
    ruinThresholdPct: z.number().min(1).max(99).optional(),
  }),
  z.object({
    kind: z.literal("COMPOUND_PROJECTION"),
    winRate: z.number().min(0).max(100),
    avgRR: z.number().min(0).max(20),
    riskPct: z.number().min(0.01).max(50),
    tradesPerMonth: z.number().int().min(1).max(500),
    months: z.number().int().min(1).max(120),
    startingBalance: z.number().positive().max(10_000_000),
    compound: z.boolean().default(true),
  }),
]);

export type SimulateInput = z.infer<typeof simulateSchema>;

export const kellyInputSchema = z.object({
  winRate: z.number().min(0).max(100),
  avgWinR: z.number().min(0).max(100),
  avgLossR: z.number().min(0.01).max(100),
});

export type KellyInputValues = z.infer<typeof kellyInputSchema>;

export const riskEventQuerySchema = z.object({
  accountId: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  type: z
    .enum([
      "PRE_TRADE_VALIDATION",
      "DAILY_RESET",
      "WEEKLY_RESET",
      "LOCKOUT_TRIGGERED",
      "LOCKOUT_LIFTED",
      "KELLY_RECALC",
      "RULE_DEVIATION",
    ])
    .optional(),
});

export type RiskEventQuery = z.infer<typeof riskEventQuerySchema>;
