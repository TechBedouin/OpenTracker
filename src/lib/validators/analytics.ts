import { z } from "zod";

import { pairEnum, sessionEnum } from "@/lib/validators/trade";

export const analyticsPairFilter = pairEnum;

export const analyticsSessionFilter = sessionEnum;

export const analyticsRangePresetEnum = z.enum([
  "7D",
  "30D",
  "90D",
  "180D",
  "365D",
  "YTD",
  "ALL",
]);

export const analyticsFiltersSchema = z.object({
  range: analyticsRangePresetEnum.default("30D"),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  pair: z.array(pairEnum).optional(),
  session: z.array(sessionEnum).optional(),
  setupId: z.string().optional(),
  accountId: z.string().optional(),
  tags: z.array(z.string().min(1).max(40)).optional(),
  direction: z.enum(["LONG", "SHORT"]).optional(),
  minR: z.coerce.number().optional(),
  maxR: z.coerce.number().optional(),
  onlyBehavioralFlagged: z.coerce.boolean().optional(),
});

export type AnalyticsFilters = z.infer<typeof analyticsFiltersSchema>;

export const equityCurveQuerySchema = z.object({
  range: analyticsRangePresetEnum.default("30D"),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  pair: z
    .union([z.string(), z.array(z.string())])
    .transform((value) => (Array.isArray(value) ? value : [value]))
    .optional(),
  session: z
    .union([z.string(), z.array(z.string())])
    .transform((value) => (Array.isArray(value) ? value : [value]))
    .optional(),
  accountId: z.string().optional(),
  setupId: z.string().optional(),
  mode: z.enum(["dollars", "r", "percent"]).default("dollars"),
});

export type EquityCurveQuery = z.infer<typeof equityCurveQuerySchema>;

export const kpisQuerySchema = analyticsFiltersSchema;

export const behaviorTaxQuerySchema = z.object({
  windowDays: z.coerce.number().int().min(1).max(365).default(30),
  accountId: z.string().optional(),
});

export type BehaviorTaxQuery = z.infer<typeof behaviorTaxQuerySchema>;

export const whatIfModeEnum = z.enum([
  "REMOVE_WORST_N",
  "SKIP_AFTER_LOSS",
  "REDUCE_RISK_PCT",
  "CUT_WINNERS_AT_R",
  "ONLY_SESSION",
  "ONLY_PAIR",
  "BASELINE",
]);

export type WhatIfMode = z.infer<typeof whatIfModeEnum>;

export const whatIfSchema = z.object({
  mode: whatIfModeEnum,
  accountId: z.string().optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  removeN: z.coerce.number().int().min(1).max(50).default(5),
  riskPct: z.coerce.number().min(0.1).max(10).default(1),
  cutAtR: z.coerce.number().min(0.25).max(10).default(1),
  pair: pairEnum.optional(),
  session: sessionEnum.optional(),
  cooldownMinutes: z.coerce.number().int().min(0).max(240).default(0),
  startingBalance: z.coerce.number().positive().max(10_000_000).optional(),
});

export type WhatIfInput = z.infer<typeof whatIfSchema>;

export const analyticsOverviewQuerySchema = z.object({
  range: analyticsRangePresetEnum.default("30D"),
  accountId: z.string().optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
});

export type AnalyticsOverviewQuery = z.infer<typeof analyticsOverviewQuerySchema>;
