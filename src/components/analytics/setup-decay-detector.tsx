"use client";

import * as React from "react";
import { AlertTriangle, ShieldCheck, TrendingDown, TrendingUp } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { severityToTone } from "@/lib/analytics/currencies";
import type { DecayScanResult } from "@/lib/analytics/decay";

interface SetupDecayDetectorProps {
  scan: DecayScanResult;
  isLoading?: boolean;
}

export function SetupDecayDetector({ scan, isLoading }: SetupDecayDetectorProps) {
  if (isLoading) {
    return (
      <Card variant="glass">
        <CardHeader>
          <Skeleton className="h-4 w-32" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    );
  }

  const flagged = scan.results.filter((r) => r.driftFlag);
  const broken = scan.results.filter((r) => r.severity === "BROKEN");
  const healthy = scan.results.filter((r) => r.severity === "HEALTHY");

  if (scan.results.length === 0) {
    return (
      <Card variant="glass">
        <CardHeader>
          <CardTitle>Setup Decay Detector</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Need at least 30 trades on a setup to run the decay test.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card variant="glass">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle>Setup Decay Detector</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Rolling 30-trade window vs baseline. Two-proportion z-test flags
            setups with WR drop ≥ 15% and p &lt; 0.05.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge variant="destructive" size="sm">
            {broken.length} broken
          </Badge>
          <Badge variant="warning" size="sm">
            {flagged.length - broken.length} drifting
          </Badge>
          <Badge variant="success" size="sm">
            {healthy.length} healthy
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {scan.results.slice(0, 8).map((r) => {
            const tone = severityToTone(r.severity);
            const trend = r.winRateDelta;
            const TrendIcon = trend > 0 ? TrendingUp : TrendingDown;
            return (
              <div
                key={r.setupTag}
                className={cn(
                  "rounded-xl border bg-zinc-950/40 p-3",
                  tone.tone === "danger" && "border-destructive/40",
                  tone.tone === "warning" && "border-warning/30",
                  tone.tone === "safe" && "border-white/[0.06]"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {tone.tone === "danger" ? (
                      <AlertTriangle className="h-4 w-4 text-destructive" aria-hidden />
                    ) : tone.tone === "warning" ? (
                      <AlertTriangle className="h-4 w-4 text-warning" aria-hidden />
                    ) : (
                      <ShieldCheck className="h-4 w-4 text-success" aria-hidden />
                    )}
                    <p className="truncate text-sm font-medium text-foreground">
                      {r.setupTag}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        tone.tone === "danger"
                          ? "destructive"
                          : tone.tone === "warning"
                            ? "warning"
                            : "success"
                      }
                      size="sm"
                    >
                      {tone.label}
                    </Badge>
                  </div>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                  <Stat
                    label="Recent"
                    value={`${r.recentWinRate.toFixed(1)}% · n=${r.recentSize}`}
                    tone="info"
                  />
                  <Stat
                    label="Baseline"
                    value={`${r.baselineWinRate.toFixed(1)}% · n=${r.baselineSize}`}
                    tone="default"
                  />
                  <Stat
                    label="Δ Win Rate"
                    value={`${trend >= 0 ? "+" : ""}${trend.toFixed(1)}%`}
                    tone={trend >= 0 ? "success" : "destructive"}
                    icon={
                      <TrendIcon
                        className={cn(
                          "h-3 w-3",
                          trend >= 0 ? "text-success" : "text-destructive"
                        )}
                        aria-hidden
                      />
                    }
                  />
                  <Stat
                    label="p-value"
                    value={r.pValue.toFixed(3)}
                    tone={r.pValue < 0.05 ? "destructive" : "info"}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <Progress
                    value={Math.max(0, 100 - Math.abs(trend) * 2)}
                    variant={tone.tone === "danger" ? "destructive" : tone.tone === "warning" ? "warning" : "success"}
                    size="sm"
                    className="flex-1"
                  />
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {r.recentAvgR >= 0 ? "+" : ""}
                    {r.recentAvgR.toFixed(2)}R
                  </span>
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {r.message}
                </p>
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
  tone: "default" | "success" | "destructive" | "info";
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-white/[0.04] bg-zinc-950/40 p-2">
      <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
        {icon}
        {label}
      </div>
      <p
        className={cn(
          "mt-0.5 font-numeric text-xs font-semibold tabular-nums",
          tone === "success" && "text-success",
          tone === "destructive" && "text-destructive",
          tone === "info" && "text-info",
          tone === "default" && "text-foreground"
        )}
      >
        {value}
      </p>
    </div>
  );
}
