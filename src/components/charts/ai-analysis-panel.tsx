"use client";

import * as React from "react";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  DETECTION_COLORS,
  DETECTION_LABELS,
  type detectionTypeEnum,
} from "@/lib/validators/chart";
import type { z } from "zod";

type DetectionType = z.infer<typeof detectionTypeEnum>;

export interface DetectionItem {
  id: string;
  type: DetectionType;
  confidence: number;
  priceLevel: string | null;
  timeframe: string | null;
  accepted: boolean;
  rejected: boolean;
  bbox: unknown;
}

interface AiAnalysisPanelProps {
  screenshotId: string;
  aiAnalyzed: boolean;
  aiAnalyzedAt: Date | string | null;
  aiModel: string | null;
  ocrText: string | null;
  detectedPair: string | null;
  detectedTimeframe: string | null;
  detectedSession: string | null;
  detections: DetectionItem[];
  onUpdate?: () => void;
}

function formatTime(value: Date | string | null): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function confidenceLabel(value: number): string {
  if (value >= 0.85) return "High";
  if (value >= 0.6) return "Medium";
  return "Low";
}

function confidenceVariant(value: number): "success" | "info" | "warning" {
  if (value >= 0.85) return "success";
  if (value >= 0.6) return "info";
  return "warning";
}

export function AiAnalysisPanel({
  screenshotId,
  aiAnalyzed,
  aiAnalyzedAt,
  aiModel,
  ocrText,
  detectedPair,
  detectedTimeframe,
  detectedSession,
  detections,
  onUpdate,
}: AiAnalysisPanelProps) {
  const queryClient = useQueryClient();
  const [local, setLocal] = React.useState<DetectionItem[]>(detections);

  React.useEffect(() => {
    setLocal(detections);
  }, [detections]);

  const analyzeMutation = useMutation({
    mutationFn: async (force: boolean) => {
      const res = await fetch("/api/charts/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ screenshotId, force }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(err?.error ?? "Analysis failed");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("Analysis complete");
      void queryClient.invalidateQueries({ queryKey: ["chart", screenshotId] });
      onUpdate?.();
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Analysis failed";
      toast.error(message);
    },
  });

  const detectedTypes = local
    .filter((d) => !d.rejected)
    .map((d) => d.type);
  const accepted = local.filter((d) => d.accepted).length;
  const rejected = local.filter((d) => d.rejected).length;
  const total = local.length;

  function decide(id: string, kind: "accept" | "reject") {
    setLocal((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              accepted: kind === "accept",
              rejected: kind === "reject",
            }
          : d
      )
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" aria-hidden />
            <h3 className="text-sm font-semibold">AI Vision</h3>
          </div>
          <p className="text-[11px] text-muted-foreground">
            {aiAnalyzed
              ? `Analyzed ${formatTime(aiAnalyzedAt)} · ${aiModel ?? "stub-ocr-v1"}`
              : "Not analyzed yet"}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={analyzeMutation.isPending}
          onClick={() => analyzeMutation.mutate(true)}
        >
          {analyzeMutation.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
          )}
          {aiAnalyzed ? "Re-analyze" : "Analyze"}
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-2 text-xs">
        <div className="rounded-md border border-white/10 bg-white/[0.02] p-2">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Pair
          </p>
          <p className="font-numeric font-semibold">{detectedPair ?? "—"}</p>
        </div>
        <div className="rounded-md border border-white/10 bg-white/[0.02] p-2">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Timeframe
          </p>
          <p className="font-numeric font-semibold">{detectedTimeframe ?? "—"}</p>
        </div>
        <div className="rounded-md border border-white/10 bg-white/[0.02] p-2">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Session
          </p>
          <p className="font-numeric font-semibold">{detectedSession ?? "—"}</p>
        </div>
      </div>

      <div>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Detections ({total})
        </p>
        {local.length === 0 ? (
          <p className="rounded-md border border-dashed border-white/[0.08] p-3 text-center text-xs text-muted-foreground">
            No detections yet. Click Analyze.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {local.map((d) => (
              <li
                key={d.id}
                className="flex items-center justify-between gap-2 rounded-md border border-white/[0.06] bg-white/[0.02] p-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: DETECTION_COLORS[d.type] }}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">
                      {DETECTION_LABELS[d.type]}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {d.timeframe ? `${d.timeframe} · ` : ""}
                      {d.priceLevel ?? ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge variant={confidenceVariant(d.confidence)} size="sm">
                    {(d.confidence * 100).toFixed(0)}% {confidenceLabel(d.confidence)}
                  </Badge>
                  {d.accepted ? (
                    <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-400">
                      Accepted
                    </span>
                  ) : d.rejected ? (
                    <span className="rounded-md bg-destructive/15 px-1.5 py-0.5 text-[10px] text-destructive">
                      Rejected
                    </span>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Accept detection"
                        onClick={() => decide(d.id, "accept")}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 transition-colors hover:bg-emerald-500/20"
                      >
                        <Check className="h-3 w-3" aria-hidden />
                      </button>
                      <button
                        type="button"
                        aria-label="Reject detection"
                        onClick={() => decide(d.id, "reject")}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-destructive/40 bg-destructive/10 text-destructive transition-colors hover:bg-destructive/20"
                      >
                        <X className="h-3 w-3" aria-hidden />
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {total > 0 ? (
          <p className="mt-2 text-[11px] text-muted-foreground">
            {accepted} accepted · {rejected} rejected · {total - accepted - rejected}{" "}
            pending
          </p>
        ) : null}
      </div>

      {ocrText ? (
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            OCR
          </p>
          <p className="line-clamp-4 rounded-md border border-white/10 bg-white/[0.02] p-2 font-mono text-[10px] text-muted-foreground">
            {ocrText}
          </p>
        </div>
      ) : null}
      {detectedTypes.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {detectedTypes.map((t) => (
            <span
              key={t}
              className={cn(
                "rounded-md border px-1.5 py-0.5 text-[10px] font-medium"
              )}
              style={{
                borderColor: `${DETECTION_COLORS[t]}40`,
                color: DETECTION_COLORS[t],
                background: `${DETECTION_COLORS[t]}10`,
              }}
            >
              {t}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
