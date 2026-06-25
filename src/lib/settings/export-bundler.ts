import { createHash } from "node:crypto";

import { prisma } from "@/lib/db";

type JsonReplacer = (_key: string, value: unknown) => unknown;

const replacer: JsonReplacer = (_key, value) => {
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value === "object") {
    if (typeof (value as { toFixed?: unknown }).toFixed === "function") {
      return String(value);
    }
    if (value instanceof Uint8Array) {
      return `[binary ${value.byteLength}b]`;
    }
  }
  return value;
};

export interface ExportBundle {
  buffer: Buffer;
  sizeBytes: number;
  sha256: string;
  rowCount: number;
}

export interface UserDataBundle {
  exportedAt: string;
  schema: "opentracker/v1";
  profile: Record<string, unknown>;
  sessions: unknown[];
  devices: unknown[];
  auditLogs: unknown[];
  apiKeys: unknown[];
  themePreference: unknown;
  notificationPreferences: unknown[];
  importJobs: unknown[];
  exportJobs: unknown[];
  accounts: unknown[];
  trades: unknown[];
  screenshots: unknown[];
  journalEntries: unknown[];
  checkIns: unknown[];
  moodEntries: unknown[];
  goals: unknown[];
  setups: unknown[];
  conversations: unknown[];
  reports: unknown[];
  rowCount: number;
}

export async function bundleUserData(userId: string): Promise<UserDataBundle> {
  const [
    user,
    sessions,
    devices,
    auditLogs,
    apiKeys,
    themePref,
    notificationPrefs,
    importJobs,
    exportJobs,
    accounts,
    trades,
    screenshots,
    journalEntries,
    checkIns,
    moodEntries,
    goals,
    setups,
    conversations,
    reports,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        emailVerified: true,
        name: true,
        handle: true,
        image: true,
        bio: true,
        timezone: true,
        locale: true,
        currency: true,
        twoFactorEnabled: true,
        role: true,
        createdAt: true,
        deletedAt: true,
      },
    }),
    prisma.userSession.findMany({
      where: { userId },
      select: { id: true, expires: true, ipAddress: true, userAgent: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.device.findMany({
      where: { userId },
      select: {
        id: true,
        userAgent: true,
        ip: true,
        location: true,
        os: true,
        browser: true,
        lastSeen: true,
        revokedAt: true,
        createdAt: true,
      },
      orderBy: { lastSeen: "desc" },
    }),
    prisma.auditLog.findMany({
      where: { userId },
      select: {
        id: true,
        action: true,
        resource: true,
        ip: true,
        userAgent: true,
        metadata: true,
        hmac: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 1000,
    }),
    prisma.apiKey.findMany({
      where: { userId },
      select: {
        id: true,
        provider: true,
        label: true,
        lastUsedAt: true,
        revokedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.themePreference.findUnique({
      where: { userId },
      select: {
        mode: true,
        accent: true,
        density: true,
        font: true,
        motion: true,
        customTokens: true,
        updatedAt: true,
      },
    }),
    prisma.notificationPreference.findMany({
      where: { userId },
      select: {
        category: true,
        channel: true,
        enabled: true,
        quietStart: true,
        quietEnd: true,
        updatedAt: true,
      },
      orderBy: { category: "asc" },
    }),
    prisma.importJob.findMany({
      where: { userId },
      select: {
        id: true,
        source: true,
        status: true,
        rowCount: true,
        startedAt: true,
        completedAt: true,
      },
      orderBy: { startedAt: "desc" },
    }),
    prisma.exportJob.findMany({
      where: { userId },
      select: {
        id: true,
        status: true,
        sizeBytes: true,
        createdAt: true,
        completedAt: true,
        expiresAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.account.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        type: true,
        status: true,
        currency: true,
        startingBalance: true,
        currentBalance: true,
        currentEquity: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.trade.findMany({
      where: { userId },
      select: {
        id: true,
        pair: true,
        direction: true,
        session: true,
        status: true,
        entry: true,
        stopLoss: true,
        takeProfit: true,
        exit: true,
        lotSize: true,
        riskPct: true,
        riskAmount: true,
        rrPlanned: true,
        rrActual: true,
        pnl: true,
        pnlR: true,
        entryTime: true,
        exitTime: true,
        createdAt: true,
      },
      orderBy: { entryTime: "desc" },
      take: 10000,
    }),
    prisma.screenshot.findMany({
      where: { userId },
      select: {
        id: true,
        originalKey: true,
        width: true,
        height: true,
        fileSize: true,
        mimeType: true,
        capturedAt: true,
        uploadedAt: true,
        detectedPair: true,
        detectedTimeframe: true,
        isArchived: true,
        isAplus: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 5000,
    }),
    prisma.journalEntry.findMany({
      where: { userId },
      select: {
        id: true,
        date: true,
        moodScore: true,
        sleepHours: true,
        content: true,
        tags: true,
        createdAt: true,
      },
      orderBy: { date: "desc" },
    }),
    prisma.checkIn.findMany({
      where: { userId },
      select: {
        id: true,
        type: true,
        mood: true,
        energy: true,
        confidence: true,
        intention: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.moodEntry.findMany({
      where: { userId },
      select: { id: true, mood: true, energy: true, context: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.goal.findMany({
      where: { userId },
      select: {
        id: true,
        title: true,
        type: true,
        frequency: true,
        category: true,
        isActive: true,
        startDate: true,
        endDate: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.setup.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        market: true,
        session: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.conversation.findMany({
      where: { userId },
      select: {
        id: true,
        title: true,
        tone: true,
        mode: true,
        createdAt: true,
        updatedAt: true,
        messages: {
          select: { id: true, role: true, content: true, createdAt: true },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.report.findMany({
      where: { userId },
      select: {
        id: true,
        type: true,
        dateRangeStart: true,
        dateRangeEnd: true,
        status: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const profile = user ?? { id: userId };
  const rowCount =
    sessions.length +
    devices.length +
    auditLogs.length +
    accounts.length +
    trades.length +
    screenshots.length +
    journalEntries.length +
    checkIns.length +
    moodEntries.length +
    goals.length +
    setups.length +
    conversations.length +
    reports.length;

  return {
    exportedAt: new Date().toISOString(),
    schema: "opentracker/v1",
    profile,
    sessions,
    devices,
    auditLogs,
    apiKeys,
    themePreference: themePref,
    notificationPreferences: notificationPrefs,
    importJobs,
    exportJobs,
    accounts,
    trades,
    screenshots,
    journalEntries,
    checkIns,
    moodEntries,
    goals,
    setups,
    conversations,
    reports,
    rowCount,
  } as UserDataBundle & { rowCount: number };
}

export async function buildExportBundle(userId: string): Promise<ExportBundle> {
  const data = await bundleUserData(userId);
  const json = JSON.stringify(data, replacer, 2);
  const buffer = Buffer.from(json, "utf8");
  const sha256 = createHash("sha256").update(buffer).digest("hex");
  return {
    buffer,
    sizeBytes: buffer.byteLength,
    sha256,
    rowCount: data.rowCount,
  };
}

export function exportFileName(userId: string): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return `opentracker-export-${userId.slice(-8)}-${stamp}.json`;
}
