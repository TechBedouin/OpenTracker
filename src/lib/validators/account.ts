import { z } from "zod";

import { AccountType, AccountStatus } from "@prisma/client";

export const accountTypeSchema = z.enum([
  AccountType.REAL,
  AccountType.DEMO,
  AccountType.PROP_CHALLENGE,
  AccountType.PROP_FUNDED,
  AccountType.PAPER,
]);

export const accountStatusSchema = z.enum([
  AccountStatus.ACTIVE,
  AccountStatus.PAUSED,
  AccountStatus.ARCHIVED,
]);

export const currencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .length(3, "Currency must be a 3-letter ISO code");

export const tagSchema = z
  .string()
  .trim()
  .min(1, "Tag cannot be empty")
  .max(32, "Tag is too long")
  .regex(/^[a-zA-Z0-9_\- ]+$/, "Tag can contain letters, numbers, spaces, _ and -");

export const tagsSchema = z
  .array(tagSchema)
  .max(20, "Maximum 20 tags per account")
  .default([]);

const decimalStringSchema = z
  .union([z.string(), z.number()])
  .transform((val) => {
    if (typeof val === "number") return val.toString();
    return val.trim();
  })
  .pipe(
    z
      .string()
      .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid amount with up to 2 decimals")
  );

const baseAccountSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(80, "Name must be at most 80 characters"),
  type: accountTypeSchema,
  status: accountStatusSchema.default("ACTIVE"),
  brokerId: z
    .string()
    .trim()
    .min(1, "Broker is required")
    .optional()
    .nullable(),
  startingBalance: decimalStringSchema,
  currentBalance: decimalStringSchema.optional().nullable(),
  currentEquity: decimalStringSchema.optional().nullable(),
  currency: currencySchema.default("USD"),
  leverage: z
    .number()
    .int("Leverage must be a whole number")
    .positive("Leverage must be positive")
    .max(2000, "Leverage is unrealistically high")
    .optional()
    .nullable(),
  tags: tagsSchema,
  challengeStart: z
    .union([z.string().datetime(), z.date(), z.null()])
    .transform((v) => {
      if (v === null || v === undefined) return null;
      if (v instanceof Date) return v.toISOString();
      return new Date(v).toISOString();
    })
    .optional()
    .nullable(),
  challengeEnd: z
    .union([z.string().datetime(), z.date(), z.null()])
    .transform((v) => {
      if (v === null || v === undefined) return null;
      if (v instanceof Date) return v.toISOString();
      return new Date(v).toISOString();
    })
    .optional()
    .nullable(),
  dailyDDLimit: z
    .number()
    .min(0, "Daily DD limit cannot be negative")
    .max(100, "Daily DD limit must be at most 100%")
    .default(3)
    .optional(),
  weeklyDDLimit: z
    .number()
    .min(0, "Weekly DD limit cannot be negative")
    .max(100, "Weekly DD limit must be at most 100%")
    .default(5)
    .optional(),
  maxDDLimit: z
    .number()
    .min(0, "Max DD limit cannot be negative")
    .max(100, "Max DD limit must be at most 100%")
    .default(10)
    .optional(),
  dailyRiskCapR: z
    .number()
    .min(0, "Risk cap must be positive")
    .max(20, "Risk cap is unrealistically high")
    .optional()
    .nullable(),
});

export const createAccountSchema = baseAccountSchema
  .superRefine((data, ctx) => {
    if (data.type === "PROP_CHALLENGE") {
      if (!data.challengeStart) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["challengeStart"],
          message: "Challenge start date is required for challenge accounts",
        });
      }
      if (!data.challengeEnd) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["challengeEnd"],
          message: "Challenge end date is required for challenge accounts",
        });
      }
    }
    if (data.challengeStart && data.challengeEnd) {
      const start = new Date(data.challengeStart);
      const end = new Date(data.challengeEnd);
      if (end <= start) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["challengeEnd"],
          message: "Challenge end must be after start",
        });
      }
    }
  });

export const updateAccountSchema = baseAccountSchema.partial().extend({
  type: accountTypeSchema.optional(),
  status: accountStatusSchema.optional(),
});

export const accountIdSchema = z.object({
  id: z.string().min(1, "Account id is required"),
});

export const balanceUpdateSchema = z.object({
  currentBalance: decimalStringSchema,
  currentEquity: decimalStringSchema.optional().nullable(),
  note: z
    .string()
    .trim()
    .max(240, "Note is too long")
    .optional()
    .nullable(),
});

export const csvImportRowSchema = z.object({
  symbol: z
    .string()
    .trim()
    .toUpperCase()
    .min(1, "Symbol is required"),
  side: z.enum(["BUY", "SELL"]),
  openTime: z.string().min(1, "Open time is required"),
  closeTime: z.string().optional().nullable(),
  entryPrice: z
    .union([z.string(), z.number()])
    .transform((v) => (typeof v === "number" ? v.toString() : v))
    .pipe(z.string().regex(/^\d+(\.\d+)?$/, "Invalid entry price")),
  exitPrice: z
    .union([z.string(), z.number()])
    .transform((v) => (typeof v === "number" ? v.toString() : v))
    .pipe(z.string().regex(/^\d+(\.\d+)?$/, "Invalid exit price"))
    .optional()
    .nullable(),
  size: z
    .union([z.string(), z.number()])
    .transform((v) => (typeof v === "number" ? v.toString() : v))
    .pipe(z.string().regex(/^\d+(\.\d+)?$/, "Invalid size"))
    .optional()
    .nullable(),
  pnl: z
    .union([z.string(), z.number()])
    .transform((v) => (typeof v === "number" ? v.toString() : v))
    .pipe(z.string().regex(/^-?\d+(\.\d+)?$/, "Invalid PnL"))
    .optional()
    .nullable(),
});

export const csvImportSchema = z.object({
  accountId: z.string().min(1, "Account id is required"),
  rows: z
    .array(z.record(z.string(), z.string()))
    .min(1, "No rows to import")
    .max(20000, "Maximum 20000 rows per import"),
  fileName: z.string().max(255).optional().nullable(),
  columnMapping: z.record(z.string(), z.string()).optional(),
});

export type CreateAccountValues = z.infer<typeof createAccountSchema>;
export type UpdateAccountValues = z.infer<typeof updateAccountSchema>;
export type BalanceUpdateValues = z.infer<typeof balanceUpdateSchema>;
export type CsvImportRowValues = z.infer<typeof csvImportRowSchema>;
export type CsvImportValues = z.infer<typeof csvImportSchema>;
