import { z } from "zod";

export const detectionTypeEnum = z.enum([
  "BOS",
  "CHOCH",
  "FVG",
  "ORDER_BLOCK",
  "LIQUIDITY_SWEEP",
  "INDUCEMENT",
  "PREMIUM_ZONE",
  "DISCOUNT_ZONE",
  "SESSION_HIGH",
  "SESSION_LOW",
  "SWING_HIGH",
  "SWING_LOW",
]);

export const tagCategoryEnum = z.enum([
  "HTF_TIMEFRAME",
  "LTF_TIMEFRAME",
  "SESSION",
  "PATTERN",
  "PAIR",
  "SETUP_TYPE",
  "OUTCOME",
  "CUSTOM",
]);

export const screenshotRoleEnum = z.enum([
  "HTF_CONTEXT",
  "ENTRY",
  "MID_TRADE",
  "EXIT",
  "REVIEW",
  "ANNOTATED",
  "CONTEXT",
  "LTF",
  "HTF",
]);

export const chartViewEnum = z.enum(["grid", "masonry", "list", "timeline"]);

export const sortByEnum = z.enum([
  "capturedAt:desc",
  "capturedAt:asc",
  "uploadedAt:desc",
  "uploadedAt:asc",
  "confidence:desc",
  "confidence:asc",
]);

export const detectedPairEnum = z.enum([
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

export const detectedTimeframeEnum = z.enum([
  "1m",
  "3m",
  "5m",
  "15m",
  "30m",
  "1h",
  "2h",
  "4h",
  "1d",
  "1w",
  "MN",
]);

export const detectedSessionEnum = z.enum([
  "ASIA",
  "LONDON",
  "NY",
  "OVERLAP",
  "OTHER",
]);

const base64Regex = /^data:(image\/(?:png|jpe?g|webp));base64,([A-Za-z0-9+/=]+)$/;

export const bboxSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  w: z.number().min(0).max(1),
  h: z.number().min(0).max(1),
});

export const patternDetectionInputSchema = z.object({
  type: detectionTypeEnum,
  bbox: bboxSchema,
  priceLevel: z.string().optional().nullable(),
  timeframe: z.string().max(20).optional().nullable(),
  confidence: z.number().min(0).max(1),
});

export const patternDetectionUpdateSchema = z.object({
  accepted: z.boolean().optional(),
  rejected: z.boolean().optional(),
  priceLevel: z.string().optional().nullable(),
  timeframe: z.string().max(20).optional().nullable(),
});

export const chartUploadSchema = z.object({
  base64: z.string().regex(base64Regex, "Must be a base64 data URL"),
  filename: z.string().min(1).max(255),
  mimeType: z.string().regex(/^image\/(png|jpe?g|webp)$/i),
  fileSize: z.coerce.number().int().min(1).max(25 * 1024 * 1024),
  width: z.coerce.number().int().min(1).max(20000),
  height: z.coerce.number().int().min(1).max(20000),
  capturedAt: z.coerce.date().optional(),
  timezone: z.string().max(64).optional(),
  ocrText: z.string().max(8000).optional(),
  detectedPair: detectedPairEnum.optional().nullable(),
  detectedTimeframe: detectedTimeframeEnum.optional().nullable(),
  detectedSession: detectedSessionEnum.optional().nullable(),
  notes: z.string().max(4000).optional(),
  isAplus: z.boolean().optional(),
  tagIds: z.array(z.string().min(1)).max(50).optional(),
});

export type ChartUploadInput = z.infer<typeof chartUploadSchema>;

export const chartFiltersSchema = z.object({
  pair: z.array(detectedPairEnum).optional(),
  timeframe: z.array(detectedTimeframeEnum).optional(),
  session: z.array(detectedSessionEnum).optional(),
  tagIds: z.array(z.string().min(1)).optional(),
  pattern: z.array(detectionTypeEnum).optional(),
  isAplus: z.coerce.boolean().optional(),
  isArchived: z.coerce.boolean().optional(),
  isTrashed: z.coerce.boolean().optional(),
  aiAnalyzed: z.coerce.boolean().optional(),
  hasTrades: z.coerce.boolean().optional(),
  search: z.string().trim().max(200).optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  sort: sortByEnum.optional(),
  view: chartViewEnum.optional(),
  collectionId: z.string().min(1).optional(),
  take: z.coerce.number().int().min(1).max(500).optional(),
  skip: z.coerce.number().int().min(0).optional(),
});

export type ChartFilters = z.infer<typeof chartFiltersSchema>;

export const chartUpdateSchema = z
  .object({
    notes: z.string().max(4000).optional(),
    isAplus: z.boolean().optional(),
    isArchived: z.boolean().optional(),
    isTrashed: z.boolean().optional(),
    capturedAt: z.coerce.date().optional().nullable(),
    detectedPair: detectedPairEnum.optional().nullable(),
    detectedTimeframe: detectedTimeframeEnum.optional().nullable(),
    detectedSession: detectedSessionEnum.optional().nullable(),
    tagIds: z.array(z.string().min(1)).max(50).optional(),
  })
  .strict();

export type ChartUpdateInput = z.infer<typeof chartUpdateSchema>;

export const annotationSaveSchema = z.object({
  annotations: z.unknown(),
  annotationsVersion: z.number().int().min(1).max(99).optional(),
});

export const annotationLoadSchema = z.object({
  annotations: z.unknown().nullable(),
  annotationsVersion: z.number().int().nullable(),
});

export const tradeLinkSchema = z.object({
  tradeId: z.string().min(1),
  role: screenshotRoleEnum.default("CONTEXT"),
  order: z.coerce.number().int().min(0).max(10).optional(),
});

export const tagCreateSchema = z.object({
  name: z.string().min(1).max(60),
  slug: z
    .string()
    .min(1)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase letters, numbers, hyphens"),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional()
    .nullable(),
  category: tagCategoryEnum,
  parentId: z.string().min(1).optional().nullable(),
});

export type TagCreateInput = z.infer<typeof tagCreateSchema>;

export const collectionCreateSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(500).optional().nullable(),
  isSmart: z.boolean().default(false),
  queryJson: z.record(z.string(), z.unknown()).optional().nullable(),
  screenshotIds: z.array(z.string().min(1)).max(500).optional(),
});

export type CollectionCreateInput = z.infer<typeof collectionCreateSchema>;

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1).max(200),
  pair: z.array(detectedPairEnum).optional(),
  pattern: z.array(detectionTypeEnum).optional(),
  tagIds: z.array(z.string().min(1)).optional(),
  minConfidence: z.coerce.number().min(0).max(1).optional(),
  take: z.coerce.number().int().min(1).max(100).optional(),
});

export type SearchQuery = z.infer<typeof searchQuerySchema>;

export const quizRequestSchema = z.object({
  type: z.enum(["BOS_VS_CHOCH", "FVG_DETECT", "OB_DETECT", "BIAS"]),
  pattern: detectionTypeEnum.optional(),
  sessionId: z.string().min(1).optional(),
});

export const quizAttemptSchema = z.object({
  sessionId: z.string().min(1),
  screenshotId: z.string().min(1),
  questionType: z.string().min(1).max(60),
  userAnswer: z.string().min(1).max(60),
  correctAnswer: z.string().min(1).max(60),
  isCorrect: z.boolean(),
  responseMs: z.coerce.number().int().min(0).max(600000),
});

export const DETECTION_LABELS: Record<z.infer<typeof detectionTypeEnum>, string> =
  {
    BOS: "Break of Structure",
    CHOCH: "Change of Character",
    FVG: "Fair Value Gap",
    ORDER_BLOCK: "Order Block",
    LIQUIDITY_SWEEP: "Liquidity Sweep",
    INDUCEMENT: "Inducement",
    PREMIUM_ZONE: "Premium Zone",
    DISCOUNT_ZONE: "Discount Zone",
    SESSION_HIGH: "Session High",
    SESSION_LOW: "Session Low",
    SWING_HIGH: "Swing High",
    SWING_LOW: "Swing Low",
  };

export const DETECTION_SHORT: Record<z.infer<typeof detectionTypeEnum>, string> = {
  BOS: "BOS",
  CHOCH: "CHoCH",
  FVG: "FVG",
  ORDER_BLOCK: "OB",
  LIQUIDITY_SWEEP: "Sweep",
  INDUCEMENT: "Inducement",
  PREMIUM_ZONE: "Premium",
  DISCOUNT_ZONE: "Discount",
  SESSION_HIGH: "Session H",
  SESSION_LOW: "Session L",
  SWING_HIGH: "Swing H",
  SWING_LOW: "Swing L",
};

export const DETECTION_COLORS: Record<z.infer<typeof detectionTypeEnum>, string> = {
  BOS: "#22c55e",
  CHOCH: "#f97316",
  FVG: "#3b82f6",
  ORDER_BLOCK: "#a855f7",
  LIQUIDITY_SWEEP: "#eab308",
  INDUCEMENT: "#ec4899",
  PREMIUM_ZONE: "#dc2626",
  DISCOUNT_ZONE: "#16a34a",
  SESSION_HIGH: "#06b6d4",
  SESSION_LOW: "#0891b2",
  SWING_HIGH: "#84cc16",
  SWING_LOW: "#65a30d",
};

export const TAG_CATEGORY_LABELS: Record<
  z.infer<typeof tagCategoryEnum>,
  string
> = {
  HTF_TIMEFRAME: "HTF",
  LTF_TIMEFRAME: "LTF",
  SESSION: "Session",
  PATTERN: "Pattern",
  PAIR: "Pair",
  SETUP_TYPE: "Setup",
  OUTCOME: "Outcome",
  CUSTOM: "Custom",
};

export const PAIR_LABELS: Record<z.infer<typeof detectedPairEnum>, string> = {
  XAUUSD: "XAU/USD",
  EURUSD: "EUR/USD",
  GBPUSD: "GBP/USD",
  USDJPY: "USD/JPY",
  AUDUSD: "AUD/USD",
  USDCAD: "USD/CAD",
  NZDUSD: "NZ/USD",
  EURJPY: "EUR/JPY",
  GBPJPY: "GBP/JPY",
  OTHER: "Other",
};

export const SESSION_LABELS: Record<z.infer<typeof detectedSessionEnum>, string> = {
  ASIA: "Asia",
  LONDON: "London",
  NY: "New York",
  OVERLAP: "London-NY",
  OTHER: "Other",
};

export const ROLE_LABELS: Record<z.infer<typeof screenshotRoleEnum>, string> = {
  HTF_CONTEXT: "HTF Context",
  ENTRY: "Entry",
  MID_TRADE: "Mid Trade",
  EXIT: "Exit",
  REVIEW: "Review",
  ANNOTATED: "Annotated",
  CONTEXT: "Context",
  LTF: "LTF",
  HTF: "HTF",
};
