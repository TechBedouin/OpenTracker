import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listCharts, getChartStats } from "@/lib/queries/charts";
import {
  chartFiltersSchema,
  chartUpdateSchema,
} from "@/lib/validators/chart";
import {
  generateBlurhash,
  getMimeTypeFromDataUrl,
} from "@/lib/charts/image-utils";
import { parseOcr, mergeParsedOcr } from "@/lib/charts/tradingview-ocr";
import {
  stubDetectFromOcr,
  buildDetectionCreateInput,
} from "@/lib/charts/detect-patterns";
import { Prisma } from "@prisma/client";

export const runtime = "nodejs";

const base64Regex = /^data:(image\/(?:png|jpe?g|webp));base64,([A-Za-z0-9+/=]+)$/;

const createFromUploadSchema = z.object({
  base64: z.string().regex(base64Regex, "Must be a base64 data URL"),
  filename: z.string().min(1).max(255),
  mimeType: z.string().regex(/^image\/(png|jpe?g|webp)$/i),
  fileSize: z.coerce.number().int().min(1).max(25 * 1024 * 1024),
  width: z.coerce.number().int().min(1).max(20000),
  height: z.coerce.number().int().min(1).max(20000),
  capturedAt: z.coerce.date().optional(),
  timezone: z.string().max(64).optional(),
  ocrText: z.string().max(8000).optional(),
  detectedPair: chartUpdateSchema.shape.detectedPair,
  detectedTimeframe: chartUpdateSchema.shape.detectedTimeframe,
  detectedSession: chartUpdateSchema.shape.detectedSession,
  notes: z.string().max(4000).optional(),
  isAplus: z.boolean().optional(),
  tagIds: z.array(z.string().min(1)).max(50).optional(),
  collectionIds: z.array(z.string().min(1)).max(20).optional(),
});

const bulkOperationSchema = z.object({
  operation: z.enum([
    "tag_add",
    "tag_remove",
    "set_aplus",
    "archive",
    "unarchive",
    "trash",
    "restore",
    "delete",
  ]),
  chartIds: z.array(z.string().min(1)).min(1).max(200),
  tagId: z.string().min(1).optional(),
  isAplus: z.boolean().optional(),
});

function toMultiValue(searchParams: URLSearchParams, key: string): string[] {
  const values = searchParams.getAll(key);
  if (values.length > 0) return values;
  const single = searchParams.get(key);
  return single ? [single] : [];
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const params: Record<string, string | string[]> = {};
  for (const [key, value] of url.searchParams.entries()) {
    const existing = params[key];
    if (existing === undefined) {
      params[key] = value;
    } else if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      params[key] = [existing, value];
    }
  }
  for (const key of [
    "pair",
    "timeframe",
    "session",
    "tagIds",
    "pattern",
  ]) {
    const values = toMultiValue(url.searchParams, key);
    if (values.length > 0) params[key] = values;
  }
  const parsed = chartFiltersSchema.safeParse(params);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid filter parameters", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const [data, stats] = await Promise.all([
      listCharts(parsed.data),
      getChartStats(),
    ]);
    return NextResponse.json({ ...data, stats });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  if (!json || typeof json !== "object") {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const body = json as Record<string, unknown>;
  if (body.operation && Array.isArray(body.chartIds)) {
    return runBulkOperation(body);
  }
  return createFromUpload(body);
}

async function createFromUpload(body: Record<string, unknown>) {
  const parsed = createFromUploadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid upload data", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const data = parsed.data;
  const dataMime = getMimeTypeFromDataUrl(data.base64);
  if (!dataMime || !/^image\/(png|jpe?g|webp)$/i.test(dataMime)) {
    return NextResponse.json(
      { error: "Unsupported image format" },
      { status: 400 }
    );
  }
  try {
    const parsedOcr = parseOcr(data.ocrText ?? "");
    const merged = mergeParsedOcr(parsedOcr, {
      detectedPair: data.detectedPair ?? null,
      detectedTimeframe: data.detectedTimeframe ?? null,
      detectedSession: data.detectedSession ?? null,
    });
    const detections = stubDetectFromOcr(parsedOcr.ocrText);
    const blurhash = generateBlurhash(data.width, data.height);

    const screenshot = await prisma.screenshot.create({
      data: {
        userId: (await auth())?.user?.id ?? "",
        originalKey: data.base64,
        thumbnailKey: data.base64,
        mediumKey: data.base64,
        blurhash,
        width: data.width,
        height: data.height,
        fileSize: data.fileSize,
        mimeType: data.mimeType,
        capturedAt: data.capturedAt ?? new Date(),
        timezone: data.timezone ?? null,
        ocrText: parsedOcr.ocrText || null,
        detectedPair: merged.detectedPair,
        detectedTimeframe: merged.detectedTimeframe,
        detectedSession: merged.detectedSession,
        aiAnalyzed: detections.length > 0,
        aiAnalyzedAt: detections.length > 0 ? new Date() : null,
        aiModel: detections.length > 0 ? "stub-ocr-v1" : null,
        aiRawResponse:
          detections.length > 0
            ? ({ stubDetections: detections } as object)
            : undefined,
        notes: data.notes ?? null,
        isAplus: data.isAplus ?? false,
        tags:
          data.tagIds && data.tagIds.length > 0
            ? { connect: data.tagIds.map((id) => ({ id })) }
            : undefined,
        collections:
          data.collectionIds && data.collectionIds.length > 0
            ? { connect: data.collectionIds.map((id) => ({ id })) }
            : undefined,
      },
      select: { id: true },
    });

    if (detections.length > 0) {
      await prisma.patternDetection.createMany({
        data: buildDetectionCreateInput(detections, screenshot.id),
      });
    }

    return NextResponse.json(
      {
        screenshot: { id: screenshot.id, detectionsCount: detections.length },
      },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function runBulkOperation(body: Record<string, unknown>) {
  const parsed = bulkOperationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bulk operation", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const { operation, chartIds, tagId, isAplus } = parsed.data;
  try {
    const owned = await prisma.screenshot.findMany({
      where: { id: { in: chartIds }, userId },
      select: { id: true },
    });
    const ownedIds = owned.map((c) => c.id);
    if (ownedIds.length === 0) {
      return NextResponse.json(
        { error: "No matching charts found" },
        { status: 404 }
      );
    }
    let affected = 0;
    switch (operation) {
      case "tag_add": {
        if (!tagId) {
          return NextResponse.json(
            { error: "tagId is required" },
            { status: 400 }
          );
        }
        const tagOwned = await prisma.tag.findFirst({
          where: { id: tagId, userId },
          select: { id: true },
        });
        if (!tagOwned) {
          return NextResponse.json(
            { error: "Tag not found" },
            { status: 404 }
          );
        }
        const result = await prisma.$executeRaw`
          INSERT INTO "_ScreenshotTags" ("A", "B")
          SELECT c.id::text, ${tagId}::text
          FROM "Screenshot" c
          WHERE c."id" IN (${Prisma.join(ownedIds)})
            AND c."userId" = ${userId}
          ON CONFLICT DO NOTHING
        `;
        affected = Number(result);
        break;
      }
      case "tag_remove": {
        if (!tagId) {
          return NextResponse.json(
            { error: "tagId is required" },
            { status: 400 }
          );
        }
        const result = await prisma.$executeRaw`
          DELETE FROM "_ScreenshotTags"
          WHERE "A" IN (${Prisma.join(ownedIds)})
            AND "B" = ${tagId}
        `;
        affected = Number(result);
        break;
      }
      case "set_aplus": {
        const result = await prisma.screenshot.updateMany({
          where: { id: { in: ownedIds }, userId },
          data: { isAplus: Boolean(isAplus) },
        });
        affected = result.count;
        break;
      }
      case "archive": {
        const result = await prisma.screenshot.updateMany({
          where: { id: { in: ownedIds }, userId },
          data: { isArchived: true },
        });
        affected = result.count;
        break;
      }
      case "unarchive": {
        const result = await prisma.screenshot.updateMany({
          where: { id: { in: ownedIds }, userId },
          data: { isArchived: false },
        });
        affected = result.count;
        break;
      }
      case "trash": {
        const result = await prisma.screenshot.updateMany({
          where: { id: { in: ownedIds }, userId },
          data: { isTrashed: true, trashedAt: new Date() },
        });
        affected = result.count;
        break;
      }
      case "restore": {
        const result = await prisma.screenshot.updateMany({
          where: { id: { in: ownedIds }, userId },
          data: { isTrashed: false, trashedAt: null },
        });
        affected = result.count;
        break;
      }
      case "delete": {
        const result = await prisma.screenshot.deleteMany({
          where: { id: { in: ownedIds }, userId },
        });
        affected = result.count;
        break;
      }
    }
    return NextResponse.json({ operation, affected, requested: chartIds.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
