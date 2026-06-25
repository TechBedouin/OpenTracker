"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, ExternalLink, Eye, Flame, Lightbulb } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCurrency } from "@/lib/utils";
import type { BehavioralInsightsReport } from "@/lib/queries/analytics";
import type { CoinFlipResult } from "@/lib/analytics/coin-flip";

interface BehavioralInsightsPanelProps {
  report: BehavioralInsightsReport;
  coinFlips: Array<CoinFlipResult & { setupTag: string }>;
  currency: string;
  isLoading?: boolean;
}

const TYPE_LABEL: Record<string, string> = {
  REVENGE_TRADE: "Revenge Trade",
  OVERTRADE: "Overtrading",
  FOMO_ENTRY: "FOMO Entry",
  HOPE_TRADE: "Hope Trade",
  REVENGE_AFTER_WIN: "Revenge After Win",
  POST_LOSS_AGGRESSION: "Post-Loss Aggression",
  OTHER: "Other",
};

function severityTone(severity: number): "info" | "warning" | "destructive" {
  if (severity >= 4) return "destructive";
  if (severity >= 3) return "warning";
  return "info";
}

export function BehavioralInsightsPanel({
  report,
  coinFlips,
  currency,
  isLoading,
}: BehavioralInsightsPanelProps) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  const flaggedSetups = coinFlips.filter((c) => c.isRandom && c.total >= 20);
  const isEmpty =
    report.events.length === 0 && report.inferred.buckets.length === 0;

  if (isEmpty && flaggedSetups.length === 0) {
    return (
      <Card variant="glass" className="border-dashed">
        <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
          <Lightbulb className="h-8 w-8 text-primary" aria-hidden />
          <h3 className="text-base font-semibold text-foreground">
            No behavioral red flags yet
          </h3>
          <p className="max-w-md text-sm text-muted-foreground">
            Log a few more trades (and use pre-trade check-ins) for the engine to
            surface revenge, FOMO, and hope patterns.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {report.events.slice(0, 6).map((event) => {
        const tone = severityTone(event.severity);
        return (
          <Card
            key={event.id}
            variant="glass"
            className={cn(
              "border-l-2",
              tone === "destructive" && "border-l-destructive",
              tone === "warning" && "border-l-warning",
              tone === "info" && "border-l-info"
            )}
          >
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={tone} size="sm">
                      {TYPE_LABEL[event.type] ?? event.type}
                    </Badge>
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Severity {event.severity}/5
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(event.detectedAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="text-sm text-foreground">{event.explanation}</p>
                </div>
                <div className="text-right">
                  <p className="font-numeric text-sm font-semibold tabular-nums text-destructive">
                    {formatCurrency(event.costEst, currency)}
                  </p>
                  {event.tradeId ? (
                    <Button asChild variant="ghost" size="sm" className="mt-1 h-7 px-2">
                      <Link href={`/trades/${event.tradeId}`}>
                        <Eye className="h-3 w-3" aria-hidden />
                        Trade
                        <ExternalLink className="h-3 w-3" aria-hidden />
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}

      {report.inferred.buckets.slice(0, 4).map((b) => (
        <Card
          key={`inferred-${b.type}`}
          variant="outline"
          className="border-dashed border-white/[0.08]"
        >
          <CardContent className="flex items-center gap-3 p-3">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-warning/15 text-warning">
              <Flame className="h-4 w-4" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">
                {b.label} inferred
              </p>
              <p className="text-xs text-muted-foreground">
                {b.count} possible instances ·{" "}
                {formatCurrency(b.totalCost, currency)} estimated cost
              </p>
            </div>
            <Badge variant="warning" size="sm">
              Inferred
            </Badge>
          </CardContent>
        </Card>
      ))}

      {flaggedSetups.length > 0 ? (
        <Card variant="glass" className="border-l-2 border-l-warning">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <AlertCircle className="h-4 w-4 text-warning" aria-hidden />
              Setups indistinguishable from a coin flip
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {flaggedSetups.slice(0, 4).map((cf) => (
              <div
                key={cf.setupTag}
                className="flex items-center justify-between rounded-md border border-white/[0.04] bg-zinc-950/40 px-3 py-2 text-xs"
              >
                <span className="font-medium text-foreground">{cf.setupTag}</span>
                <span className="font-numeric tabular-nums text-muted-foreground">
                  {cf.wins}/{cf.total} = {cf.winRate.toFixed(1)}% · p=
                  {cf.pValue.toFixed(3)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
