import { z } from "zod";

export const pairEnum = z.enum([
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

export const directionEnum = z.enum(["LONG", "SHORT"]);
export const sessionEnum = z.enum(["ASIA", "LONDON", "NY", "OVERLAP", "OTHER"]);
export const biasEnum = z.enum(["BULLISH", "BEARISH", "NEUTRAL"]);
export const tradeStatusEnum = z.enum(["OPEN", "CLOSED", "CANCELLED"]);
export const emotionEnum = z.enum([
  "CALM",
  "FOCUSED",
  "CONFIDENT",
  "FOMO",
  "ANXIOUS",
  "REVENGE",
  "BORED",
  "EUPHORIC",
  "DISAPPOINTED",
  "NEUTRAL",
]);
export const exitReasonEnum = z.enum([
  "TP_HIT",
  "SL_HIT",
  "MANUAL",
  "TIME_BASED",
  "TRAILED",
  "BE",
]);
export const letterGradeEnum = z.enum(["A_PLUS", "A", "B", "C", "D", "F"]);

const decimalString = z
  .union([z.string(), z.number()])
  .transform((v) => (typeof v === "number" ? v.toString() : v.trim()))
  .refine((v) => v.length > 0 && !Number.isNaN(Number(v)), {
    message: "Must be a number",
  });

const positiveDecimal = decimalString.refine(
  (v) => Number(v) > 0,
  "Must be greater than zero"
);

const nonNegativeDecimal = decimalString.refine(
  (v) => Number(v) >= 0,
  "Must be zero or greater"
);

const intRange = (min: number, max: number) =>
  z.coerce.number().int().min(min).max(max);

export const tradeFiltersSchema = z.object({
  pair: z.array(pairEnum).optional(),
  direction: directionEnum.optional(),
  status: tradeStatusEnum.optional(),
  accountId: z.string().optional(),
  setupId: z.string().optional(),
  tags: z.array(z.string().min(1).max(40)).optional(),
  pnlSign: z.enum(["positive", "negative", "all"]).optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  search: z.string().trim().max(200).optional(),
  minConfidence: z.coerce.number().int().min(1).max(10).optional(),
  maxConfidence: z.coerce.number().int().min(1).max(10).optional(),
  sort: z
    .enum(["entryTime:desc", "entryTime:asc", "pnl:desc", "pnl:asc", "rr:desc"])
    .optional(),
  take: z.coerce.number().int().min(1).max(200).optional(),
  skip: z.coerce.number().int().min(0).optional(),
});

export type TradeFilters = z.infer<typeof tradeFiltersSchema>;

export const preFlightItemSchema = z.object({
  item: z.string().min(1),
  checked: z.boolean(),
  reason: z.string().max(280).optional(),
});

export const preFlightSkipsSchema = z.array(preFlightItemSchema).optional();

export const createTradeSchema = z
  .object({
    accountId: z.string().min(1, "Select an account"),
    setupId: z.string().min(1).nullable().optional(),
    pair: pairEnum,
    direction: directionEnum,
    session: sessionEnum.default("OTHER"),
    status: tradeStatusEnum.default("OPEN"),

    entry: positiveDecimal,
    stopLoss: positiveDecimal,
    takeProfit: positiveDecimal.optional().nullable(),
    exit: decimalString.optional().nullable(),

    lotSize: positiveDecimal,
    riskPct: nonNegativeDecimal,
    riskAmount: decimalString.optional(),
    rrPlanned: decimalString.optional(),
    rrActual: decimalString.optional().nullable(),
    pips: decimalString.optional().nullable(),
    pnl: decimalString.optional().nullable(),
    pnlR: decimalString.optional().nullable(),

    htfBias: biasEnum,
    ltfSetup: z.array(z.string().min(1).max(40)).default([]),
    whyITookThis: z
      .string()
      .trim()
      .min(50, "Explain your 'why' in 50 characters or more")
      .max(2000, "Keep it under 2000 characters"),
    confidenceEntry: intRange(1, 10),
    emotionEntry: emotionEnum,
    emotionMid: emotionEnum.optional().nullable(),
    emotionClose: emotionEnum.optional().nullable(),
    regretScore: intRange(0, 10).optional().nullable(),
    wouldTakeAgain: z.boolean().optional().nullable(),
    lessonsLearned: z.string().trim().max(4000).optional().nullable(),
    tags: z.array(z.string().min(1).max(40)).default([]),
    preFlightPassed: z.boolean().default(false),
    preFlightSkips: preFlightSkipsSchema,

    grade: letterGradeEnum.optional().nullable(),

    entryTime: z.coerce.date(),
    exitTime: z.coerce.date().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.status === "CLOSED" && !data.exit) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["exit"],
        message: "Closed trades need an exit price",
      });
    }
    if (data.status === "CLOSED" && (data.regretScore === null || data.regretScore === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["regretScore"],
        message: "Closed trades need a regret score",
      });
    }
    if (data.status === "CLOSED" && data.wouldTakeAgain === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["wouldTakeAgain"],
        message: "Closed trades need a would-take-again answer",
      });
    }
    if (Number(data.riskPct) > 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["riskPct"],
        message: "Risk over 5% is not allowed",
      });
    }
    const entry = Number(data.entry);
    const sl = Number(data.stopLoss);
    if (data.direction === "LONG" && sl >= entry) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["stopLoss"],
        message: "Long trades need a stop below entry",
      });
    }
    if (data.direction === "SHORT" && sl <= entry) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["stopLoss"],
        message: "Short trades need a stop above entry",
      });
    }
  });

export type CreateTradeInput = z.infer<typeof createTradeSchema>;

export const updateTradeSchema = z
  .object({
    accountId: z.string().min(1).optional(),
    setupId: z.string().min(1).nullable().optional(),
    pair: pairEnum.optional(),
    direction: directionEnum.optional(),
    session: sessionEnum.optional(),
    status: tradeStatusEnum.optional(),

    entry: positiveDecimal.optional(),
    stopLoss: positiveDecimal.optional(),
    takeProfit: positiveDecimal.optional().nullable(),
    exit: decimalString.optional().nullable(),

    lotSize: positiveDecimal.optional(),
    riskPct: nonNegativeDecimal.optional(),
    riskAmount: decimalString.optional().nullable(),
    rrPlanned: decimalString.optional().nullable(),
    rrActual: decimalString.optional().nullable(),
    pips: decimalString.optional().nullable(),
    pnl: decimalString.optional().nullable(),
    pnlR: decimalString.optional().nullable(),

    htfBias: biasEnum.optional(),
    ltfSetup: z.array(z.string().min(1).max(40)).optional(),
    whyITookThis: z
      .string()
      .trim()
      .min(50, "Explain your 'why' in 50 characters or more")
      .max(2000)
      .optional(),
    confidenceEntry: intRange(1, 10).optional(),
    emotionEntry: emotionEnum.optional(),
    emotionMid: emotionEnum.optional().nullable(),
    emotionClose: emotionEnum.optional().nullable(),
    regretScore: intRange(0, 10).optional().nullable(),
    wouldTakeAgain: z.boolean().optional().nullable(),
    lessonsLearned: z.string().trim().max(4000).optional().nullable(),
    tags: z.array(z.string().min(1).max(40)).optional(),

    preFlightPassed: z.boolean().optional(),
    preFlightSkips: preFlightSkipsSchema,

    grade: letterGradeEnum.optional().nullable(),

    entryTime: z.coerce.date().optional(),
    exitTime: z.coerce.date().optional().nullable(),
  })
  .strict();

export type UpdateTradeInput = z.infer<typeof updateTradeSchema>;

export const closeTradeSchema = z
  .object({
    exit: positiveDecimal,
    exitTime: z.coerce.date().optional(),
    exitReason: exitReasonEnum.default("MANUAL"),
    regretScore: intRange(0, 10),
    wouldTakeAgain: z.boolean(),
    emotionClose: emotionEnum,
    lessonsLearned: z.string().trim().max(4000).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.regretScore === 0 && data.wouldTakeAgain) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["regretScore"],
        message: "Zero regret implies you would not take it again",
      });
    }
  });

export type CloseTradeInput = z.infer<typeof closeTradeSchema>;

export const tradeScreenshotSchema = z.object({
  url: z.string().url(),
  width: z.coerce.number().int().min(1).max(20000),
  height: z.coerce.number().int().min(1).max(20000),
  fileSize: z.coerce.number().int().min(1).max(10 * 1024 * 1024),
  mimeType: z
    .string()
    .regex(/^image\/(png|jpe?g|webp)$/i, "Use PNG, JPEG, or WebP"),
  role: z
    .enum([
      "HTF_CONTEXT",
      "ENTRY",
      "MID_TRADE",
      "EXIT",
      "REVIEW",
      "ANNOTATED",
      "CONTEXT",
      "LTF",
      "HTF",
    ])
    .default("CONTEXT"),
  originalKey: z.string().min(1).max(512).optional(),
});

export type TradeScreenshotInput = z.infer<typeof tradeScreenshotSchema>;

export const screenshotListQuerySchema = z.object({
  tradeId: z.string().min(1),
});

export const tradeStatsQuerySchema = z.object({
  accountId: z.string().optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
});

export const PAIR_LABELS: Record<z.infer<typeof pairEnum>, string> = {
  XAUUSD: "XAU/USD",
  EURUSD: "EUR/USD",
  GBPUSD: "GBP/USD",
  USDJPY: "USD/JPY",
  AUDUSD: "AUD/USD",
  USDCAD: "USD/CAD",
  NZDUSD: "NZD/USD",
  EURJPY: "EUR/JPY",
  GBPJPY: "GBP/JPY",
  OTHER: "Other",
};

export const DIRECTION_LABELS: Record<z.infer<typeof directionEnum>, string> = {
  LONG: "Long",
  SHORT: "Short",
};

export const SESSION_LABELS: Record<z.infer<typeof sessionEnum>, string> = {
  ASIA: "Asia",
  LONDON: "London",
  NY: "New York",
  OVERLAP: "London-NY Overlap",
  OTHER: "Other",
};

export const BIAS_LABELS: Record<z.infer<typeof biasEnum>, string> = {
  BULLISH: "Bullish",
  BEARISH: "Bearish",
  NEUTRAL: "Neutral",
};

export const EMOTION_LABELS: Record<z.infer<typeof emotionEnum>, string> = {
  CALM: "Calm",
  FOCUSED: "Focused",
  CONFIDENT: "Confident",
  FOMO: "FOMO",
  ANXIOUS: "Anxious",
  REVENGE: "Revenge",
  BORED: "Bored",
  EUPHORIC: "Euphoric",
  DISAPPOINTED: "Disappointed",
  NEUTRAL: "Neutral",
};

export const EXIT_REASON_LABELS: Record<z.infer<typeof exitReasonEnum>, string> =
  {
    TP_HIT: "Take profit hit",
    SL_HIT: "Stop loss hit",
    MANUAL: "Manual close",
    TIME_BASED: "Time-based close",
    TRAILED: "Trailed stop",
    BE: "Break-even",
  };

export const TRADE_STATUS_LABELS: Record<
  z.infer<typeof tradeStatusEnum>,
  string
> = {
  OPEN: "Open",
  CLOSED: "Closed",
  CANCELLED: "Cancelled",
};

export const LETTER_GRADE_LABELS: Record<
  z.infer<typeof letterGradeEnum>,
  string
> = {
  A_PLUS: "A+",
  A: "A",
  B: "B",
  C: "C",
  D: "D",
  F: "F",
};

export const MIN_WHY_LENGTH = 50;
export const MAX_WHY_LENGTH = 2000;
export const MIN_LESSONS_LENGTH = 100;
