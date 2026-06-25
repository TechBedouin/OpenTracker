import { z } from "zod";

export const setupStatusEnum = z.enum(["ACTIVE", "WATCHLIST", "RETIRED"]);
export const ruleCategoryEnum = z.enum([
  "HTF",
  "LTF",
  "ENTRY",
  "SL",
  "TP",
  "CONTEXT",
]);
export const checklistTypeEnum = z.enum(["YES_NO", "SCALE_1_5", "NOTE"]);
export const performanceWindowEnum = z.enum([
  "LAST_30",
  "LAST_90",
  "LAST_180",
  "ALL",
  "BASELINE",
]);
export const driftStateEnum = z.enum(["HEALTHY", "DRIFTING", "BROKEN"]);
export const exampleOutcomeEnum = z.enum([
  "win",
  "loss",
  "breakeven",
  "skipped",
]);
export const exampleGradeEnum = z.enum(["A_PLUS", "A", "B", "C"]);

export const setupMarketEnum = z.enum([
  "XAUUSD",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "AUDUSD",
  "USDCAD",
  "NZDUSD",
  "EURJPY",
  "GBPJPY",
  "OTHER",
]);

export const setupSessionEnum = z.enum([
  "ASIA",
  "LONDON",
  "NY",
  "OVERLAP",
  "ANY",
]);

export const ruleOperatorEnum = z.enum([
  "equals",
  "not_equals",
  "in",
  "not_in",
  "gt",
  "lt",
  "gte",
  "lte",
  "is_true",
  "is_false",
]);

export const ruleInputSchema = z.object({
  category: ruleCategoryEnum,
  order: z.number().int().min(0).max(99).default(0),
  field: z.string().min(1).max(80),
  operator: ruleOperatorEnum,
  value: z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.array(z.union([z.string(), z.number()])),
    z.null(),
  ]),
  humanText: z.string().min(1).max(280),
  required: z.boolean().default(true),
  weight: z.number().int().min(1).max(5).default(1),
});

export const checklistInputSchema = z.object({
  order: z.number().int().min(0).max(99).default(0),
  text: z.string().min(1).max(280),
  type: checklistTypeEnum,
  weight: z.number().int().min(1).max(5).default(1),
  required: z.boolean().default(true),
  groupLabel: z.string().max(80).nullable().optional(),
});

export const createSetupSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  description: z.string().trim().max(2000).nullable().optional(),
  market: setupMarketEnum,
  session: setupSessionEnum.default("ANY"),
  htfTimeframe: z.string().max(10).nullable().optional(),
  ltfTimeframe: z.string().max(10).nullable().optional(),
  rrTarget: z.number().min(0).max(99).nullable().optional(),
  status: setupStatusEnum.default("ACTIVE"),
  tagIds: z.array(z.string().min(1)).optional(),
  rules: z.array(ruleInputSchema).max(40).default([]),
  checklist: z.array(checklistInputSchema).max(30).default([]),
  templateId: z.string().min(1).optional(),
});

export type CreateSetupInput = z.infer<typeof createSetupSchema>;

export const updateSetupSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  market: setupMarketEnum.optional(),
  session: setupSessionEnum.optional(),
  htfTimeframe: z.string().max(10).nullable().optional(),
  ltfTimeframe: z.string().max(10).nullable().optional(),
  rrTarget: z.number().min(0).max(99).nullable().optional(),
  status: setupStatusEnum.optional(),
  retiredReason: z.string().max(280).nullable().optional(),
  tagIds: z.array(z.string().min(1)).optional(),
  changeNote: z.string().max(280).optional(),
  rules: z.array(ruleInputSchema).max(40).optional(),
  checklist: z.array(checklistInputSchema).max(30).optional(),
});

export type UpdateSetupInput = z.infer<typeof updateSetupSchema>;

export const checklistResponseSchema = z.object({
  tradeId: z.string().min(1),
  setupId: z.string().min(1),
  versionId: z.string().min(1).optional(),
  responses: z.record(
    z.string().min(1),
    z.union([z.boolean(), z.number().int().min(1).max(5), z.string().max(1000)])
  ),
  devilsAdvocate: z
    .object({
      points: z
        .array(
          z.object({
            text: z.string().max(500),
            acknowledged: z.boolean(),
          })
        )
        .max(5),
      acknowledgedAt: z.coerce.date().optional(),
    })
    .optional(),
});

export type ChecklistResponseInput = z.infer<typeof checklistResponseSchema>;

export const retireSetupSchema = z.object({
  setupId: z.string().min(1),
  reason: z.string().trim().min(3, "Reason required").max(280),
});

export const setupFiltersSchema = z.object({
  market: setupMarketEnum.optional(),
  status: setupStatusEnum.optional(),
  session: setupSessionEnum.optional(),
  search: z.string().trim().max(120).optional(),
  sort: z
    .enum([
      "name:asc",
      "name:desc",
      "createdAt:desc",
      "createdAt:asc",
      "expectancy:desc",
      "adherence:desc",
      "trades:desc",
    ])
    .optional(),
});

export type SetupFilters = z.infer<typeof setupFiltersSchema>;

export const exampleChartInputSchema = z.object({
  chartId: z.string().min(1),
  outcome: exampleOutcomeEnum,
  grade: exampleGradeEnum.optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  takenAt: z.coerce.date(),
});

export const setupNoteInputSchema = z.object({
  body: z.string().trim().min(1, "Note body required").max(2000),
});

export const RULE_FIELD_LABELS: Record<string, string> = {
  htf_bias: "HTF bias",
  ltf_trend: "LTF trend",
  fvg_present: "FVG present",
  ifvg_present: "iFVG present",
  ob_present: "Order block present",
  bos_confirmed: "BOS confirmed",
  choch_confirmed: "CHoCH confirmed",
  liquidity_swept: "Liquidity swept",
  in_discount: "In discount",
  in_premium: "In premium",
  session: "Session",
  day_of_week: "Day of week",
  news_window: "News window",
  rsi: "RSI",
  atr_ratio: "ATR ratio",
  spread_max: "Max spread",
  volume: "Volume",
  vwap_position: "VWAP position",
};

export const RULE_CATEGORY_LABELS: Record<
  z.infer<typeof ruleCategoryEnum>,
  string
> = {
  HTF: "Higher timeframe",
  LTF: "Lower timeframe",
  ENTRY: "Entry trigger",
  SL: "Stop loss",
  TP: "Take profit",
  CONTEXT: "Context",
};

export const SETUP_STATUS_LABELS: Record<
  z.infer<typeof setupStatusEnum>,
  string
> = {
  ACTIVE: "Active",
  WATCHLIST: "Watchlist",
  RETIRED: "Retired",
};

export const SESSION_LABELS: Record<
  z.infer<typeof setupSessionEnum>,
  string
> = {
  ASIA: "Asia",
  LONDON: "London",
  NY: "New York",
  OVERLAP: "London/NY Overlap",
  ANY: "Any session",
};

export const MARKET_LABELS: Record<z.infer<typeof setupMarketEnum>, string> = {
  XAUUSD: "XAUUSD",
  EURUSD: "EURUSD",
  GBPUSD: "GBPUSD",
  USDJPY: "USDJPY",
  AUDUSD: "AUDUSD",
  USDCAD: "USDCAD",
  NZDUSD: "NZDUSD",
  EURJPY: "EURJPY",
  GBPJPY: "GBPJPY",
  OTHER: "Other",
};

export const EXAMPLE_OUTCOME_LABELS: Record<
  z.infer<typeof exampleOutcomeEnum>,
  string
> = {
  win: "Win",
  loss: "Loss",
  breakeven: "Breakeven",
  skipped: "Skipped",
};

export const DRIFT_STATE_LABELS: Record<
  z.infer<typeof driftStateEnum>,
  string
> = {
  HEALTHY: "Healthy",
  DRIFTING: "Drifting",
  BROKEN: "Broken",
};

export const PERFORMANCE_WINDOW_LABELS: Record<
  z.infer<typeof performanceWindowEnum>,
  string
> = {
  LAST_30: "Last 30",
  LAST_90: "Last 90",
  LAST_180: "Last 180",
  ALL: "All time",
  BASELINE: "Baseline",
};
