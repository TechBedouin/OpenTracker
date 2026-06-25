"use client";

import * as React from "react";
import Link from "next/link";
import {
  Calendar,
  Eye,
  Image as ImageIcon,
  Sparkles,
  Star,
  Tag as TagIcon,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatBytes } from "@/lib/charts/image-utils";
import {
  PAIR_LABELS,
  SESSION_LABELS,
  DETECTION_COLORS,
  DETECTION_SHORT,
  type chartViewEnum,
} from "@/lib/validators/chart";
import type { z } from "zod";

type ViewMode = z.infer<typeof chartViewEnum>;

export interface ChartCardData {
  id: string;
  originalKey: string;
  thumbnailKey: string | null;
  mediumKey: string | null;
  width: number;
  height: number;
  fileSize: number;
  mimeType: string;
  blurhash: string | null;
  capturedAt: Date | string | null;
  uploadedAt: Date | string;
  detectedPair: string | null;
  detectedTimeframe: string | null;
  detectedSession: string | null;
  isAplus: boolean;
  aiAnalyzed: boolean;
  ocrText: string | null;
  notes: string | null;
  tags: Array<{
    id: string;
    name: string;
    color: string | null;
    category: string;
  }>;
  detections: Array<{ type: string; confidence: number }>;
  tradeLinks: Array<{ id: string }>;
  _count?: { detections: number; tradeLinks: number };
}

interface ChartCardProps {
  chart: ChartCardData;
  view: ViewMode;
  onDelete?: (id: string) => void;
  onAplusToggle?: (id: string, next: boolean) => void;
  className?: string;
}

function formatDate(value: Date | string | null): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatTime(value: Date | string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function aspectClass(width: number, height: number): string {
  const ratio = width / Math.max(height, 1);
  if (ratio > 1.7) return "aspect-[16/9]";
  if (ratio > 1.3) return "aspect-[4/3]";
  if (ratio > 0.9) return "aspect-square";
  if (ratio > 0.6) return "aspect-[3/4]";
  return "aspect-[2/3]";
}

export function ChartCard({
  chart,
  view,
  onDelete,
  onAplusToggle,
  className,
}: ChartCardProps) {
  const pair = chart.detectedPair
    ? PAIR_LABELS[chart.detectedPair as keyof typeof PAIR_LABELS]
    : null;
  const session = chart.detectedSession
    ? SESSION_LABELS[chart.detectedSession as keyof typeof SESSION_LABELS]
    : null;
  const topDetections = chart.detections.slice(0, 4);
  const aspect = aspectClass(chart.width, chart.height);
  const detectionCount = chart._count?.detections ?? chart.detections.length;
  const tradeCount = chart._count?.tradeLinks ?? chart.tradeLinks.length;

  if (view === "list") {
    return (
      <Link
        href={`/charts/${chart.id}`}
        className={cn(
          "group flex items-center gap-3 rounded-lg border border-white/[0.04] bg-zinc-950/40 px-3 py-2.5 transition-colors hover:border-white/10 hover:bg-zinc-900/50",
          className
        )}
      >
        <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-md border border-white/[0.06] bg-zinc-900/60">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={chart.thumbnailKey ?? chart.originalKey}
            alt={pair ?? "Chart"}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-sm font-semibold">
                {pair ?? "Untagged"}
              </p>
              {chart.detectedTimeframe ? (
                <Badge variant="outline" size="sm">
                  {chart.detectedTimeframe}
                </Badge>
              ) : null}
              {session ? (
                <Badge variant="outline" size="sm">
                  {session}
                </Badge>
              ) : null}
              {chart.isAplus ? (
                <Badge variant="grade-a" size="sm">
                  <Star className="h-2.5 w-2.5" aria-hidden /> A+
                </Badge>
              ) : null}
            </div>
            <p className="truncate text-[11px] text-muted-foreground">
              {formatTime(chart.capturedAt ?? chart.uploadedAt)} ·{" "}
              {formatBytes(chart.fileSize)} · {chart.width}×{chart.height}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {topDetections.slice(0, 2).map((d) => (
              <span
                key={`${chart.id}-${d.type}`}
                className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium"
                style={{
                  color: DETECTION_COLORS[d.type as keyof typeof DETECTION_COLORS],
                  borderColor: `${DETECTION_COLORS[d.type as keyof typeof DETECTION_COLORS] ?? "#94a3b8"}40`,
                }}
              >
                {DETECTION_SHORT[d.type as keyof typeof DETECTION_SHORT] ?? d.type}
              </span>
            ))}
            {tradeCount > 0 ? (
              <Badge variant="info" size="sm">
                <Link2 /> {tradeCount}
              </Badge>
            ) : null}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {onAplusToggle ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={chart.isAplus ? "Unmark A+" : "Mark A+"}
              onClick={(e) => {
                e.preventDefault();
                onAplusToggle(chart.id, !chart.isAplus);
              }}
            >
              <Star
                className={cn(
                  "h-3.5 w-3.5",
                  chart.isAplus && "fill-warning text-warning"
                )}
                aria-hidden
              />
            </Button>
          ) : null}
          <Button
            asChild
            variant="ghost"
            size="icon-sm"
            aria-label="Open chart"
          >
            <Link href={`/charts/${chart.id}`}>
              <Eye className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </Button>
        </div>
      </Link>
    );
  }

  if (view === "timeline") {
    return (
      <Link
        href={`/charts/${chart.id}`}
        className={cn(
          "group relative flex gap-3 rounded-2xl border border-white/[0.04] bg-zinc-950/40 p-3 transition-colors hover:border-white/10 hover:bg-zinc-900/50",
          className
        )}
      >
        <div className="flex w-16 shrink-0 flex-col items-center">
          <div className="font-numeric text-sm font-semibold tabular-nums">
            {chart.capturedAt
              ? new Date(chart.capturedAt).getDate()
              : new Date(chart.uploadedAt).getDate()}
          </div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {chart.capturedAt
              ? new Date(chart.capturedAt).toLocaleString("en-US", { month: "short" })
              : new Date(chart.uploadedAt).toLocaleString("en-US", { month: "short" })}
          </div>
        </div>
        <div className="flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-sm font-semibold">{pair ?? "Untagged"}</p>
            {chart.detectedTimeframe ? (
              <Badge variant="outline" size="sm">
                {chart.detectedTimeframe}
              </Badge>
            ) : null}
            {session ? (
              <Badge variant="outline" size="sm">
                {session}
              </Badge>
            ) : null}
            {chart.isAplus ? (
              <Badge variant="grade-a" size="sm">
                <Star className="h-2.5 w-2.5" aria-hidden /> A+
              </Badge>
            ) : null}
          </div>
          <div className="relative overflow-hidden rounded-md border border-white/[0.06]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={chart.mediumKey ?? chart.originalKey}
              alt={pair ?? "Chart"}
              className="h-32 w-full object-cover opacity-90 transition-opacity group-hover:opacity-100"
            />
            <div className="absolute right-2 top-2 flex flex-wrap items-center gap-1">
              {topDetections.slice(0, 2).map((d) => (
                <span
                  key={`tl-${chart.id}-${d.type}`}
                  className="rounded-md border border-white/10 bg-zinc-950/70 px-1.5 py-0.5 text-[10px] font-medium"
                  style={{
                    color: DETECTION_COLORS[d.type as keyof typeof DETECTION_COLORS],
                  }}
                >
                  {DETECTION_SHORT[d.type as keyof typeof DETECTION_SHORT] ?? d.type}
                </span>
              ))}
            </div>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={`/charts/${chart.id}`}
      className={cn(
        "group relative block overflow-hidden rounded-2xl border border-white/[0.06] bg-zinc-950/40 transition-all duration-base ease-out-quart hover:border-white/15 hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-black/30",
        view === "masonry" && "break-inside-avoid",
        className
      )}
    >
      <div
        className={cn(
          "relative w-full overflow-hidden bg-zinc-900/60",
          view === "masonry" ? aspect : "aspect-[4/3]"
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={chart.mediumKey ?? chart.originalKey}
          alt={pair ?? "Chart"}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-1.5 bg-gradient-to-b from-zinc-950/70 to-transparent p-2">
          <div className="flex flex-wrap items-center gap-1">
            {chart.isAplus ? (
              <Badge variant="grade-a" size="sm" className="shadow-lg shadow-black/30">
                <Star className="h-2.5 w-2.5" aria-hidden /> A+
              </Badge>
            ) : null}
            {chart.aiAnalyzed ? (
              <Badge variant="info" size="sm" className="shadow-lg shadow-black/30">
                <Sparkles className="h-2.5 w-2.5" aria-hidden /> AI
              </Badge>
            ) : null}
            {chart.detectedTimeframe ? (
              <Badge variant="glass" size="sm" className="shadow-lg shadow-black/30">
                {chart.detectedTimeframe}
              </Badge>
            ) : null}
          </div>
          <div className="flex items-center gap-1">
            {onAplusToggle ? (
              <button
                type="button"
                aria-label={chart.isAplus ? "Unmark A+" : "Mark A+"}
                onClick={(e) => {
                  e.preventDefault();
                  onAplusToggle(chart.id, !chart.isAplus);
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-zinc-950/70 text-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-zinc-900"
              >
                <Star
                  className={cn(
                    "h-3.5 w-3.5",
                    chart.isAplus && "fill-warning text-warning"
                  )}
                  aria-hidden
                />
              </button>
            ) : null}
            {onDelete ? (
              <button
                type="button"
                aria-label="Delete chart"
                onClick={(e) => {
                  e.preventDefault();
                  onDelete(chart.id);
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-zinc-950/70 text-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
              </button>
            ) : null}
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-1.5 bg-gradient-to-t from-zinc-950/85 to-transparent p-2">
          <div className="flex flex-wrap items-center gap-1">
            {topDetections.map((d) => (
              <span
                key={`${chart.id}-${d.type}`}
                className="rounded-md border border-white/10 bg-zinc-950/70 px-1.5 py-0.5 text-[10px] font-medium backdrop-blur"
                style={{
                  color: DETECTION_COLORS[d.type as keyof typeof DETECTION_COLORS],
                }}
              >
                {DETECTION_SHORT[d.type as keyof typeof DETECTION_SHORT] ?? d.type}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
            {tradeCount > 0 ? (
              <span className="inline-flex items-center gap-0.5 rounded-md bg-zinc-950/70 px-1.5 py-0.5 backdrop-blur">
                <Link2 /> {tradeCount}
              </span>
            ) : null}
            {detectionCount > 0 ? (
              <span className="rounded-md bg-zinc-950/70 px-1.5 py-0.5 backdrop-blur">
                {detectionCount} det
              </span>
            ) : null}
          </div>
        </div>
      </div>
      <div className="space-y-1 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-semibold">
            {pair ?? "Untagged chart"}
          </p>
          <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground">
            <Calendar className="h-3 w-3" aria-hidden />
            {formatDate(chart.capturedAt ?? chart.uploadedAt)}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {chart.tags.slice(0, 3).map((tag) => (
            <span
              key={tag.id}
              className="rounded-md border border-white/10 bg-white/[0.02] px-1.5 py-0.5 text-[10px] text-muted-foreground"
              style={
                tag.color
                  ? { borderColor: `${tag.color}40`, color: tag.color }
                  : undefined
              }
            >
              #{tag.name}
            </span>
          ))}
          {chart.tags.length > 3 ? (
            <span className="text-[10px] text-muted-foreground">
              +{chart.tags.length - 3}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}

function Link2() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-2.5 w-2.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

export { ImageIcon, TagIcon, Star };
