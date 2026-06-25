"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Calendar,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Link2,
  Pencil,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatCurrency } from "@/lib/utils";
import { formatBytes } from "@/lib/charts/image-utils";
import { AnnotationCanvas, annotationFromPayload } from "@/components/charts/annotation-canvas";
import { PatternDetectionsOverlay } from "@/components/charts/pattern-detections-overlay";
import { AiAnalysisPanel, type DetectionItem } from "@/components/charts/ai-analysis-panel";
import { TagSelector, type TagOption } from "@/components/charts/tag-selector";
import { TradeLinkModal } from "@/components/charts/trade-link-modal";
import {
  PAIR_LABELS,
  SESSION_LABELS,
  ROLE_LABELS,
  DETECTION_COLORS,
  DETECTION_SHORT,
  type screenshotRoleEnum,
  type detectionTypeEnum,
} from "@/lib/validators/chart";
import type { z } from "zod";

type ScreenshotRole = z.infer<typeof screenshotRoleEnum>;
type DetectionType = z.infer<typeof detectionTypeEnum>;

export interface ChartDetailProps {
  chart: {
    id: string;
    userId: string;
    originalKey: string;
    thumbnailKey: string | null;
    mediumKey: string | null;
    blurhash: string | null;
    width: number;
    height: number;
    fileSize: number;
    mimeType: string;
    capturedAt: Date | string | null;
    uploadedAt: Date | string;
    ocrText: string | null;
    detectedPair: string | null;
    detectedTimeframe: string | null;
    detectedSession: string | null;
    aiAnalyzed: boolean;
    aiAnalyzedAt: Date | string | null;
    aiModel: string | null;
    notes: string | null;
    isAplus: boolean;
    isArchived: boolean;
    isTrashed: boolean;
    annotations: unknown;
    annotationsVersion: number;
    tags: Array<{
      id: string;
      name: string;
      slug: string;
      color: string | null;
      category: string;
    }>;
    detections: DetectionItem[];
    tradeLinks: Array<{
      id: string;
      role: string;
      order: number;
      trade: {
        id: string;
        pair: string;
        direction: "LONG" | "SHORT";
        entryTime: Date | string;
        pnl: string | null;
        pnlR: string | null;
        status: string;
      };
    }>;
  };
  canEdit: boolean;
  availableTags: TagOption[];
  currency?: string;
}

function formatTime(value: Date | string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatPnl(value: string | null): number {
  if (!value) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function ChartDetail({
  chart,
  canEdit,
  availableTags,
  currency = "USD",
}: ChartDetailProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [tagIds, setTagIds] = React.useState<string[]>(chart.tags.map((t) => t.id));
  const [notes, setNotes] = React.useState(chart.notes ?? "");
  const [showDetections, setShowDetections] = React.useState(true);
  const [linkOpen, setLinkOpen] = React.useState(false);
  const [tab, setTab] = React.useState<"annotate" | "info">("annotate");

  const initialDoc = React.useMemo(
    () => annotationFromPayload(chart.annotations),
    [chart.annotations]
  );

  const aplusMutation = useMutation({
    mutationFn: async (next: boolean) => {
      const res = await fetch(`/api/charts/${chart.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAplus: next }),
      });
      if (!res.ok) {
        throw new Error("Could not update");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success(chart.isAplus ? "A+ removed" : "Marked A+");
      router.refresh();
    },
  });

  const tagsMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await fetch(`/api/charts/${chart.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tagIds: ids }),
      });
      if (!res.ok) {
        throw new Error("Could not update tags");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("Tags updated");
      void queryClient.invalidateQueries({ queryKey: ["chart", chart.id] });
      router.refresh();
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Tag update failed";
      toast.error(message);
    },
  });

  const notesMutation = useMutation({
    mutationFn: async (value: string) => {
      const res = await fetch(`/api/charts/${chart.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: value }),
      });
      if (!res.ok) {
        throw new Error("Could not save notes");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("Notes saved");
      router.refresh();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/charts/${chart.id}`, { method: "DELETE" });
      if (!res.ok) {
        throw new Error("Could not delete");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("Chart deleted");
      router.push("/charts");
    },
  });

  const pair = chart.detectedPair
    ? PAIR_LABELS[chart.detectedPair as keyof typeof PAIR_LABELS]
    : null;
  const session = chart.detectedSession
    ? SESSION_LABELS[chart.detectedSession as keyof typeof SESSION_LABELS]
    : null;

  const detectionsForOverlay = chart.detections.map((d) => ({
    id: d.id,
    type: d.type as DetectionType,
    bbox: d.bbox as { x: number; y: number; w: number; h: number },
    confidence: d.confidence,
    accepted: d.accepted,
    rejected: d.rejected,
  }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/charts">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> All charts
          </Link>
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          {canEdit ? (
            <>
              <Button
                type="button"
                variant={chart.isAplus ? "warning" : "outline"}
                size="sm"
                onClick={() => aplusMutation.mutate(!chart.isAplus)}
                disabled={aplusMutation.isPending}
              >
                <Star
                  className={cn(
                    "h-3.5 w-3.5",
                    chart.isAplus && "fill-warning-foreground"
                  )}
                  aria-hidden
                />
                {chart.isAplus ? "A+ Set" : "Mark A+"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLinkOpen(true)}
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden /> Link to trade
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => {
                  if (window.confirm("Delete this chart permanently?")) {
                    deleteMutation.mutate();
                  }
                }}
                disabled={deleteMutation.isPending}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
              </Button>
            </>
          ) : null}
        </div>
      </div>

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Chart Vault
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            {pair ?? "Untitled chart"}
            {chart.detectedTimeframe ? (
              <span className="ml-2 text-base text-muted-foreground">
                {chart.detectedTimeframe}
              </span>
            ) : null}
            {chart.isAplus ? (
              <Badge variant="grade-a" size="sm" className="ml-2">
                <Star className="h-3 w-3" aria-hidden /> A+
              </Badge>
            ) : null}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="h-3.5 w-3.5" aria-hidden />
            {chart.capturedAt
              ? formatTime(chart.capturedAt)
              : formatTime(chart.uploadedAt)}
            {session ? <span>· {session}</span> : null}
            <span>
              · {chart.width}×{chart.height} · {formatBytes(chart.fileSize)}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant={showDetections ? "default" : "outline"}
            size="sm"
            onClick={() => setShowDetections((s) => !s)}
            aria-pressed={showDetections}
          >
            {showDetections ? (
              <Eye className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <EyeOff className="h-3.5 w-3.5" aria-hidden />
            )}
            Detections
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-zinc-950/60">
            <div className="relative">
              <AnnotationCanvas
                imageUrl={chart.originalKey}
                width={chart.width}
                height={chart.height}
                initialDocument={initialDoc}
                readOnly={!canEdit}
                onSave={async (doc) => {
                  const res = await fetch(`/api/charts/${chart.id}/annotate`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      annotations: doc,
                      annotationsVersion: 1,
                    }),
                  });
                  if (!res.ok) {
                    throw new Error("Could not save annotations");
                  }
                  toast.success("Annotations saved");
                  router.refresh();
                }}
              />
              <PatternDetectionsOverlay
                detections={detectionsForOverlay}
                visible={showDetections}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-3">
            <div className="mb-3 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTab("annotate")}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  tab === "annotate"
                    ? "bg-white/[0.06] text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Pencil className="mr-1.5 inline h-3.5 w-3.5" aria-hidden />
                Annotations
              </button>
              <button
                type="button"
                onClick={() => setTab("info")}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  tab === "info"
                    ? "bg-white/[0.06] text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <ImageIcon className="mr-1.5 inline h-3.5 w-3.5" aria-hidden />
                Notes
              </button>
            </div>
            {tab === "info" ? (
              <div className="space-y-3">
                <label
                  htmlFor="notes"
                  className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  Your notes
                </label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="What did you see? Why did you take this trade? What will you do differently?"
                  rows={6}
                  disabled={!canEdit}
                />
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    disabled={
                      !canEdit ||
                      notesMutation.isPending ||
                      notes === (chart.notes ?? "")
                    }
                    onClick={() => notesMutation.mutate(notes)}
                  >
                    {notesMutation.isPending ? "Saving…" : "Save notes"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>
                  Use the toolbar to draw rectangles, arrows, trend lines, freehand
                  pen, and text. Press Ctrl/⌘+Z to undo, Del to remove the selected
                  shape, and Esc to switch back to the selection tool.
                </p>
                <p className="text-[11px]">
                  {initialDoc.shapes.length} shape
                  {initialDoc.shapes.length === 1 ? "" : "s"} on this chart
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <AiAnalysisPanel
            screenshotId={chart.id}
            aiAnalyzed={chart.aiAnalyzed}
            aiAnalyzedAt={chart.aiAnalyzedAt}
            aiModel={chart.aiModel}
            ocrText={chart.ocrText}
            detectedPair={chart.detectedPair}
            detectedTimeframe={chart.detectedTimeframe}
            detectedSession={chart.detectedSession}
            detections={chart.detections}
            onUpdate={() => router.refresh()}
          />

          <div className="rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Tags</h3>
              <span className="text-[10px] text-muted-foreground">
                {tagIds.length} applied
              </span>
            </div>
            <TagSelector
              available={availableTags}
              selected={tagIds}
              onChange={(ids) => {
                setTagIds(ids);
                tagsMutation.mutate(ids);
              }}
              placeholder="Search tags…"
              disabled={!canEdit}
            />
          </div>

          {chart.tradeLinks.length > 0 ? (
            <div className="rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-4">
              <h3 className="mb-2 text-sm font-semibold">Linked trades</h3>
              <ul className="space-y-1.5">
                {chart.tradeLinks.map((link) => {
                  const pnl = formatPnl(link.trade.pnl);
                  const isWinner = pnl > 0;
                  const isLoser = pnl < 0;
                  return (
                    <li
                      key={link.id}
                      className="rounded-md border border-white/10 bg-white/[0.02] p-2"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <Link
                            href={`/trades/${link.trade.id}`}
                            className="text-sm font-semibold hover:text-primary"
                          >
                            {link.trade.pair}
                          </Link>
                          <p className="text-[10px] text-muted-foreground">
                            {formatTime(link.trade.entryTime)}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "text-xs font-numeric tabular-nums",
                            isWinner
                              ? "text-emerald-400"
                              : isLoser
                              ? "text-destructive"
                              : "text-muted-foreground"
                          )}
                        >
                          {formatCurrency(pnl, currency)}
                        </span>
                      </div>
                      <Badge variant="outline" size="sm" className="mt-1.5">
                        {ROLE_LABELS[link.role as ScreenshotRole] ?? link.role}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {chart.detections.length > 0 ? (
            <div className="rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-4">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <Sparkles className="h-3.5 w-3.5" aria-hidden /> Detections
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {chart.detections.map((d) => (
                  <span
                    key={d.id}
                    className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.02] px-1.5 py-0.5 text-[10px]"
                    style={{
                      borderColor: `${DETECTION_COLORS[d.type]}40`,
                      color: DETECTION_COLORS[d.type],
                    }}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ background: DETECTION_COLORS[d.type] }}
                      aria-hidden
                    />
                    {DETECTION_SHORT[d.type as DetectionType] ?? d.type} ·{" "}
                    {(d.confidence * 100).toFixed(0)}%
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {canEdit ? (
        <TradeLinkModal
          screenshotId={chart.id}
          open={linkOpen}
          onOpenChange={setLinkOpen}
          currency={currency}
        />
      ) : null}
    </div>
  );
}

export function ChartDetailSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-9 w-32" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px]">
        <Skeleton className="h-[480px] w-full" />
        <Skeleton className="h-[480px] w-full" />
      </div>
    </div>
  );
}
