"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ShieldCheck, TrendingDown, TrendingUp } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { AnimatedNumber } from "@/components/motion/counter";
import { cn, formatCurrency } from "@/lib/utils";
import { PAIR_LABELS } from "@/lib/validators/trade";
import type { RegretReport } from "@/lib/analytics/regret";
import type { pairEnum } from "@/lib/validators/trade";

interface RegretAnalysisProps {
  report: RegretReport;
  currency: string;
  isLoading?: boolean;
}

function severityTone(
  s: "PRISTINE" | "GIVEN_BACK" | "LEFT_ON_TABLE" | "AVOIDED_LOSS" | "NEUTRAL"
): "info" | "warning" | "destructive" | "success" {
  if (s === "GIVEN_BACK" || s === "LEFT_ON_TABLE") return "destructive";
  if (s === "AVOIDED_LOSS") return "warning";
  if (s === "PRISTINE") return "success";
  return "info";
}

export function RegretAnalysis({ report, currency, isLoading }: RegretAnalysisProps) {
  if (isLoading) {
    return (
      <Card variant="glass">
        <CardHeader>
          <Skeleton className="h-4 w-40" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (report.items.length === 0) {
    return (
      <Card variant="glass">
        <CardHeader>
          <CardTitle>Regret Analysis</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No closed trades yet to grade against post-close price action.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card variant="glass">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>Regret Analysis</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Trades ranked by post-close price action. "Given back" = winners that
            retraced. "Left on table" = closed trades that continued. "Avoided
            loss" = disciplined losers.
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Net regret
          </p>
          <AnimatedNumber
            value={report.netRegretDollars}
            format="currency"
            currency={currency}
            className={cn(
              "text-xl font-semibold tracking-tight",
              report.netRegretDollars <= 0 ? "text-success" : "text-destructive"
            )}
          />
          <p className="text-[10px] text-muted-foreground">
            Avoided {formatCurrency(report.totalAvoidedLossDollars, currency)} of
            loss
          </p>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-3 mb-3">
          <Stat
            label="Given back"
            value={formatCurrency(report.totalGivenBackDollars, currency)}
            tone="destructive"
            icon={<ArrowDownRight className="h-3.5 w-3.5" />}
          />
          <Stat
            label="Left on table"
            value={formatCurrency(report.totalLeftOnTableDollars, currency)}
            tone="destructive"
            icon={<ArrowDownRight className="h-3.5 w-3.5" />}
          />
          <Stat
            label="Avoided loss"
            value={formatCurrency(report.totalAvoidedLossDollars, currency)}
            tone="success"
            icon={<ShieldCheck className="h-3.5 w-3.5" />}
          />
        </div>
        <div className="space-y-1.5">
          {report.items.slice(0, 8).map((item) => {
            const pairLabel =
              PAIR_LABELS[item.pair as (typeof pairEnum.options)[number]] ?? item.pair;
            const tone = severityTone(item.severity);
            const isRegretful = item.givenBackDollars + item.leftOnTableDollars > 0;
            return (
              <div
                key={item.tradeId}
                className="flex items-center gap-2 rounded-md border border-white/[0.04] bg-zinc-950/40 px-3 py-2 text-xs"
              >
                <Badge variant={tone} size="sm">
                  {item.severity.replace(/_/g, " ")}
                </Badge>
                <span className="font-medium text-foreground">
                  {pairLabel} ·{" "}
                  {item.direction === "LONG" ? (
                    <TrendingUp className="inline h-3 w-3 text-success" />
                  ) : (
                    <TrendingDown className="inline h-3 w-3 text-destructive" />
                  )}
                </span>
                <span className="font-numeric tabular-nums text-muted-foreground">
                  R {item.rMultiple >= 0 ? "+" : ""}
                  {item.rMultiple.toFixed(2)}
                </span>
                <span
                  className={cn(
                    "ml-auto font-numeric font-semibold tabular-nums",
                    isRegretful ? "text-destructive" : "text-success"
                  )}
                >
                  {isRegretful ? "−" : "+"}
                  {formatCurrency(
                    Math.abs(item.givenBackDollars + item.leftOnTableDollars - item.avoidedLossDollars),
                    currency
                  )}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {(item.holdMinutes ?? 0).toFixed(0)}m
                </span>
                <Button asChild variant="ghost" size="icon-sm" aria-label="View trade">
                  <Link href={`/trades/${item.tradeId}`}>
                    <ArrowUpRight className="h-3 w-3" aria-hidden />
                  </Link>
                </Button>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function Stat({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: string;
  tone: "success" | "destructive" | "info";
  icon: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-white/[0.06] bg-zinc-950/40 p-3",
        tone === "success" && "border-success/30",
        tone === "destructive" && "border-destructive/30",
        tone === "info" && "border-info/30"
      )}
    >
      <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
        {icon}
        {label}
      </div>
      <p
        className={cn(
          "mt-0.5 font-numeric text-sm font-semibold tabular-nums",
          tone === "success" && "text-success",
          tone === "destructive" && "text-destructive",
          tone === "info" && "text-info"
        )}
      >
        {value}
      </p>
    </div>
  );
}
