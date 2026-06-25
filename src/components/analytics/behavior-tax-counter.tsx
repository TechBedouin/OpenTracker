"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Brain, Skull } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { AnimatedNumber } from "@/components/motion/counter";
import { cn, formatCurrency } from "@/lib/utils";
import type { BehaviorTaxReport } from "@/lib/analytics/behavior-tax";
import { behaviorTaxSeverity } from "@/lib/analytics/currencies";

interface BehaviorTaxCounterProps {
  report: BehaviorTaxReport;
  currency: string;
  isLoading?: boolean;
}

export function BehaviorTaxCounter({
  report,
  currency,
  isLoading,
}: BehaviorTaxCounterProps) {
  const severity = behaviorTaxSeverity(report.totalCost);
  const toneClass = {
    safe: "text-success",
    warning: "text-warning",
    danger: "text-destructive",
  }[severity.tone];

  if (isLoading) {
    return (
      <Card variant="glass" className="overflow-hidden">
        <CardHeader>
          <Skeleton className="h-4 w-40" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card variant="glass" className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-destructive/15 to-transparent"
        aria-hidden
      />
      <CardHeader className="relative flex flex-row items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Brain className="h-3.5 w-3.5" aria-hidden />
            Behavior Tax
          </p>
          <CardTitle className="mt-1 flex items-baseline gap-2">
            <AnimatedNumber
              value={report.totalCost}
              format="currency"
              currency={currency}
              className={cn("text-4xl font-semibold tracking-tight", toneClass)}
            />
            <span className="text-xs uppercase tracking-wider text-muted-foreground">
              lost to behavioral errors
            </span>
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Last {report.windowDays} days · {report.totalEvents} events ·{" "}
            {report.flaggedTradeCount} trade
            {report.flaggedTradeCount === 1 ? "" : "s"} flagged
          </p>
        </div>
        <Badge
          variant={
            severity.tone === "danger"
              ? "destructive"
              : severity.tone === "warning"
                ? "warning"
                : "success"
          }
          size="sm"
        >
          {severity.label}
        </Badge>
      </CardHeader>
      <CardContent className="relative space-y-3">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {report.buckets.slice(0, 6).map((b) => {
            const max = report.buckets[0]?.totalCost ?? 0;
            const pct = max > 0 ? (b.totalCost / max) * 100 : 0;
            return (
              <div
                key={b.type}
                className="rounded-lg border border-white/[0.06] bg-zinc-950/40 p-3"
              >
                <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Skull className="h-3 w-3" aria-hidden />
                    {b.label}
                  </span>
                  <span>{b.count}</span>
                </div>
                <p className="mt-1 font-numeric text-base font-semibold tabular-nums text-destructive">
                  {formatCurrency(b.totalCost, currency)}
                </p>
                <Progress
                  value={pct}
                  variant="destructive"
                  size="sm"
                  className="mt-2"
                />
              </div>
            );
          })}
        </div>
        {report.buckets.length === 0 ? (
          <p className="rounded-md border border-success/30 bg-success/5 px-3 py-2 text-xs text-success">
            <AlertTriangle className="mr-1 inline h-3 w-3" />
            No behavioral events recorded in the last {report.windowDays} days. The
            discipline is paying.
          </p>
        ) : null}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {report.asPercentOfTotal > 0
              ? `${report.asPercentOfTotal.toFixed(0)}% of net P&L`
              : "Net P&L still in the green"}
          </span>
          {report.topOffenders[0] ? (
            <Button asChild variant="ghost" size="sm">
              <Link href={`/trades/${report.topOffenders[0].tradeId}`}>
                See worst offender
                <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
