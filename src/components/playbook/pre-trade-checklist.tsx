"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ListChecks,
  Loader2,
  Send,
  ShieldAlert,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { SetupAdherenceRing } from "@/components/playbook/setup-adherence-ring";
import { SetupChecklist } from "@/components/playbook/setup-checklist";
import { ChecklistEvaluator } from "@/components/playbook/checklist-evaluator";
import {
  evaluateChecklist,
  type ChecklistItemLike,
  type ChecklistResponses,
} from "@/lib/playbook/checklist";
import type { DriftState } from "@/lib/playbook/drift";
import { cn } from "@/lib/utils";

interface ChecklistPageProps {
  setupId: string;
  setup: {
    id: string;
    name: string;
    market: string;
    session: string | null;
    htfTimeframe: string | null;
    ltfTimeframe: string | null;
    rrTarget: number | null;
    currentVersion: number;
    drift: { driftState: DriftState; message: string };
    recentTrades: number;
  };
  items: ChecklistItemLike[];
  tradeId: string | null;
}

interface DevilPoint {
  text: string;
  acknowledged: boolean;
}

export function PreTradeChecklistClient({
  setupId,
  setup,
  items,
  tradeId,
}: ChecklistPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [responses, setResponses] = React.useState<ChecklistResponses>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [tradeContext, setTradeContext] = React.useState({
    instrument: setup.market,
    direction: "LONG" as "LONG" | "SHORT",
    lotSize: "0.1",
    riskR: "1",
  });
  const [devils, setDevils] = React.useState<DevilPoint[]>(() => buildDevils(setup));
  const [expandedDevil, setExpandedDevil] = React.useState(false);

  const evaluation = React.useMemo(
    () => evaluateChecklist({ items, responses }),
    [items, responses]
  );

  const allRequired = items
    .filter((i) => i.required)
    .every((item) => {
      const r = responses[item.id];
      if (item.type === "YES_NO") return r === true;
      if (item.type === "SCALE_1_5") return typeof r === "number" && r >= 4;
      if (item.type === "NOTE") return typeof r === "string" && r.trim().length > 0;
      return false;
    });

  const tradeContextValid =
    tradeContext.instrument.trim().length >= 3 &&
    Number(tradeContext.lotSize) > 0 &&
    Number(tradeContext.riskR) > 0;

  const devilsAllAcknowledged = devils.every((d) => d.acknowledged);
  const canSubmit = allRequired && tradeContextValid && devilsAllAcknowledged;

  async function submit() {
    if (!canSubmit) {
      toast.error("Address all required items and acknowledge the devil's advocate first");
      return;
    }
    if (!tradeId) {
      toast.error("Trade context required. Open this from the new trade form.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch(`/api/playbook/${setupId}/checklist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tradeId,
          responses,
          devilsAdvocate: {
            points: devils,
            acknowledgedAt: new Date().toISOString(),
          },
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        const message =
          (body && typeof body === "object" && "error" in body
            ? String((body as { error: unknown }).error)
            : null) ?? "Failed to submit checklist";
        toast.error(message);
        return;
      }
      const result = (await response.json()) as { score: number };
      toast.success(`Checklist submitted — adherence ${result.score}%`);
      router.push(`/trades/${tradeId}`);
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2"
        onClick={() => router.back()}
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </Button>
      <Card variant="glass">
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                Pre-trade checklist
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">
                {setup.name}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <Badge variant="glass" size="sm">
                  {setup.market}
                </Badge>
                {setup.htfTimeframe && setup.ltfTimeframe ? (
                  <Badge variant="outline" size="sm">
                    {setup.htfTimeframe} → {setup.ltfTimeframe}
                  </Badge>
                ) : null}
                <Badge variant="glass" size="sm">
                  v{setup.currentVersion}
                </Badge>
                {setup.recentTrades > 0 ? (
                  <span>{setup.recentTrades} recent trade{setup.recentTrades === 1 ? "" : "s"}</span>
                ) : null}
              </div>
            </div>
            <SetupAdherenceRing
              score={evaluation.score}
              size={84}
              strokeWidth={7}
              label="Adherence"
            />
          </div>
          {setup.drift.driftState !== "HEALTHY" ? (
            <Alert
              variant={
                setup.drift.driftState === "BROKEN" ? "destructive" : "warning"
              }
            >
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Drift detected</AlertTitle>
              <AlertDescription>{setup.drift.message}</AlertDescription>
            </Alert>
          ) : null}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Weighted progress</span>
              <span>
                {evaluation.passedWeight} / {evaluation.totalWeight}
              </span>
            </div>
            <Progress
              value={
                evaluation.totalWeight > 0
                  ? (evaluation.passedWeight / evaluation.totalWeight) * 100
                  : 0
              }
              size="sm"
              variant="gradient"
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <ChecklistEvaluator items={items} responses={responses} />
          <SetupChecklist
            items={items}
            initialResponses={responses}
            showLiveScore={false}
            onChange={(state) => setResponses(state.responses)}
          />
        </div>
        <aside className="space-y-3 lg:sticky lg:top-4 lg:self-start">
          <Card variant="glass">
            <CardContent className="space-y-3 p-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Trade context
              </h3>
              <div className="space-y-2">
                <ContextField
                  label="Instrument"
                  value={tradeContext.instrument}
                  onChange={(value) =>
                    setTradeContext((prev) => ({ ...prev, instrument: value }))
                  }
                />
                <ContextField
                  label="Direction"
                  value={tradeContext.direction}
                  onChange={(value) =>
                    setTradeContext((prev) => ({
                      ...prev,
                      direction: value === "SHORT" ? "SHORT" : "LONG",
                    }))
                  }
                  options={["LONG", "SHORT"]}
                />
                <ContextField
                  label="Lot size"
                  value={tradeContext.lotSize}
                  onChange={(value) =>
                    setTradeContext((prev) => ({ ...prev, lotSize: value }))
                  }
                  type="number"
                />
                <ContextField
                  label="Risk (R)"
                  value={tradeContext.riskR}
                  onChange={(value) =>
                    setTradeContext((prev) => ({ ...prev, riskR: value }))
                  }
                  type="number"
                />
              </div>
              {!tradeId ? (
                <Alert variant="warning">
                  <ShieldAlert className="h-4 w-4" />
                  <AlertTitle>No trade linked</AlertTitle>
                  <AlertDescription>
                    Open this page from the trade form to attach the checklist
                    to a specific trade. You can still complete the checklist
                    for practice.
                  </AlertDescription>
                </Alert>
              ) : null}
            </CardContent>
          </Card>

          <Card variant="glass">
            <CardContent className="space-y-3 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Devil's advocate
                </h3>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setExpandedDevil((prev) => !prev)}
                >
                  {expandedDevil ? "Hide" : "Show"}
                </Button>
              </div>
              {expandedDevil ? (
                <ul className="space-y-2">
                  {devils.map((point, idx) => (
                    <li
                      key={idx}
                      className={cn(
                        "rounded-md border p-2 text-xs",
                        point.acknowledged
                          ? "border-success/30 bg-success/5 text-success"
                          : "border-destructive/30 bg-destructive/5 text-destructive"
                      )}
                    >
                      <div className="flex items-start gap-2">
                        <span className="mt-0.5">•</span>
                        <span className="flex-1">{point.text}</span>
                        <button
                          type="button"
                          className="text-[10px] uppercase tracking-wider underline-offset-2 hover:underline"
                          onClick={() =>
                            setDevils((prev) =>
                              prev.map((p, i) =>
                                i === idx
                                  ? { ...p, acknowledged: !p.acknowledged }
                                  : p
                              )
                            )
                          }
                        >
                          {point.acknowledged ? "Dismissed" : "Acknowledge"}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">
                  AI will surface the case for sitting out. Dismiss each point
                  explicitly to proceed.
                </p>
              )}
              {!devilsAllAcknowledged ? (
                <p className="text-[10px] uppercase tracking-wider text-warning">
                  Acknowledge all points to enable submission
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Button
            onClick={submit}
            disabled={!canSubmit || submitting}
            size="lg"
            className="w-full"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Confirm &amp; enter trade
          </Button>
          {!allRequired ? (
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              <X className="mr-1 inline h-3 w-3" />
              Address all required items
            </p>
          ) : (
            <p className="text-[10px] uppercase tracking-wider text-success">
              <CheckCircle2 className="mr-1 inline h-3 w-3" /> Process quality
              locked in
            </p>
          )}
          <Separator />
          <p className="text-[10px] text-muted-foreground">
            <ListChecks className="mr-1 inline h-3 w-3" />
            Losing while following rules is celebrated more than winning while
            breaking them.
          </p>
          <span className="hidden">
            {searchParams.toString()}
          </span>
        </aside>
      </div>
    </div>
  );
}

function ContextField({
  label,
  value,
  onChange,
  type = "text",
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "number";
  options?: string[];
}) {
  if (options && options.length > 0) {
    return (
      <div className="space-y-1">
        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </label>
        <div className="flex gap-1.5">
          {options.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onChange(option)}
              className={cn(
                "flex-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                value === option
                  ? "border-primary/40 bg-primary/15 text-primary"
                  : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-1">
      <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="flex h-8 w-full rounded-md border border-white/[0.06] bg-zinc-950/60 px-2 text-xs text-foreground focus-visible:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      />
    </div>
  );
}

function buildDevils(setup: {
  name: string;
  market: string;
  recentTrades: number;
  drift: { driftState: DriftState; message: string };
}): DevilPoint[] {
  const points: DevilPoint[] = [
    {
      text: `Why ${setup.market} and not a higher-quality setup? State the reason in one sentence.`,
      acknowledged: false,
    },
    {
      text: "Are you rested, focused, and not chasing a loss from earlier today?",
      acknowledged: false,
    },
  ];
  if (setup.drift.driftState !== "HEALTHY") {
    points.push({
      text: `Drift is ${setup.drift.driftState}. ${setup.drift.message}`,
      acknowledged: false,
    });
  }
  return points;
}


