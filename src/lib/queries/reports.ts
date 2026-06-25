import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { auth } from "@/lib/auth";
import {
  generateReport,
  defaultSectionsForType,
  dateRangeForType,
  type GeneratedReportData,
} from "@/lib/reports/generate-report";
import {
  buildYearWrappedData,
  type YearWrappedData,
} from "@/lib/reports/year-wrapped-data";
import { generateLetterToSelf } from "@/lib/reports/ai-letter";
import {
  type CreateReportInput,
  type ReportSection,
  type ScheduleInput,
  type WrappedShareInput,
} from "@/lib/validators/reports";

function ensureUserId(userId: string | undefined): string {
  if (!userId) throw new Error("Unauthorized");
  return userId;
}

const REPORT_INCLUDE = {
  template: { select: { id: true, name: true } },
  sharedCards: { select: { id: true, statKey: true, statValue: true, format: true } },
  _count: { select: { emailDeliveries: true } },
} satisfies Prisma.ReportInclude;

export type ReportListItem = Prisma.ReportGetPayload<{
  include: typeof REPORT_INCLUDE;
}>;

export async function listReports(opts: {
  type?: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY" | "CUSTOM";
  take?: number;
} = {}): Promise<{ reports: ReportListItem[]; total: number }> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const where: Prisma.ReportWhereInput = { userId };
  if (opts.type) where.type = opts.type;
  const take = opts.take ?? 50;
  const [reports, total] = await Promise.all([
    prisma.report.findMany({
      where,
      include: REPORT_INCLUDE,
      orderBy: { createdAt: "desc" },
      take,
    }),
    prisma.report.count({ where }),
  ]);
  return { reports, total };
}

export async function getReport(id: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const report = await prisma.report.findFirst({
    where: { id, userId },
    include: REPORT_INCLUDE,
  });
  if (!report) return null;
  return report;
}

export async function getReportData(id: string): Promise<{
  report: NonNullable<Awaited<ReturnType<typeof getReport>>>;
  data: GeneratedReportData;
} | null> {
  const report = await getReport(id);
  if (!report) return null;
  const sections = (report.sections as ReportSection[]) ?? [];
  const data = await generateReport({
    userId: report.userId,
    type: report.type,
    dateRangeStart: report.dateRangeStart,
    dateRangeEnd: report.dateRangeEnd,
    sections,
    branding: (report.branding as never) ?? undefined,
    filters: (report.filters as never) ?? undefined,
    templateId: report.templateId ?? undefined,
  });
  return { report, data };
}

export async function createReport(
  input: CreateReportInput
): Promise<{ report: ReportListItem }> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);

  const created = await prisma.report.create({
    data: {
      userId,
      type: input.type,
      templateId: input.templateId ?? null,
      dateRangeStart: input.dateRangeStart,
      dateRangeEnd: input.dateRangeEnd,
      sections: input.sections as unknown as Prisma.InputJsonValue,
      branding: (input.branding ?? null) as unknown as Prisma.InputJsonValue,
      filters: (input.filters ?? null) as unknown as Prisma.InputJsonValue,
      status: "GENERATING",
    },
    include: REPORT_INCLUDE,
  });

  try {
    const data = await generateReport({
      userId,
      type: input.type,
      dateRangeStart: input.dateRangeStart,
      dateRangeEnd: input.dateRangeEnd,
      sections: input.sections,
      branding: input.branding,
      filters: input.filters,
      templateId: input.templateId,
    });
    const updated = await prisma.report.update({
      where: { id: created.id },
      data: {
        status: "READY",
        generatedAt: new Date(),
        sections: {
          ...input.sections,
          _payload: data.sectionPayloads,
        } as unknown as Prisma.InputJsonValue,
        branding: (input.branding ?? null) as unknown as Prisma.InputJsonValue,
        filters: (input.filters ?? null) as unknown as Prisma.InputJsonValue,
      },
      include: REPORT_INCLUDE,
    });
    return { report: updated };
  } catch (err) {
    await prisma.report.update({
      where: { id: created.id },
      data: { status: "FAILED" },
    });
    throw err;
  }
}

export async function deleteReport(id: string): Promise<{ id: string }> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const existing = await prisma.report.findFirst({
    where: { id, userId },
    select: { id: true },
  });
  if (!existing) throw new Error("Report not found");
  await prisma.report.delete({ where: { id: existing.id } });
  return { id: existing.id };
}

export async function listTemplates(): Promise<
  Array<{
    id: string;
    name: string;
    type: string;
    sections: unknown;
    isDefault: boolean;
  }>
> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.reportTemplate.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      type: true,
      sections: true,
      isDefault: true,
    },
  });
}

export async function saveTemplate(input: {
  name: string;
  type: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY" | "CUSTOM";
  sections: ReportSection[];
  branding?: unknown;
  filters?: unknown;
  isDefault?: boolean;
}): Promise<{ id: string }> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const created = await prisma.reportTemplate.create({
    data: {
      userId,
      name: input.name,
      type: input.type,
      sections: input.sections as unknown as Prisma.InputJsonValue,
      branding: (input.branding ?? null) as unknown as Prisma.InputJsonValue,
      filters: (input.filters ?? null) as unknown as Prisma.InputJsonValue,
      isDefault: input.isDefault ?? false,
    },
    select: { id: true },
  });
  return { id: created.id };
}

export async function listSchedules() {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const [schedules, templates] = await Promise.all([
    prisma.scheduledReport.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.reportTemplate.findMany({
      where: { userId },
      select: { id: true, name: true },
    }),
  ]);
  const templateMap = new Map(templates.map((t) => [t.id, t.name]));
  return schedules.map((schedule) => ({
    ...schedule,
    template: templateMap.has(schedule.templateId)
      ? { name: templateMap.get(schedule.templateId) as string }
      : null,
  }));
}

export async function createSchedule(
  input: ScheduleInput
): Promise<{ id: string }> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const template = await prisma.reportTemplate.findFirst({
    where: { id: input.templateId, userId },
    select: { id: true, type: true },
  });
  if (!template) throw new Error("Template not found");
  const nextRunAt = computeNextRun(input);
  const created = await prisma.scheduledReport.create({
    data: {
      userId,
      templateId: input.templateId,
      cadence: input.cadence,
      dayOfWeek: input.dayOfWeek ?? null,
      dayOfMonth: input.dayOfMonth ?? null,
      hour: input.hour,
      timezone: input.timezone,
      emailEnabled: input.emailEnabled,
      active: input.active,
      nextRunAt,
    },
    select: { id: true },
  });
  return { id: created.id };
}

export async function deleteSchedule(id: string): Promise<{ id: string }> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const existing = await prisma.scheduledReport.findFirst({
    where: { id, userId },
    select: { id: true },
  });
  if (!existing) throw new Error("Schedule not found");
  await prisma.scheduledReport.delete({ where: { id: existing.id } });
  return { id: existing.id };
}

export async function getWrappedData(
  year: number
): Promise<YearWrappedData> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const wrapped = await buildYearWrappedData({ userId, year });
  const letter = await generateLetterToSelf({
    userId,
    year,
    wrapped,
    tone: "mentor",
  });
  return {
    ...wrapped,
    letter: {
      letter: letter.letter,
      wordCount: letter.wordCount,
      signOff: wrapped.letter.signOff,
      date: wrapped.letter.date,
    },
  };
}

export async function getPublicWrapped(
  slug: string
): Promise<YearWrappedData | null> {
  const profile = await prisma.publicProfile.findUnique({
    where: { wrappedSlug: slug },
    select: {
      userId: true,
      displayName: true,
      showDollarAmounts: true,
      isPublic: true,
    },
  });
  if (!profile || !profile.isPublic) return null;
  const year = new Date().getFullYear() - 1;
  const wrapped = await buildYearWrappedData({
    userId: profile.userId,
    year,
  });
  const letter = await generateLetterToSelf({
    userId: profile.userId,
    year,
    wrapped,
    tone: "mentor",
  });
  const safeLetter = profile.showDollarAmounts
    ? letter.letter
    : redactDollarAmounts(letter.letter);
  return {
    ...wrapped,
    displayName: profile.displayName,
    showDollarAmounts: profile.showDollarAmounts,
    overview: profile.showDollarAmounts
      ? wrapped.overview
      : {
          ...wrapped.overview,
          startingBalance: 0,
          endingBalance: 0,
          totalPnl: 0,
        },
    letter: {
      letter: safeLetter,
      wordCount: letter.wordCount,
      signOff: wrapped.letter.signOff,
      date: wrapped.letter.date,
    },
  };
}

function redactDollarAmounts(text: string): string {
  return text
    .replace(/\$[\d,]+(?:\.\d+)?/g, "—")
    .replace(/\bUSD\s[\d,]+(?:\.\d+)?/gi, "—");
}

export async function shareReport(input: {
  reportId: string;
  statKey: string;
  statValue: string;
  format: "IG_SQUARE" | "TWITTER" | "STORY";
}): Promise<{ id: string; imageUrl: string; shareCount: number }> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const report = await prisma.report.findFirst({
    where: { id: input.reportId, userId },
    select: { id: true },
  });
  if (!report) throw new Error("Report not found");
  const card = await prisma.sharedCard.create({
    data: {
      reportId: report.id,
      statKey: input.statKey,
      statValue: input.statValue,
      imageUrl: `/api/reports/share/${input.reportId}/${input.statKey}`,
      format: input.format,
    },
    select: { id: true, imageUrl: true, shareCount: true },
  });
  return card;
}

export async function enablePublicWrapped(
  input: WrappedShareInput
): Promise<{ handle: string; wrappedSlug: string; publicUrl: string }> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const slug = `wrapped-${input.year}-${userId.slice(-8)}`;
  const existing = await prisma.publicProfile.findUnique({
    where: { userId },
  });
  if (existing) {
    const updated = await prisma.publicProfile.update({
      where: { userId },
      data: {
        wrappedSlug: slug,
        isPublic: input.isPublic,
        handle: input.handle ?? existing.handle,
        displayName: input.displayName ?? existing.displayName,
        bio: input.bio ?? existing.bio,
        showDollarAmounts: input.showDollarAmounts,
      },
      select: { handle: true, wrappedSlug: true },
    });
    return {
      handle: updated.handle,
      wrappedSlug: updated.wrappedSlug ?? slug,
      publicUrl: `/reports/shared/${updated.wrappedSlug ?? slug}`,
    };
  }
  const handle =
    input.handle ?? `trader-${userId.slice(-6)}`;
  const created = await prisma.publicProfile.create({
    data: {
      userId,
      handle,
      displayName: input.displayName ?? "Trader",
      bio: input.bio ?? null,
      showDollarAmounts: input.showDollarAmounts,
      isPublic: input.isPublic,
      wrappedSlug: slug,
    },
    select: { handle: true, wrappedSlug: true },
  });
  return {
    handle: created.handle,
    wrappedSlug: created.wrappedSlug ?? slug,
    publicUrl: `/reports/shared/${created.wrappedSlug ?? slug}`,
  };
}

export async function quickGenerate(
  type: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY"
): Promise<{ report: ReportListItem }> {
  const session = await auth();
  ensureUserId(session?.user?.id);
  const { start, end } = dateRangeForType(type);
  const sections = defaultSectionsForType(type);
  return createReport({
    type,
    dateRangeStart: start,
    dateRangeEnd: end,
    sections,
  });
}

function computeNextRun(input: ScheduleInput): Date {
  const now = new Date();
  const next = new Date(now);
  next.setUTCHours(input.hour, 0, 0, 0);
  switch (input.cadence) {
    case "DAILY": {
      if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
      return next;
    }
    case "WEEKLY": {
      const dow = input.dayOfWeek ?? 0;
      const currentDow = next.getUTCDay();
      let diff = (dow - currentDow + 7) % 7;
      if (diff === 0 && next <= now) diff = 7;
      next.setUTCDate(next.getUTCDate() + diff);
      return next;
    }
    case "MONTHLY": {
      const dom = Math.min(input.dayOfMonth ?? 1, 28);
      next.setUTCDate(dom);
      if (next <= now) {
        next.setUTCMonth(next.getUTCMonth() + 1);
      }
      return next;
    }
    case "YEARLY": {
      next.setUTCMonth(0, 1);
      next.setUTCHours(input.hour, 0, 0, 0);
      if (next <= now) next.setUTCFullYear(next.getUTCFullYear() + 1);
      return next;
    }
    default:
      return next;
  }
}

export {
  defaultSectionsForType,
  dateRangeForType,
  generateReport,
  type GeneratedReportData,
  type YearWrappedData,
};
