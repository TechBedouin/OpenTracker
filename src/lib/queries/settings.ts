import { createHash, randomBytes, scryptSync, createCipheriv, createDecipheriv } from "node:crypto";
import { headers } from "next/headers";
import bcrypt from "bcryptjs";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { appendAuditLog, maskSensitiveValue, verifyAuditHmac } from "@/lib/settings/audit-log";
import { themeTokensFromPreference } from "@/lib/settings/theme";
import {
  type ProfileSettingsValues,
  type ThemeSettingsValues,
  type NotificationPrefValues,
  type CreateApiKeyValues,
} from "@/lib/validators/settings";
import {
  NotifCategory,
  NotifChannel,
  type ThemePreference,
  type ApiKey,
  type AuditLog,
} from "@prisma/client";

const AES_SALT = "opentracker:api-key-aes:v1";
const VAULT_SALT_ROUNDS = 12;
const SESSION_TOKEN_TTL_DAYS = 30;

async function getUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("UNAUTHENTICATED");
  }
  return session.user.id;
}

export interface RequestContext {
  ip: string | null;
  userAgent: string | null;
}

export function getRequestContextFromHeaders(input: Headers): RequestContext {
  const forwarded = input.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0];
    if (first && first.trim().length > 0) return { ip: first.trim(), userAgent: input.get("user-agent") };
  }
  const realIp = input.get("x-real-ip");
  if (realIp && realIp.trim().length > 0) return { ip: realIp.trim(), userAgent: input.get("user-agent") };
  return { ip: null, userAgent: input.get("user-agent") };
}

export function getRequestContext(): RequestContext {
  const h = headers();
  return getRequestContextFromHeaders(h as unknown as Headers);
}

function parseUserAgent(ua: string | null): { os: string | null; browser: string | null } {
  if (!ua) return { os: null, browser: null };
  const lower = ua.toLowerCase();
  let os = "Unknown";
  if (lower.includes("windows nt 10") || lower.includes("windows nt")) os = "Windows";
  else if (lower.includes("mac os x") || lower.includes("macintosh")) os = "macOS";
  else if (lower.includes("iphone") || lower.includes("ipad") || lower.includes("ios")) os = "iOS";
  else if (lower.includes("android")) os = "Android";
  else if (lower.includes("linux")) os = "Linux";
  let browser = "Unknown";
  if (lower.includes("edg/")) browser = "Edge";
  else if (lower.includes("chrome/") && !lower.includes("chromium")) browser = "Chrome";
  else if (lower.includes("firefox/")) browser = "Firefox";
  else if (lower.includes("safari/") && !lower.includes("chrome")) browser = "Safari";
  return { os, browser };
}

function stableSessionToken(userId: string, userAgent: string, ip: string): string {
  return createHash("sha256")
    .update(`${userId}|${userAgent}|${ip}`)
    .digest("hex");
}

function deriveAesKey(): Buffer {
  const secret = env.NEXTAUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) {
    if (env.NODE_ENV === "production") {
      throw new Error("API key encryption key is not configured");
    }
    return scryptSync("opentracker-dev-encryption-key", AES_SALT, 32);
  }
  return scryptSync(secret, AES_SALT, 32);
}

export interface EncryptedSecret {
  ciphertext: Buffer;
  iv: Buffer;
}

export function encryptSecret(plaintext: string): EncryptedSecret {
  const key = deriveAesKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return { ciphertext: Buffer.concat([tag, enc]), iv };
}

export function decryptSecret(ciphertext: Buffer, iv: Buffer): string {
  const key = deriveAesKey();
  const tag = ciphertext.subarray(0, 16);
  const enc = ciphertext.subarray(16);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const dec = Buffer.concat([decipher.update(enc), decipher.final()]);
  return dec.toString("utf8");
}

export interface SanitizedApiKey {
  id: string;
  provider: string;
  label: string;
  preview: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

function sanitizeApiKey(key: ApiKey): SanitizedApiKey {
  let preview = "";
  try {
    preview = maskSensitiveValue(decryptSecret(key.encryptedKey, key.iv), 4);
  } catch {
    preview = "••••••••";
  }
  return {
    id: key.id,
    provider: key.provider,
    label: key.label,
    preview,
    lastUsedAt: key.lastUsedAt ? key.lastUsedAt.toISOString() : null,
    revokedAt: key.revokedAt ? key.revokedAt.toISOString() : null,
    createdAt: key.createdAt.toISOString(),
  };
}

export interface ProfileData {
  id: string;
  email: string;
  name: string;
  handle: string;
  bio: string;
  image: string | null;
  timezone: string;
  locale: string;
  currency: string;
  emailVerified: boolean;
  hasPassword: boolean;
  twoFactorEnabled: boolean;
  vaultEnabled: boolean;
  createdAt: string;
}

export async function getProfile(): Promise<ProfileData> {
  const userId = await getUserId();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      handle: true,
      bio: true,
      image: true,
      timezone: true,
      locale: true,
      currency: true,
      emailVerified: true,
      hashedPassword: true,
      twoFactorEnabled: true,
      vaultHash: true,
      createdAt: true,
    },
  });
  if (!user) throw new Error("USER_NOT_FOUND");
  return {
    id: user.id,
    email: user.email,
    name: user.name ?? "",
    handle: user.handle ?? "",
    bio: user.bio ?? "",
    image: user.image,
    timezone: user.timezone,
    locale: user.locale,
    currency: user.currency,
    emailVerified: Boolean(user.emailVerified),
    hasPassword: Boolean(user.hashedPassword),
    twoFactorEnabled: user.twoFactorEnabled,
    vaultEnabled: Boolean(user.vaultHash),
    createdAt: user.createdAt.toISOString(),
  };
}

export async function updateProfile(values: ProfileSettingsValues): Promise<ProfileData> {
  const userId = await getUserId();
  const normalizedHandle = values.handle && values.handle.length > 0 ? values.handle : null;
  if (normalizedHandle) {
    const conflict = await prisma.user.findFirst({
      where: { handle: normalizedHandle, NOT: { id: userId } },
      select: { id: true },
    });
    if (conflict) throw new Error("HANDLE_TAKEN");
  }
  await prisma.user.update({
    where: { id: userId },
    data: {
      name: values.name,
      handle: normalizedHandle,
      bio: values.bio && values.bio.length > 0 ? values.bio : null,
      timezone: values.timezone,
      locale: values.locale,
      currency: values.currency,
    },
  });
  return getProfile();
}

export interface SessionRow {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  os: string | null;
  browser: string | null;
  createdAt: string;
  expires: string;
  isCurrent: boolean;
}

export async function getSessions(): Promise<SessionRow[]> {
  const userId = await getUserId();
  const ctx = getRequestContext();
  const currentToken = ctx.userAgent
    ? stableSessionToken(userId, ctx.userAgent, ctx.ip ?? "")
    : null;
  const sessions = await prisma.userSession.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return sessions.map((s) => {
    const parsed = parseUserAgent(s.userAgent);
    return {
      id: s.id,
      ipAddress: s.ipAddress,
      userAgent: s.userAgent,
      os: parsed.os,
      browser: parsed.browser,
      createdAt: s.createdAt.toISOString(),
      expires: s.expires.toISOString(),
      isCurrent: currentToken === s.sessionToken,
    };
  });
}

export async function revokeSession(sessionId: string): Promise<void> {
  const userId = await getUserId();
  const ctx = getRequestContext();
  const session = await prisma.userSession.findFirst({
    where: { id: sessionId, userId },
    select: { id: true, sessionToken: true },
  });
  if (!session) throw new Error("SESSION_NOT_FOUND");
  const currentToken = ctx.userAgent
    ? stableSessionToken(userId, ctx.userAgent, ctx.ip ?? "")
    : null;
  if (currentToken && currentToken === session.sessionToken) {
    throw new Error("CANNOT_REVOKE_CURRENT");
  }
  await prisma.userSession.delete({ where: { id: sessionId } });
  await appendAuditLog({
    userId,
    action: "session.revoke",
    resource: sessionId,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
  });
}

export interface DeviceRow {
  id: string;
  userAgent: string;
  ip: string | null;
  location: string | null;
  os: string | null;
  browser: string | null;
  lastSeen: string;
  revokedAt: string | null;
  createdAt: string;
  isCurrent: boolean;
}

export async function getDevices(): Promise<DeviceRow[]> {
  const userId = await getUserId();
  const ctx = getRequestContext();
  const devices = await prisma.device.findMany({
    where: { userId },
    orderBy: { lastSeen: "desc" },
    take: 100,
  });
  const currentUa = ctx.userAgent ?? "";
  const currentIp = ctx.ip ?? "";
  return devices.map((d) => {
    const parsed = parseUserAgent(d.userAgent);
    return {
      id: d.id,
      userAgent: d.userAgent,
      ip: d.ip,
      location: d.location,
      os: parsed.os,
      browser: parsed.browser,
      lastSeen: d.lastSeen.toISOString(),
      revokedAt: d.revokedAt ? d.revokedAt.toISOString() : null,
      createdAt: d.createdAt.toISOString(),
      isCurrent: d.userAgent === currentUa && (d.ip ?? "") === currentIp,
    };
  });
}

export async function revokeDevice(deviceId: string): Promise<void> {
  const userId = await getUserId();
  const ctx = getRequestContext();
  const device = await prisma.device.findFirst({
    where: { id: deviceId, userId },
    select: { id: true, userAgent: true, ip: true },
  });
  if (!device) throw new Error("DEVICE_NOT_FOUND");
  if (device.userAgent === ctx.userAgent && (device.ip ?? "") === (ctx.ip ?? "")) {
    throw new Error("CANNOT_REVOKE_CURRENT");
  }
  await prisma.device.update({
    where: { id: deviceId },
    data: { revokedAt: new Date() },
  });
  await appendAuditLog({
    userId,
    action: "device.revoke",
    resource: deviceId,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
  });
}

export async function recordCurrentDevice(): Promise<void> {
  const userId = await getUserId();
  const ctx = getRequestContext();
  if (!ctx.userAgent) return;
  const { os, browser } = parseUserAgent(ctx.userAgent);
  const ip = ctx.ip ?? "";
  const token = stableSessionToken(userId, ctx.userAgent, ip);
  const expires = new Date(Date.now() + SESSION_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  const existingDevice = await prisma.device.findFirst({
    where: { userId, userAgent: ctx.userAgent, ip: ctx.ip ?? null },
    select: { id: true },
  });
  if (existingDevice) {
    await prisma.device.update({
      where: { id: existingDevice.id },
      data: { lastSeen: new Date(), os, browser, revokedAt: null },
    });
  } else {
    await prisma.device.create({
      data: { userId, userAgent: ctx.userAgent, ip: ctx.ip ?? null, os, browser, lastSeen: new Date() },
    });
  }

  const existingSession = await prisma.userSession.findUnique({
    where: { sessionToken: token },
    select: { id: true },
  });
  if (existingSession) {
    await prisma.userSession.update({
      where: { id: existingSession.id },
      data: { expires, ipAddress: ctx.ip ?? null, userAgent: ctx.userAgent },
    });
  } else {
    await prisma.userSession.create({
      data: { userId, sessionToken: token, expires, ipAddress: ctx.ip ?? null, userAgent: ctx.userAgent },
    });
  }
}

export interface AuditLogRow {
  id: string;
  action: string;
  resource: string | null;
  ip: string | null;
  userAgent: string | null;
  metadata: unknown;
  createdAt: string;
  verified: boolean;
}

export interface AuditLogPage {
  items: AuditLogRow[];
  nextCursor: string | null;
  hasMore: boolean;
}

export async function getAuditLogs(options?: {
  take?: number;
  cursor?: string;
}): Promise<AuditLogPage> {
  const userId = await getUserId();
  const take = Math.min(Math.max(options?.take ?? 50, 1), 100);
  const cursor = options?.cursor;
  const rows = await prisma.auditLog.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: take + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const hasMore = rows.length > take;
  const slice = hasMore ? rows.slice(0, take) : rows;
  const items = slice.map((row) => ({
    id: row.id,
    action: row.action,
    resource: row.resource,
    ip: row.ip,
    userAgent: row.userAgent,
    metadata: row.metadata,
    createdAt: row.createdAt.toISOString(),
    verified: verifyAuditEntry(row),
  }));
  const last = slice[slice.length - 1];
  return { items, nextCursor: hasMore && last ? last.id : null, hasMore };
}

function verifyAuditEntry(row: AuditLog): boolean {
  try {
    return verifyAuditHmac({
      userId: row.userId,
      action: row.action,
      resource: row.resource,
      ip: row.ip,
      userAgent: row.userAgent,
      metadata: row.metadata,
      hmac: row.hmac,
      createdAt: row.createdAt,
    });
  } catch {
    return false;
  }
}

export async function getApiKeys(): Promise<SanitizedApiKey[]> {
  const userId = await getUserId();
  const keys = await prisma.apiKey.findMany({
    where: { userId, revokedAt: null },
    orderBy: { createdAt: "desc" },
  });
  return keys.map(sanitizeApiKey);
}

export async function addApiKey(values: CreateApiKeyValues): Promise<SanitizedApiKey> {
  const userId = await getUserId();
  const ctx = getRequestContext();
  const { ciphertext, iv } = encryptSecret(values.key);
  const created = await prisma.apiKey.create({
    data: {
      userId,
      provider: values.provider,
      label: values.label,
      encryptedKey: ciphertext,
      iv,
    },
  });
  await appendAuditLog({
    userId,
    action: "apikey.add",
    resource: created.id,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    metadata: { provider: values.provider, label: values.label },
  });
  return sanitizeApiKey(created);
}

export async function revokeApiKey(keyId: string): Promise<void> {
  const userId = await getUserId();
  const ctx = getRequestContext();
  const key = await prisma.apiKey.findFirst({
    where: { id: keyId, userId },
    select: { id: true, provider: true, label: true },
  });
  if (!key) throw new Error("APIKEY_NOT_FOUND");
  await prisma.apiKey.update({
    where: { id: keyId },
    data: { revokedAt: new Date() },
  });
  await appendAuditLog({
    userId,
    action: "apikey.revoke",
    resource: keyId,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    metadata: { provider: key.provider, label: key.label },
  });
}

export async function getDecryptedApiKey(provider: string): Promise<string | null> {
  const userId = await getUserId();
  const key = await prisma.apiKey.findFirst({
    where: { userId, provider, revokedAt: null },
    orderBy: { createdAt: "desc" },
    select: { encryptedKey: true, iv: true },
  });
  if (!key) return null;
  try {
    return decryptSecret(key.encryptedKey, key.iv);
  } catch {
    return null;
  }
}

export async function touchApiKey(provider: string): Promise<void> {
  const userId = await getUserId();
  await prisma.apiKey.updateMany({
    where: { userId, provider, revokedAt: null },
    data: { lastUsedAt: new Date() },
  });
}

export async function getThemePreference(): Promise<ThemePreference | null> {
  const userId = await getUserId();
  return prisma.themePreference.findUnique({ where: { userId } });
}

export async function updateThemePreference(values: ThemeSettingsValues): Promise<ThemePreference> {
  const userId = await getUserId();
  const data: Record<string, unknown> = {};
  if (values.mode !== undefined) data.mode = values.mode;
  if (values.accent !== undefined) data.accent = values.accent;
  if (values.density !== undefined) data.density = values.density;
  if (values.font !== undefined) data.font = values.font;
  if (values.motion !== undefined) data.motion = values.motion;
  if (values.customTokens !== undefined) data.customTokens = values.customTokens;

  return prisma.themePreference.upsert({
    where: { userId },
    create: { userId, ...data } as never,
    update: data as never,
  });
}

export function themeTokensForCurrentUser(pref: ThemePreference | null) {
  return themeTokensFromPreference(pref);
}

const ALL_CATEGORIES = Object.values(NotifCategory);
const ALL_CHANNELS = Object.values(NotifChannel);

export async function getNotificationPreferences(): Promise<NotificationPrefValues[]> {
  const userId = await getUserId();
  const existing = await prisma.notificationPreference.findMany({ where: { userId } });
  const present = new Map(
    existing.map((p) => [`${p.category}:${p.channel}`, p]),
  );
  const result: NotificationPrefValues[] = [];
  for (const category of ALL_CATEGORIES) {
    for (const channel of ALL_CHANNELS) {
      const key = `${category}:${channel}`;
      const row = present.get(key);
      result.push({
        category,
        channel,
        enabled: row ? row.enabled : defaultEnabled(category, channel),
        quietStart: row?.quietStart ?? undefined,
        quietEnd: row?.quietEnd ?? undefined,
      });
    }
  }
  return result;
}

function defaultEnabled(category: NotifCategory, channel: NotifChannel): boolean {
  if (category === NotifCategory.MARKETING) return false;
  if (channel === NotifChannel.EMAIL && category === NotifCategory.PRODUCT) return true;
  if (channel === NotifChannel.IN_APP) return true;
  if (channel === NotifChannel.PUSH) {
    return category !== NotifCategory.PRODUCT;
  }
  return true;
}

export async function updateNotificationPreferences(
  preferences: NotificationPrefValues[],
): Promise<void> {
  const userId = await getUserId();
  const ctx = getRequestContext();
  for (const pref of preferences) {
    const quietStart = pref.quietStart && pref.quietStart.length > 0 ? pref.quietStart : null;
    const quietEnd = pref.quietEnd && pref.quietEnd.length > 0 ? pref.quietEnd : null;
    await prisma.notificationPreference.upsert({
      where: { userId_category_channel: { userId, category: pref.category, channel: pref.channel } },
      create: {
        userId,
        category: pref.category,
        channel: pref.channel,
        enabled: pref.enabled,
        quietStart,
        quietEnd,
      },
      update: { enabled: pref.enabled, quietStart, quietEnd },
    });
  }
  await appendAuditLog({
    userId,
    action: "notifications.update",
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    metadata: { count: preferences.length },
  });
}

export async function getImportJobs(limit = 20) {
  const userId = await getUserId();
  const jobs = await prisma.importJob.findMany({
    where: { userId },
    orderBy: { startedAt: "desc" },
    take: limit,
    select: {
      id: true,
      source: true,
      status: true,
      rowCount: true,
      startedAt: true,
      completedAt: true,
      mapping: true,
    },
  });
  return jobs.map((j) => ({
    ...j,
    startedAt: j.startedAt.toISOString(),
    completedAt: j.completedAt ? j.completedAt.toISOString() : null,
  }));
}

export async function createImportJob(data: {
  source: string;
  mapping?: unknown;
  rowCount?: number;
  status?: string;
}): Promise<string> {
  const userId = await getUserId();
  const job = await prisma.importJob.create({
    data: {
      userId,
      source: data.source as never,
      status: (data.status ?? "PREVIEW") as never,
      mapping: (data.mapping ?? undefined) as never,
      rowCount: data.rowCount ?? 0,
    },
  });
  return job.id;
}

export async function completeImportJob(jobId: string, rowCount: number, mapping?: unknown): Promise<void> {
  const userId = await getUserId();
  const job = await prisma.importJob.findFirst({ where: { id: jobId, userId }, select: { id: true } });
  if (!job) throw new Error("IMPORT_JOB_NOT_FOUND");
  await prisma.importJob.update({
    where: { id: jobId },
    data: {
      status: "COMMITTED",
      rowCount,
      completedAt: new Date(),
      mapping: mapping as never,
    },
  });
  const ctx = getRequestContext();
  await appendAuditLog({
    userId,
    action: "import.commit",
    resource: jobId,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    metadata: { rowCount },
  });
}

export async function createExportJobRecord(sizeBytes: number, sha256: string): Promise<string> {
  const userId = await getUserId();
  const ctx = getRequestContext();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const job = await prisma.exportJob.create({
    data: { userId, status: "READY", sizeBytes, expiresAt, completedAt: new Date() },
  });
  await appendAuditLog({
    userId,
    action: "export.create",
    resource: job.id,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    metadata: { sizeBytes, sha256: sha256.slice(0, 16) },
  });
  return job.id;
}

export async function getExportJobs(limit = 10) {
  const userId = await getUserId();
  const jobs = await prisma.exportJob.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return jobs.map((j) => ({
    id: j.id,
    status: j.status,
    sizeBytes: j.sizeBytes,
    createdAt: j.createdAt.toISOString(),
    completedAt: j.completedAt ? j.completedAt.toISOString() : null,
    expiresAt: j.expiresAt ? j.expiresAt.toISOString() : null,
  }));
}

export async function setVaultPassphrase(passphrase: string): Promise<void> {
  const userId = await getUserId();
  const ctx = getRequestContext();
  const hash = await bcrypt.hash(passphrase, VAULT_SALT_ROUNDS);
  await prisma.user.update({ where: { id: userId }, data: { vaultHash: hash } });
  await appendAuditLog({
    userId,
    action: "vault.enable",
    ip: ctx.ip,
    userAgent: ctx.userAgent,
  });
}

export async function verifyVaultPassphrase(passphrase: string): Promise<boolean> {
  const userId = await getUserId();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { vaultHash: true },
  });
  if (!user?.vaultHash) return false;
  return bcrypt.compare(passphrase, user.vaultHash);
}

export async function disableVault(): Promise<void> {
  const userId = await getUserId();
  const ctx = getRequestContext();
  await prisma.user.update({ where: { id: userId }, data: { vaultHash: null } });
  await appendAuditLog({
    userId,
    action: "vault.disable",
    ip: ctx.ip,
    userAgent: ctx.userAgent,
  });
}

export async function softDeleteAccount(): Promise<void> {
  const userId = await getUserId();
  const ctx = getRequestContext();
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { deletedAt: new Date() } }),
    prisma.userSession.deleteMany({ where: { userId } }),
    prisma.device.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  await appendAuditLog({
    userId,
    action: "account.delete",
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    metadata: { scheduledPurgeDays: 30 },
  });
}

export async function verifyCurrentPassword(password: string): Promise<boolean> {
  const userId = await getUserId();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { hashedPassword: true },
  });
  if (!user?.hashedPassword) return false;
  return bcrypt.compare(password, user.hashedPassword);
}
