"use client";

import * as React from "react";
import {
  Activity,
  Flame,
  Snowflake,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { StatCard, StatLabel, StatNumber } from "@/components/ui/stat";
import { cn, formatPercent } from "@/lib/utils";
import { SetupAdherenceRing } from "@/components/playbook/setup-adherence-ring";
import { driftColor, driftLabel } from "@/lib/playbook/drift";
import type { SetupPerformanceKpis } from "@/lib/playbook/performance";
import type { DriftState } from "@/lib/playbook/drift";

interface SetupPerformanceProps {
  kpis: SetupPerformanceKpis;
  drift: {
    driftState: DriftState;
    confidence: number;
    pValue: number;
    dropMagnitude: number;
    message: string;
  };
  baseline: { n: number; winRate: number; avgR: number };
  recent: { n: number; winRate: number; trades: number };
  className?: string;
}

function formatR(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}R`;
}

function formatLastTrade(value: Date | null): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(value);
}

export function SetupPerformanceView({
  kpis,
  drift,
  baseline,
  recent,
  className,
}: SetupPerformanceProps) {
  const driftState = drift.driftState;
  const adherenceBand =
    kpis.adherenceAvg >= 80
      ? { label: "Disciplined", variant: "success" as const }
      : kpis.adherenceAvg >= 60
        ? { label: "Lapsing", variant: "warning" as const }
        : { label: "Breaking rules", variant: "destructive" as const };

  return (
    <div className={cn("space-y-4", className)}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard variant="glass" className="p-4">
          <StatLabel>Trades</StatLabel>
          <StatNumber value={kpis.trades} size="default" />
          <p className="mt-1 text-[10px] text-muted-foreground">
            Last: {formatLastTrade(kpis.lastTradeAt)}
          </p>
        </StatCard>
        <StatCard variant="glass" className="p-4">
          <StatLabel>Win rate</StatLabel>
          <StatNumber
            value={kpis.trades > 0 ? kpis.winRate * 100 : 0}
            format="percent"
            precision={1}
          />
          <p className="mt-1 text-[10px] text-muted-foreground">
            {kpis.wins}W · {kpis.losses}L · {kpis.breakeven}BE
          </p>
        </StatCard>
        <StatCard variant="glass" className="p-4">
          <StatLabel>Expectancy</StatLabel>
          <StatNumber
            value={kpis.expectancy}
            format="r-multiple"
            precision={2}
          />
          <p className="mt-1 text-[10px] text-muted-foreground">
            Avg R {kpis.avgR >= 0 ? "+" : ""}
            {kpis.avgR.toFixed(2)}
          </p>
        </StatCard>
        <StatCard variant="glass" className="p-4">
          <StatLabel>Profit factor</StatLabel>
          <StatNumber
            value={Number.isFinite(kpis.profitFactor) ? kpis.profitFactor : 0}
            precision={2}
          />
          <p className="mt-1 text-[10px] text-muted-foreground">
            Max DD {kpis.maxDrawdown.toFixed(2)}R
          </p>
        </StatCard>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <Card variant="glass" className="lg:col-span-2">
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Adherence & discipline
              </h3>
              <Badge variant={adherenceBand.variant} size="sm">
                {adherenceBand.label}
              </Badge>
            </div>
            <div className="flex items-center gap-4">
              <SetupAdherenceRing
                score={Math.round(kpis.adherenceAvg)}
                size={84}
                strokeWidth={7}
                label="Average"
              />
              <div className="flex-1 space-y-2">
                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Adherence-adjusted R</span>
                    <span className="font-numeric text-foreground">
                      {formatR(kpis.adherenceAdjustedR)}
                    </span>
                  </div>
                  <Progress
                    value={Math.min(100, Math.max(0, 50 + kpis.adherenceAdjustedR * 20))}
                    size="sm"
                    variant={
                      kpis.adherenceAdjustedR > 0 ? "success" : "destructive"
                    }
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Total R</span>
                    <span className="font-numeric text-foreground">
                      {formatR(kpis.totalR)}
                    </span>
                  </div>
                  <Progress
                    value={Math.min(100, Math.max(0, 50 + kpis.totalR * 5))}
                    size="sm"
                    variant={kpis.totalR > 0 ? "success" : "destructive"}
                  />
                </div>
              </div>
            </div>
            <Separator />
            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div>
                <p className="text-muted-foreground">Best trade</p>
                <p className="mt-0.5 font-numeric text-sm text-success">
                  {formatR(kpis.bestR)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Worst trade</p>
                <p className="mt-0.5 font-numeric text-sm text-destructive">
                  {formatR(kpis.worstR)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Win streak</p>
                <p className="mt-0.5 inline-flex items-center gap-1 font-numeric text-sm text-foreground">
                  <Flame className="h-3 w-3 text-warning" />
                  {kpis.longestWinStreak}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Loss streak</p>
                <p className="mt-0.5 inline-flex items-center gap-1 font-numeric text-sm text-foreground">
                  <Snowflake className="h-3 w-3 text-info" />
                  {kpis.longestLossStreak}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card variant="glass">
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Drift detector
              </h3>
              <Badge
                variant={
                  driftColor(driftState) === "success"
                    ? "success"
                    : driftColor(driftState) === "warning"
                      ? "warning"
                      : "destructive"
                }
                size="sm"
              >
                <Activity className="h-3 w-3" />
                {driftLabel(driftState)}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">{drift.message}</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <p className="text-muted-foreground">Baseline WR</p>
                <p className="font-numeric text-foreground">
                  {baseline.n > 0
                    ? formatPercent(baseline.winRate * 100, {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Recent WR</p>
                <p className="font-numeric text-foreground">
                  {recent.n > 0
                    ? formatPercent(recent.winRate * 100, {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">p-value</p>
                <p className="font-numeric text-foreground">
                  {drift.pValue.toFixed(3)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Confidence</p>
                <p className="font-numeric text-foreground">
                  {(drift.confidence * 100).toFixed(0)}%
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card variant="glass">
        <CardContent className="space-y-2 p-4">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Adherence-adjusted P&amp;L
            </h3>
          </div>
          <p className="text-xs text-muted-foreground">
            R earned only on trades where the checklist was completed with
            adherence ≥ 80%. This is your honest edge.
          </p>
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Adherence-qualified R</span>
                <span
                  className={cn(
                    "font-numeric font-semibold tabular-nums",
                    kpis.adherenceAdjustedR > 0
                      ? "text-success"
                      : kpis.adherenceAdjustedR < 0
                        ? "text-destructive"
                        : "text-foreground"
                  )}
                >
                  {formatR(kpis.adherenceAdjustedR)}
                </span>
              </div>
              <Progress
                value={Math.min(100, Math.max(0, 50 + kpis.adherenceAdjustedR * 10))}
                size="sm"
                variant={
                  kpis.adherenceAdjustedR > 0
                    ? "success"
                    : kpis.adherenceAdjustedR < 0
                      ? "destructive"
                      : "default"
                }
              />
            </div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {kpis.adherenceAdjustedR >= 0 ? (
                <TrendingUp className="h-3.5 w-3.5 text-success" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5 text-destructive" />
              )}
              Process quality
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}


