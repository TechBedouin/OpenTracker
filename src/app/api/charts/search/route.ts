import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  buildPrismaWhereFromQuery,
  rankCandidates,
  type SearchCandidate,
} from "@/lib/charts/semantic-search";
import { searchQuerySchema } from "@/lib/validators/chart";

export const runtime = "nodejs";

function toMultiValue(
  searchParams: URLSearchParams,
  key: string
): string[] {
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
  for (const key of ["pair", "pattern", "tagIds"]) {
    const values = toMultiValue(url.searchParams, key);
    if (values.length > 0) params[key] = values;
  }
  const parsed = searchQuerySchema.safeParse(params);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid search query", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const { q, minConfidence, take } = parsed.data;
  try {
    const baseWhere = buildPrismaWhereFromQuery(q);
    const tagFilter = parsed.data.tagIds && parsed.data.tagIds.length > 0
      ? { tags: { some: { id: { in: parsed.data.tagIds } } } }
      : {};
    const patternFilter = parsed.data.pattern && parsed.data.pattern.length > 0
      ? { detections: { some: { type: { in: parsed.data.pattern } } } }
      : {};
    const confidenceFilter =
      typeof minConfidence === "number"
        ? { detections: { some: { confidence: { gte: minConfidence } } } }
        : {};

    const where = {
      userId: session.user.id,
      isArchived: false,
      isTrashed: false,
      ...baseWhere,
      ...tagFilter,
      ...patternFilter,
      ...confidenceFilter,
    };

    const charts = await prisma.screenshot.findMany({
      where,
      take: take ? Math.min(200, take * 4) : 200,
      orderBy: { capturedAt: "desc" },
      include: {
        tags: { select: { name: true, category: true } },
        detections: {
          select: { type: true, accepted: true, confidence: true },
        },
        tradeLinks: {
          select: { trade: { select: { pnl: true } } },
        },
      },
    });

    const candidates: SearchCandidate[] = charts.map((c) => ({
      id: c.id,
      context: {
        ocrText: c.ocrText,
        notes: c.notes,
        detectedPair: c.detectedPair,
        detectedTimeframe: c.detectedTimeframe,
        detectedSession: c.detectedSession,
        tags: c.tags,
        detections: c.detections,
        isAplus: c.isAplus,
        tradePnls: c.tradeLinks
          .map((t) => (t.trade.pnl ? Number(t.trade.pnl.toString()) : 0))
          .filter((p) => p !== 0),
      },
    }));

    const ranked = rankCandidates(q, candidates);
    const limit = take ?? 50;
    const top = ranked.slice(0, limit);
    const byId = new Map(charts.map((c) => [c.id, c]));
    const results = top.map((hit) => {
      const chart = byId.get(hit.id);
      return {
        ...hit,
        chart: chart
          ? {
              id: chart.id,
              originalKey: chart.originalKey,
              thumbnailKey: chart.thumbnailKey,
              mediumKey: chart.mediumKey,
              width: chart.width,
              height: chart.height,
              blurhash: chart.blurhash,
              detectedPair: chart.detectedPair,
              detectedTimeframe: chart.detectedTimeframe,
              detectedSession: chart.detectedSession,
              capturedAt: chart.capturedAt,
              isAplus: chart.isAplus,
              tags: chart.tags,
              detections: chart.detections,
            }
          : null,
      };
    });
    return NextResponse.json({ query: q, count: results.length, results });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
