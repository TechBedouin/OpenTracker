import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { auth } from "@/lib/auth";
import type { ChartFilters } from "@/lib/validators/chart";

const CHART_INCLUDE = {
  detections: {
    select: {
      id: true,
      type: true,
      bbox: true,
      priceLevel: true,
      timeframe: true,
      confidence: true,
      accepted: true,
      rejected: true,
    },
  },
  tags: {
    select: {
      id: true,
      name: true,
      slug: true,
      color: true,
      category: true,
    },
  },
  tradeLinks: {
    include: {
      trade: {
        select: {
          id: true,
          pair: true,
          direction: true,
          entryTime: true,
          pnl: true,
          pnlR: true,
          status: true,
        },
      },
    },
    orderBy: { order: "asc" as const },
  },
  collections: {
    select: { id: true, name: true },
  },
} satisfies Prisma.ScreenshotInclude;

export type ChartWithRelations = Prisma.ScreenshotGetPayload<{
  include: typeof CHART_INCLUDE;
}>;

function ensureUserId(userId: string | undefined): string {
  if (!userId) throw new Error("Unauthorized");
  return userId;
}

function buildWhere(filters: ChartFilters): Prisma.ScreenshotWhereInput {
  const where: Prisma.ScreenshotWhereInput = {};
  if (filters.pair && filters.pair.length > 0) {
    where.detectedPair = { in: filters.pair };
  }
  if (filters.timeframe && filters.timeframe.length > 0) {
    where.detectedTimeframe = { in: filters.timeframe };
  }
  if (filters.session && filters.session.length > 0) {
    where.detectedSession = { in: filters.session };
  }
  if (filters.tagIds && filters.tagIds.length > 0) {
    where.tags = { some: { id: { in: filters.tagIds } } };
  }
  if (filters.pattern && filters.pattern.length > 0) {
    where.detections = { some: { type: { in: filters.pattern } } };
  }
  if (typeof filters.isAplus === "boolean") where.isAplus = filters.isAplus;
  if (typeof filters.isArchived === "boolean") {
    where.isArchived = filters.isArchived;
  } else {
    where.isArchived = false;
  }
  if (typeof filters.isTrashed === "boolean") {
    where.isTrashed = filters.isTrashed;
  } else {
    where.isTrashed = false;
  }
  if (typeof filters.aiAnalyzed === "boolean") {
    where.aiAnalyzed = filters.aiAnalyzed;
  }
  if (typeof filters.hasTrades === "boolean") {
    where.tradeLinks = filters.hasTrades
      ? { some: {} }
      : { none: {} };
  }
  if (filters.dateFrom || filters.dateTo) {
    where.capturedAt = {
      ...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
      ...(filters.dateTo ? { lte: filters.dateTo } : {}),
    };
  }
  if (filters.search && filters.search.length > 0) {
    const search = filters.search;
    where.OR = [
      { ocrText: { contains: search, mode: "insensitive" } },
      { notes: { contains: search, mode: "insensitive" } },
      { detectedPair: { contains: search, mode: "insensitive" } },
    ];
  }
  if (filters.collectionId) {
    where.collections = { some: { id: filters.collectionId } };
  }
  return where;
}

function buildOrderBy(filters: ChartFilters): Prisma.ScreenshotOrderByWithRelationInput {
  switch (filters.sort) {
    case "capturedAt:asc":
      return { capturedAt: "asc" };
    case "uploadedAt:desc":
      return { uploadedAt: "desc" };
    case "uploadedAt:asc":
      return { uploadedAt: "asc" };
    case "confidence:desc":
      return { aiAnalyzedAt: "desc" };
    case "confidence:asc":
      return { aiAnalyzedAt: "asc" };
    case "capturedAt:desc":
    default:
      return { capturedAt: "desc" };
  }
}

export async function listCharts(filters: ChartFilters = {}) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const where: Prisma.ScreenshotWhereInput = {
    userId,
    ...buildWhere(filters),
  };
  const orderBy = buildOrderBy(filters);
  const take = filters.take ?? 60;
  const skip = filters.skip ?? 0;

  const [charts, total] = await Promise.all([
    prisma.screenshot.findMany({
      where,
      include: CHART_INCLUDE,
      orderBy,
      take,
      skip,
    }),
    prisma.screenshot.count({ where }),
  ]);

  return { charts, total };
}

export async function getChart(id: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.screenshot.findFirst({
    where: { id, userId },
    include: CHART_INCLUDE,
  });
}

export async function listCollections() {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.collection.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      description: true,
      isSmart: true,
      _count: { select: { screenshots: true } },
    },
  });
}

export async function getCollection(id: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.collection.findFirst({
    where: { id, userId },
    include: {
      _count: { select: { screenshots: true } },
    },
  });
}

export async function listTags(category?: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const where: Prisma.TagWhereInput = { userId };
  if (category) where.category = category as Prisma.EnumTagCategoryFilter;
  return prisma.tag.findMany({
    where,
    orderBy: [{ category: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      color: true,
      category: true,
      parentId: true,
      _count: { select: { screenshots: true } },
    },
  });
}

export async function listRecentUploads(limit = 6) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.screenshot.findMany({
    where: { userId, isArchived: false, isTrashed: false },
    orderBy: { uploadedAt: "desc" },
    take: limit,
    include: {
      tags: { select: { id: true, name: true, color: true, category: true } },
      _count: { select: { detections: true, tradeLinks: true } },
    },
  });
}

export async function listAplusCharts(limit = 12) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.screenshot.findMany({
    where: { userId, isAplus: true, isArchived: false, isTrashed: false },
    orderBy: { capturedAt: "desc" },
    take: limit,
    include: {
      tags: { select: { id: true, name: true, color: true, category: true } },
      detections: { select: { type: true, confidence: true } },
    },
  });
}

export async function listTradeLinkedCharts(limit = 12) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const links = await prisma.tradeScreenshot.findMany({
    where: { trade: { userId } },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      trade: {
        select: { id: true, pair: true, direction: true, entryTime: true, pnl: true },
      },
      screenshot: {
        select: {
          id: true,
          originalKey: true,
          thumbnailKey: true,
          mediumKey: true,
          width: true,
          height: true,
          blurhash: true,
          detectedPair: true,
          detectedTimeframe: true,
          capturedAt: true,
        },
      },
    },
  });
  return links;
}

export async function getChartStats() {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const [total, aplus, untagged, analyzed, trash, archived] = await Promise.all([
    prisma.screenshot.count({
      where: { userId, isArchived: false, isTrashed: false },
    }),
    prisma.screenshot.count({
      where: { userId, isAplus: true, isArchived: false, isTrashed: false },
    }),
    prisma.screenshot.count({
      where: {
        userId,
        isArchived: false,
        isTrashed: false,
        tags: { none: {} },
      },
    }),
    prisma.screenshot.count({
      where: { userId, aiAnalyzed: true, isArchived: false, isTrashed: false },
    }),
    prisma.screenshot.count({ where: { userId, isTrashed: true } }),
    prisma.screenshot.count({ where: { userId, isArchived: true } }),
  ]);
  return { total, aplus, untagged, analyzed, trash, archived };
}

export async function listDetections(screenshotId: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const screenshot = await prisma.screenshot.findFirst({
    where: { id: screenshotId, userId },
    select: { id: true },
  });
  if (!screenshot) throw new Error("Chart not found");
  return prisma.patternDetection.findMany({
    where: { screenshotId },
    orderBy: { confidence: "desc" },
  });
}

export async function getQuizPool(limit = 20) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.screenshot.findMany({
    where: {
      userId,
      isArchived: false,
      isTrashed: false,
      aiAnalyzed: true,
      detections: { some: {} },
    },
    take: limit,
    orderBy: { capturedAt: "desc" },
    include: {
      detections: { select: { type: true, confidence: true } },
    },
  });
}
