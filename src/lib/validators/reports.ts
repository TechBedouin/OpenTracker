import { z } from "zod";

export const reportTypeEnum = z.enum([
  "DAILY",
  "WEEKLY",
  "MONTHLY",
  "YEARLY",
  "CUSTOM",
]);

export const reportStatusEnum = z.enum([
  "PENDING",
  "GENERATING",
  "READY",
  "FAILED",
]);

export const cadenceEnum = z.enum(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]);

export const cardFormatEnum = z.enum(["IG_SQUARE", "TWITTER", "STORY"]);

export const deliveryStatusEnum = z.enum([
  "QUEUED",
  "SENT",
  "BOUNCED",
  "FAILED",
]);

export const sectionTypeEnum = z.enum([
  "EQUITY",
  "KPIS",
  "TRADES",
  "JOURNAL",
  "AI_COMMENTARY",
  "CALENDAR",
]);

export const sectionSchema = z.object({
  type: sectionTypeEnum,
  enabled: z.boolean().default(true),
  title: z.string().max(120).optional(),
  options: z.record(z.unknown()).default({}),
});

export const brandingSchema = z.object({
  accent: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default("#3B82F6"),
  showLogo: z.boolean().default(true),
  showWatermark: z.boolean().default(true),
  authorName: z.string().max(120).optional(),
  title: z.string().max(200).optional(),
});

export const reportFiltersSchema = z.object({
  accountId: z.string().optional(),
  pair: z.array(z.string()).optional(),
  setupId: z.string().optional(),
  tags: z.array(z.string()).optional(),
  direction: z.enum(["LONG", "SHORT"]).optional(),
  session: z
    .enum(["ASIA", "LONDON", "NY", "OVERLAP", "OTHER"])
    .optional(),
});

export const reportConfigSchema = z.object({
  type: reportTypeEnum,
  dateRangeStart: z.coerce.date(),
  dateRangeEnd: z.coerce.date(),
  sections: z.array(sectionSchema).min(1, "Add at least one section"),
  branding: brandingSchema.default({}),
  filters: reportFiltersSchema.default({}),
  templateId: z.string().optional(),
});

export type ReportConfig = z.infer<typeof reportConfigSchema>;
export type ReportSection = z.infer<typeof sectionSchema>;
export type ReportBranding = z.infer<typeof brandingSchema>;
export type ReportFilters = z.infer<typeof reportFiltersSchema>;

export const createReportSchema = z.object({
  type: reportTypeEnum,
  dateRangeStart: z.coerce.date(),
  dateRangeEnd: z.coerce.date(),
  sections: z.array(sectionSchema).min(1),
  branding: brandingSchema.optional(),
  filters: reportFiltersSchema.optional(),
  templateId: z.string().optional(),
});

export type CreateReportInput = z.infer<typeof createReportSchema>;

export const reportTemplateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  type: reportTypeEnum,
  sections: z.array(sectionSchema).min(1),
  branding: brandingSchema.optional(),
  filters: reportFiltersSchema.optional(),
  isDefault: z.boolean().optional(),
});

export type ReportTemplateInput = z.infer<typeof reportTemplateSchema>;

export const scheduleSchema = z
  .object({
    templateId: z.string().min(1, "Pick a template"),
    cadence: cadenceEnum,
    dayOfWeek: z.coerce.number().int().min(0).max(6).optional(),
    dayOfMonth: z.coerce.number().int().min(1).max(31).optional(),
    hour: z.coerce.number().int().min(0).max(23),
    timezone: z.string().min(1).default("UTC"),
    emailEnabled: z.boolean().default(true),
    active: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.cadence === "WEEKLY" && data.dayOfWeek === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dayOfWeek"],
        message: "Pick a day of the week for weekly reports",
      });
    }
    if (data.cadence === "MONTHLY" && data.dayOfMonth === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dayOfMonth"],
        message: "Pick a day of the month for monthly reports",
      });
    }
  });

export type ScheduleInput = z.infer<typeof scheduleSchema>;

export const csvExportQuerySchema = z.object({
  accountId: z.string().optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  pair: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  fifo: z.coerce.boolean().default(true),
});

export type CsvExportQuery = z.infer<typeof csvExportQuerySchema>;

export const pdfExportSchema = z.object({
  reportId: z.string().optional(),
  type: reportTypeEnum.optional(),
  dateRangeStart: z.coerce.date().optional(),
  dateRangeEnd: z.coerce.date().optional(),
  sections: z.array(sectionSchema).optional(),
  branding: brandingSchema.optional(),
  filters: reportFiltersSchema.optional(),
});

export type PdfExportInput = z.infer<typeof pdfExportSchema>;

export const shareReportSchema = z.object({
  statKey: z.string().min(1).max(80),
  statValue: z.string().min(1).max(200),
  format: cardFormatEnum.default("IG_SQUARE"),
});

export type ShareReportInput = z.infer<typeof shareReportSchema>;

export const wrappedQuerySchema = z.object({
  year: z.coerce
    .number()
    .int()
    .min(2015)
    .max(new Date().getFullYear() + 1),
});

export type WrappedQuery = z.infer<typeof wrappedQuerySchema>;

export const wrappedShareSchema = z.object({
  year: z.coerce.number().int().min(2015).max(2099),
  isPublic: z.boolean().default(true),
  handle: z
    .string()
    .trim()
    .min(3, "Handle must be 3-24 characters")
    .max(24)
    .regex(
      /^[a-z0-9_]+$/i,
      "Handle can only contain letters, numbers, and underscores"
    )
    .optional(),
  displayName: z.string().trim().min(1).max(60).optional(),
  bio: z.string().trim().max(280).optional(),
  showDollarAmounts: z.boolean().default(false),
});

export type WrappedShareInput = z.infer<typeof wrappedShareSchema>;

export const REPORT_TYPE_LABELS: Record<z.infer<typeof reportTypeEnum>, string> = {
  DAILY: "Daily",
  WEEKLY: "Weekly",
  MONTHLY: "Monthly",
  YEARLY: "Yearly",
  CUSTOM: "Custom",
};

export const CADENCE_LABELS: Record<z.infer<typeof cadenceEnum>, string> = {
  DAILY: "Daily",
  WEEKLY: "Weekly",
  MONTHLY: "Monthly",
  YEARLY: "Yearly",
};

export const REPORT_STATUS_LABELS: Record<
  z.infer<typeof reportStatusEnum>,
  string
> = {
  PENDING: "Pending",
  GENERATING: "Generating",
  READY: "Ready",
  FAILED: "Failed",
};

export const CARD_FORMAT_LABELS: Record<
  z.infer<typeof cardFormatEnum>,
  string
> = {
  IG_SQUARE: "Instagram Square",
  TWITTER: "Twitter / X",
  STORY: "Story",
};

export const SECTION_LABELS: Record<z.infer<typeof sectionTypeEnum>, string> = {
  EQUITY: "Equity Curve",
  KPIS: "Performance KPIs",
  TRADES: "Trade Table",
  JOURNAL: "Journal Excerpts",
  AI_COMMENTARY: "AI Commentary",
  CALENDAR: "Calendar Heatmap",
};

export const SECTION_DESCRIPTIONS: Record<
  z.infer<typeof sectionTypeEnum>,
  string
> = {
  EQUITY: "Animated equity curve with drawdown shading and high-water mark.",
  KPIS: "Win rate, expectancy, profit factor, streaks, and R-distribution.",
  TRADES: "Sortable table of every trade in the range with P&L and grade.",
  JOURNAL: "Your most-referenced journal entries from the period.",
  AI_COMMENTARY: "AI-written insight pulling the top three patterns.",
  CALENDAR: "365-day P&L heatmap with streak and no-trade days.",
};

export const CARD_FORMAT_DIMENSIONS: Record<
  z.infer<typeof cardFormatEnum>,
  { width: number; height: number }
> = {
  IG_SQUARE: { width: 1080, height: 1080 },
  TWITTER: { width: 1600, height: 900 },
  STORY: { width: 1080, height: 1920 },
};

export const DAY_OF_WEEK_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
