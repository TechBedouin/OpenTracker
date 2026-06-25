"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Loader2, Save, Sparkles, Target } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { CitationRow } from "@/components/coach/citation-chip";
import { gradeTrade, type GradeResult } from "@/lib/coach/trade-grader";
import type { Citation } from "@/lib/validators/coach";

export interface GradeTradeInput {
  id: string;
  pair: string;
  direction: string;
  setupId: string | null;
  setupName?: string;
  riskPct: number;
  rrPlanned: number | null;
  pnlR: number | null;
  confidenceEntry: number;
  emotionEntry: string | null;
  preFlightPassed: boolean;
  htfBias: string | null;
  whyITookThis: string | null;
  session: string | null;
  entryTime: string;
}

interface TradeGradingPanelProps {
  trade: GradeTradeInput;
  checkIns?: {
    pre?: {
      mood: number | null;
      energy: number | null;
      fomo: boolean;
      hesitation: boolean;
      dqs: number | null;
      gutFeel: number | null;
      confidence: number | null;
    } | null;
    post?: {
      mood: number | null;
      energy: number | null;
      fomo: boolean;
      hesitation: boolean;
      dqs: number | null;
      gutFeel: number | null;
      confidence: number | null;
    } | null;
  };
  setupRuleTexts?: string[];
  className?: string;
  onSaved?: () => void;
}

function letterVariant(letter: GradeResult["letter"]) {
  if (letter === "A_PLUS" || letter === "A") return "grade-a";
  if (letter === "B") return "grade-b";
  if (letter === "C") return "grade-c";
  return "grade-d";
}

function letterLabel(letter: GradeResult["letter"]): string {
  if (letter === "A_PLUS") return "A+";
  return letter;
}

export function TradeGradingPanel({
  trade,
  checkIns = {},
  setupRuleTexts,
  className,
  onSaved,
}: TradeGradingPanelProps) {
  const queryClient = useQueryClient();
  const result = React.useMemo(
    () => gradeTrade({ trade, checkIns, setupName: trade.setupName, setupRuleTexts }),
    [trade, checkIns, setupRuleTexts],
  );
  const [rationale, setRationale] = React.useState<string>(result.rationale);

  React.useEffect(() => {
    setRationale(result.rationale);
  }, [result]);

  const persist = useMutation({
    mutationFn: async (input: { tradeId: string; rationale: string; persist: boolean }) => {
      const res = await fetch("/api/coach/grade-trade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Could not save grade");
      }
      return (await res.json()) as { grade: { id: string } };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["coach", "grades"] });
      toast.success("Grade saved");
      onSaved?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const axes: Array<{ key: "plan" | "rr" | "emotion" | "execution"; label: string; score: number }> = [
    { key: "plan", label: "Plan", score: result.plan },
    { key: "rr", label: "R:R", score: result.rr },
    { key: "emotion", label: "Emotion", score: result.emotion },
    { key: "execution", label: "Execution", score: result.execution },
  ];

  const citations: Citation[] = result.deductions.map((d, i) => ({
    type: "stat",
    id: `${trade.id}-${d.axis}-${i}`,
    label: d.points.toString(),
    detail: d.reason,
  }));

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-zinc-950/60 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-info/10 text-2xl font-bold text-primary">
            {result.overall}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                Trade grade
              </p>
              <Badge variant={letterVariant(result.letter)}>{letterLabel(result.letter)}</Badge>
            </div>
            <p className="text-sm font-medium">
              {trade.pair} {trade.direction}
              <span className="ml-2 font-numeric text-xs text-muted-foreground">
                risk {trade.riskPct.toFixed(2)}%
                {trade.rrPlanned !== null ? ` · R:R ${trade.rrPlanned.toFixed(2)}` : ""}
              </span>
            </p>
          </div>
        </div>
        <Button
          size="sm"
          onClick={() => persist.mutate({ tradeId: trade.id, rationale, persist: true })}
          disabled={persist.isPending}
        >
          {persist.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <Save className="h-3.5 w-3.5" aria-hidden />
          )}
          Save grade
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {axes.map((axis) => (
          <div
            key={axis.key}
            className="rounded-xl border border-white/[0.06] bg-zinc-950/40 p-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {axis.label}
              </span>
              <span
                className={cn(
                  "font-numeric text-sm font-semibold tabular-nums",
                  axis.score >= 20 ? "text-emerald-400" : axis.score >= 12 ? "text-warning" : "text-destructive",
                )}
              >
                {axis.score}/25
              </span>
            </div>
            <Progress
              value={(axis.score / 25) * 100}
              variant={axis.score >= 20 ? "success" : axis.score >= 12 ? "warning" : "destructive"}
              className="mt-2"
            />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-warning" aria-hidden />
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Deductions ({result.deductions.length})
          </p>
        </div>
        {result.deductions.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No deductions. Clean trade.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {result.deductions.map((d, i) => (
              <li
                key={`${d.axis}-${i}`}
                className="flex items-start gap-2 rounded-md border border-white/[0.04] bg-white/[0.02] p-2 text-xs"
              >
                <span className="mt-0.5 inline-flex h-5 w-9 shrink-0 items-center justify-center rounded-md bg-destructive/15 font-numeric font-semibold text-destructive tabular-nums">
                  {d.points}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground">{d.reason}</p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">{d.citation}</p>
                </div>
                <Badge variant="outline" size="sm" className="shrink-0">
                  {d.axis}
                </Badge>
              </li>
            ))}
          </ul>
        )}
        {result.deductions.length > 0 ? (
          <CitationRow
            citations={citations}
            label="Cited inputs"
            className="mt-2 border-0 bg-transparent px-0 py-0"
          />
        ) : null}
      </div>

      {result.strengths.length > 0 ? (
        <div className="rounded-2xl border border-success/15 bg-success/5 p-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Strengths ({result.strengths.length})
            </p>
          </div>
          <ul className="mt-2 space-y-1.5">
            {result.strengths.map((s, i) => (
              <li
                key={i}
                className="flex items-start gap-2 rounded-md bg-white/[0.02] p-2 text-xs"
              >
                <Sparkles className="mt-0.5 h-3 w-3 text-success" aria-hidden />
                <div>
                  <p className="font-medium text-foreground">{s.description}</p>
                  <p className="text-[10px] text-muted-foreground">{s.citation}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Separator className="bg-white/[0.06]" />

      <div className="rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-4">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-primary" aria-hidden />
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Rationale
          </p>
        </div>
        <textarea
          value={rationale}
          onChange={(e) => setRationale(e.target.value)}
          className="mt-2 w-full resize-none rounded-md border border-white/[0.06] bg-zinc-950/60 px-3 py-2 text-xs text-foreground focus-visible:border-primary/40 focus-visible:outline-none"
          rows={3}
        />
      </div>
    </div>
  );
}
