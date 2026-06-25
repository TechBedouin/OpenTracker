import { z } from "zod";

import {
  ThemeMode,
  Density,
  Font,
  Motion,
  NotifCategory,
  NotifChannel,
  ImportJobSource,
} from "@prisma/client";

export const profileSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(60, "Name must be at most 60 characters"),
  handle: z
    .string()
    .trim()
    .min(2, "Handle must be at least 2 characters")
    .max(32, "Handle must be at most 32 characters")
    .regex(/^[a-z0-9_-]+$/, "Handle can only contain letters, numbers, _ and -")
    .optional()
    .or(z.literal("")),
  bio: z
    .string()
    .max(280, "Bio must be at most 280 characters")
    .optional()
    .or(z.literal("")),
  timezone: z.string().min(1, "Timezone is required").max(60),
  locale: z.string().min(2, "Locale is required").max(10),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .length(3, "Currency must be a 3-letter ISO code"),
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters")
      .regex(/[a-z]/, "Password must include a lowercase letter")
      .regex(/[A-Z]/, "Password must include an uppercase letter")
      .regex(/[0-9]/, "Password must include a number"),
    confirmNewPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: "Passwords do not match",
    path: ["confirmNewPassword"],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from current",
    path: ["newPassword"],
  });

export const themeModeSchema = z.enum([
  ThemeMode.DARK,
  ThemeMode.LIGHT,
  ThemeMode.SYSTEM,
]);

export const densitySchema = z.enum([
  Density.COMPACT,
  Density.DEFAULT,
  Density.COMFORTABLE,
]);

export const fontSchema = z.enum([
  Font.INTER,
  Font.IBM_PLEX_SANS,
  Font.JETBRAINS_MONO,
]);

export const motionSchema = z.enum([Motion.FULL, Motion.REDUCED, Motion.OFF]);

const hexColorSchema = z
  .string()
  .regex(/^#([0-9a-fA-F]{6})$/, "Use a 6-digit hex color, e.g. #3B82F6");

export const themeSettingsSchema = z.object({
  mode: themeModeSchema.optional(),
  accent: hexColorSchema.optional(),
  density: densitySchema.optional(),
  font: fontSchema.optional(),
  motion: motionSchema.optional(),
  customTokens: z.record(z.string(), z.string()).optional(),
});

export const notifCategorySchema = z.enum([
  NotifCategory.TRADE_ALERTS,
  NotifCategory.AI_COACH,
  NotifCategory.RISK_ENGINE,
  NotifCategory.REPORTS,
  NotifCategory.BILLING,
  NotifCategory.PRODUCT,
  NotifCategory.MARKETING,
]);

export const notifChannelSchema = z.enum([
  NotifChannel.PUSH,
  NotifChannel.EMAIL,
  NotifChannel.IN_APP,
]);

const timeOfDaySchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:MM format")
  .nullable()
  .or(z.literal(""));

export const notificationPrefSchema = z.object({
  category: notifCategorySchema,
  channel: notifChannelSchema,
  enabled: z.boolean(),
  quietStart: timeOfDaySchema.optional(),
  quietEnd: timeOfDaySchema.optional(),
});

export const notificationMatrixSchema = z.object({
  preferences: z.array(notificationPrefSchema).max(64),
});

export const apiKeyProviderSchema = z
  .string()
  .trim()
  .min(1, "Provider is required")
  .max(40, "Provider name is too long")
  .regex(/^[a-z0-9_-]+$/i, "Provider can only contain letters, numbers, _ and -");

export const createApiKeySchema = z.object({
  provider: apiKeyProviderSchema,
  label: z
    .string()
    .trim()
    .min(1, "Label is required")
    .max(48, "Label must be at most 48 characters"),
  key: z
    .string()
    .trim()
    .min(8, "API key looks too short")
    .max(400, "API key is too long"),
});

export const revokeApiKeySchema = z.object({
  id: z.string().min(1),
});

export const deleteAccountSchema = z
  .object({
    confirm: z.literal("DELETE", {
      errorMap: () => ({ message: "Type DELETE to confirm" }),
    }),
    password: z.string().min(1, "Enter your password to confirm"),
  })
  .refine((data) => data.confirm === "DELETE", {
    message: "Type DELETE to confirm",
    path: ["confirm"],
  });

export const vaultPassphraseSchema = z
  .object({
    passphrase: z
      .string()
      .min(8, "Passphrase must be at least 8 characters")
      .max(128, "Passphrase is too long"),
    confirmPassphrase: z.string(),
  })
  .refine((data) => data.passphrase === data.confirmPassphrase, {
    message: "Passphrases do not match",
    path: ["confirmPassphrase"],
  });

export const changeVaultPassphraseSchema = z
  .object({
    current: z
      .string()
      .min(8, "Passphrase must be at least 8 characters")
      .max(128, "Passphrase is too long"),
    passphrase: z
      .string()
      .min(8, "Passphrase must be at least 8 characters")
      .max(128, "Passphrase is too long"),
    confirmPassphrase: z.string(),
  })
  .refine((data) => data.passphrase === data.confirmPassphrase, {
    message: "Passphrases do not match",
    path: ["confirmPassphrase"],
  });

export const vaultVerifySchema = z.object({
  passphrase: z.string().min(1, "Enter your vault passphrase"),
});

export const importSourceSchema = z.enum([
  ImportJobSource.TRADEZELLA,
  ImportJobSource.TRADERVUE,
  ImportJobSource.EDGEWONK,
  ImportJobSource.CSV,
  ImportJobSource.GENERIC,
]);

export const importPreviewSchema = z.object({
  mode: z.literal("preview"),
  source: importSourceSchema,
  fileName: z.string().max(255).optional().nullable(),
  csvText: z.string().min(1, "CSV content is required").max(5 * 1024 * 1024, "File too large"),
});

export const importCommitSchema = z.object({
  mode: z.literal("commit"),
  jobId: z.string().min(1),
  mapping: z.record(z.string(), z.string()).optional(),
});

export const importSchema = z.discriminatedUnion("mode", [
  importPreviewSchema,
  importCommitSchema,
]);

export const auditLogQuerySchema = z.object({
  cursor: z.string().optional(),
  take: z.coerce.number().int().min(1).max(100).default(50),
});

export type ProfileSettingsValues = z.infer<typeof profileSettingsSchema>;
export type PasswordChangeValues = z.infer<typeof passwordChangeSchema>;
export type ThemeSettingsValues = z.infer<typeof themeSettingsSchema>;
export type NotificationPrefValues = z.infer<typeof notificationPrefSchema>;
export type NotificationMatrixValues = z.infer<typeof notificationMatrixSchema>;
export type CreateApiKeyValues = z.infer<typeof createApiKeySchema>;
export type DeleteAccountValues = z.infer<typeof deleteAccountSchema>;
export type VaultPassphraseValues = z.infer<typeof vaultPassphraseSchema>;
export type ChangeVaultPassphraseValues = z.infer<typeof changeVaultPassphraseSchema>;
export type VaultVerifyValues = z.infer<typeof vaultVerifySchema>;
export type ImportPreviewValues = z.infer<typeof importPreviewSchema>;
export type ImportCommitValues = z.infer<typeof importCommitSchema>;
