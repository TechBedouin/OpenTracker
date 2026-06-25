import Link from "next/link";
import { Sparkles, Upload, Image as ImageIcon, BookOpen, Star } from "lucide-react";
import { revalidatePath } from "next/cache";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass";
import {
  listCharts,
  listCollections,
  listTags,
  getChartStats,
} from "@/lib/queries/charts";
import { chartFiltersSchema, type ChartFilters } from "@/lib/validators/chart";
import { ChartGallery } from "@/components/charts/chart-gallery";
import { ChartFiltersBar } from "@/components/charts/chart-filters";
import { ChartEmpty } from "@/components/charts/chart-empty";
import { CollectionsSidebar } from "@/components/charts/collections-sidebar";
import { ChartSearchBar } from "@/components/charts/chart-search";
import type { TagOption } from "@/components/charts/tag-selector";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Record<string, string | string[] | undefined>;
}

function parseFilters(params: PageProps["searchParams"]): ChartFilters {
  const filters: ChartFilters = {};
  const get = (key: string): string | undefined => {
    const v = params[key];
    return typeof v === "string" ? v : undefined;
  };
  const getAll = (key: string): string[] => {
    const v = params[key];
    if (Array.isArray(v)) return v;
    if (typeof v === "string") return [v];
    return [];
  };
  const pair = getAll("pair");
  if (pair.length > 0) {
    const result = chartFiltersSchema.shape.pair.safeParse(pair);
    if (result.success) filters.pair = result.data;
  }
  const timeframe = getAll("timeframe");
  if (timeframe.length > 0) {
    const result = chartFiltersSchema.shape.timeframe.safeParse(timeframe);
    if (result.success) filters.timeframe = result.data;
  }
  const session = getAll("session");
  if (session.length > 0) {
    const result = chartFiltersSchema.shape.session.safeParse(session);
    if (result.success) filters.session = result.data;
  }
  const pattern = getAll("pattern");
  if (pattern.length > 0) {
    const result = chartFiltersSchema.shape.pattern.safeParse(pattern);
    if (result.success) filters.pattern = result.data;
  }
  const tagIds = getAll("tagIds");
  if (tagIds.length > 0) filters.tagIds = tagIds;
  const aplus = get("isAplus");
  if (aplus === "true") filters.isAplus = true;
  const archived = get("isArchived");
  if (archived === "true") filters.isArchived = true;
  const trashed = get("isTrashed");
  if (trashed === "true") filters.isTrashed = true;
  const ai = get("aiAnalyzed");
  if (ai === "true") filters.aiAnalyzed = true;
  const hasTrades = get("hasTrades");
  if (hasTrades === "true") filters.hasTrades = true;
  const dateFrom = get("dateFrom");
  if (dateFrom) {
    const d = new Date(dateFrom);
    if (!Number.isNaN(d.getTime())) filters.dateFrom = d;
  }
  const dateTo = get("dateTo");
  if (dateTo) {
    const d = new Date(dateTo);
    if (!Number.isNaN(d.getTime())) filters.dateTo = d;
  }
  const search = get("search");
  if (search) filters.search = search;
  const sort = get("sort");
  if (sort) {
    const result = chartFiltersSchema.shape.sort.safeParse(sort);
    if (result.success) filters.sort = result.data;
  }
  const view = get("view");
  if (view) {
    const result = chartFiltersSchema.shape.view.safeParse(view);
    if (result.success) filters.view = result.data;
  }
  const collectionId = get("collectionId");
  if (collectionId) filters.collectionId = collectionId;
  return filters;
}

export default async function ChartsPage({ searchParams }: PageProps) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return null;
  }
  const filters = parseFilters(searchParams);
  const search = filters.search ?? "";

  const [list, collections, tags, stats] = await Promise.all([
    listCharts(filters),
    listCollections(),
    listTags(),
    getChartStats(),
  ]);

  const tagOptions: TagOption[] = tags.map((t) => ({
    id: t.id,
    name: t.name,
    slug: t.slug,
    color: t.color,
    category: t.category,
  }));

  const hasActiveFilters = Object.entries(filters).some(
    ([key, value]) =>
      key !== "view" &&
      key !== "sort" &&
      value !== undefined &&
      value !== null &&
      value !== "" &&
      !(Array.isArray(value) && value.length === 0)
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Chart Vault
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Your visual trading memory
          </h1>
          <p className="text-sm text-muted-foreground">
            {stats.total} chart{stats.total === 1 ? "" : "s"} · {stats.aplus} A+ ·{" "}
            {stats.analyzed} AI analyzed · {stats.untagged} untagged
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild>
            <Link href="/charts/upload">
              <Upload className="h-4 w-4" aria-hidden /> Upload
            </Link>
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GlassCard interactive glow="blue" className="p-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-primary/15 text-primary">
              <ImageIcon className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                Total
              </p>
              <p className="font-numeric text-2xl font-semibold tabular-nums">
                {stats.total}
              </p>
            </div>
          </div>
        </GlassCard>
        <GlassCard interactive glow="emerald" className="p-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-400">
              <Star className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                A+ Setups
              </p>
              <p className="font-numeric text-2xl font-semibold tabular-nums">
                {stats.aplus}
              </p>
            </div>
          </div>
        </GlassCard>
        <GlassCard interactive glow="blue" className="p-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-info/15 text-info">
              <Sparkles className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                AI Analyzed
              </p>
              <p className="font-numeric text-2xl font-semibold tabular-nums">
                {stats.analyzed}
              </p>
            </div>
          </div>
        </GlassCard>
        <GlassCard interactive glow="crimson" className="p-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-warning/15 text-warning">
              <BookOpen className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                Untagged
              </p>
              <p className="font-numeric text-2xl font-semibold tabular-nums">
                {stats.untagged}
              </p>
            </div>
          </div>
        </GlassCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_240px]">
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-3">
            <ChartSearchBar value={search} />
            <p className="mt-2 text-[11px] text-muted-foreground">
              Search runs on OCR text, notes, and detected pair. Use the filters
              below for structured queries.
            </p>
          </div>

          <ChartFiltersBar initialFilters={filters} tagOptions={tagOptions} />

          {list.charts.length === 0 ? (
            <ChartEmpty
              hasFilters={hasActiveFilters}
              isFirstTime={stats.total === 0}
            />
          ) : (
            <ChartGallery
              initialFilters={filters}
              initialData={{
                charts: list.charts.map((c) => ({
                  id: c.id,
                  originalKey: c.originalKey,
                  thumbnailKey: c.thumbnailKey,
                  mediumKey: c.mediumKey,
                  width: c.width,
                  height: c.height,
                  fileSize: c.fileSize,
                  mimeType: c.mimeType,
                  blurhash: c.blurhash,
                  capturedAt: c.capturedAt,
                  uploadedAt: c.uploadedAt,
                  detectedPair: c.detectedPair,
                  detectedTimeframe: c.detectedTimeframe,
                  detectedSession: c.detectedSession,
                  isAplus: c.isAplus,
                  aiAnalyzed: c.aiAnalyzed,
                  ocrText: c.ocrText,
                  notes: c.notes,
                  tags: c.tags,
                  detections: c.detections.map((d) => ({
                    type: d.type,
                    confidence: d.confidence,
                  })),
                  tradeLinks: c.tradeLinks,
                  _count: {
                    detections: c.detections.length,
                    tradeLinks: c.tradeLinks.length,
                  },
                })),
                total: list.total,
                stats,
              }}
              onCreateCollectionNamed={async (name, ids) => {
                "use server";
                const session = await auth();
                const userId = session?.user?.id;
                if (!userId) return;
                await prisma.collection.create({
                  data: {
                    userId,
                    name,
                    screenshots: {
                      connect: ids.map((id) => ({ id })),
                    },
                  },
                });
                revalidatePath("/charts");
              }}
            />
          )}
        </div>
        <CollectionsSidebar
          collections={collections}
          activeId={filters.collectionId}
        />
      </div>
    </div>
  );
}
