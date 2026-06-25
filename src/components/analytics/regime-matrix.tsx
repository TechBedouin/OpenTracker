"use client";

import * as React from "react";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { RegimeMatrix, RegimeLabel } from "@/lib/analytics/regime";

interface RegimeMatrixProps {
  matrix: RegimeMatrix;
  isLoading?: boolean;
}

const REGIME_LABELS: Record<RegimeLabel, { label: string; tone: "info" | "success" | "destructive" | "warning" | "outline" }> = {
  TREND_UP: { label: "Trend Up", tone: "success" },
  TREND_DOWN: { label: "Trend Down", tone: "destructive" },
  RANGE_TIGHT: { label: "Range Tight", tone: "info" },
  VOLATILE_EXPANSION: { label: "Vol Exp", tone: "warning" },
  UNKNOWN: { label: "Unknown", tone: "outline" },
};

const REGIME_ORDER: RegimeLabel[] = [
  "TREND_UP",
  "TREND_DOWN",
  "RANGE_TIGHT",
  "VOLATILE_EXPANSION",
];

function cellTone(
  winRate: number,
  trades: number,
  regime: RegimeLabel
): string {
  if (trades === 0) return "bg-zinc-900/30 text-muted-foreground";
  const wr = winRate;
  if (regime === "TREND_UP" || regime === "TREND_DOWN") {
    if (wr >= 60) return "bg-emerald-500/30 text-emerald-200";
    if (wr >= 45) return "bg-emerald-500/15 text-emerald-100";
    if (wr >= 30) return "bg-amber-500/15 text-amber-100";
    return "bg-rose-500/25 text-rose-200";
  }
  if (regime === "RANGE_TIGHT") {
    if (wr >= 55) return "bg-emerald-500/30 text-emerald-200";
    if (wr >= 40) return "bg-emerald-500/15 text-emerald-100";
    if (wr >= 30) return "bg-amber-500/15 text-amber-100";
    return "bg-rose-500/25 text-rose-200";
  }
  if (wr >= 55) return "bg-emerald-500/30 text-emerald-200";
  if (wr >= 40) return "bg-emerald-500/15 text-emerald-100";
  if (wr >= 30) return "bg-amber-500/15 text-amber-100";
  return "bg-rose-500/25 text-rose-200";
}

export function RegimeMatrixView({ matrix, isLoading }: RegimeMatrixProps) {
  if (isLoading) {
    return (
      <Card variant="glass">
        <CardHeader>
          <Skeleton className="h-4 w-32" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (matrix.totalTrades === 0) {
    return (
      <Card variant="glass">
        <CardHeader>
          <CardTitle>Regime Matrix</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No closed trades in the last 90 days to classify by regime.
          </p>
        </CardContent>
      </Card>
    );
  }

  const cellMap = new Map<string, { trades: number; winRate: number; avgR: number }>();
  for (const c of matrix.cells) {
    cellMap.set(`${c.setupTag}|${c.regime}`, {
      trades: c.cell.trades,
      winRate: c.cell.winRate,
      avgR: c.cell.avgR,
    });
  }

  return (
    <Card variant="glass">
      <CardHeader>
        <CardTitle>Setup × Regime Matrix</CardTitle>
        <p className="mt-1 text-xs text-muted-foreground">
          Cell color reflects win rate; number is avg R. Detect when setups
          thrive in one regime and die in another.
        </p>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[480px] border-separate border-spacing-1">
            <thead>
              <tr>
                <th className="w-32 px-2 text-left text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Setup
                </th>
                {REGIME_ORDER.map((r) => (
                  <th
                    key={r}
                    className="px-2 text-center text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    {REGIME_LABELS[r].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.rows.map((row) => (
                <tr key={row}>
                  <td className="px-2 py-1 text-xs font-medium text-foreground">
                    {row}
                  </td>
                  {REGIME_ORDER.map((regime) => {
                    const cell = cellMap.get(`${row}|${regime}`);
                    if (!cell || cell.trades === 0) {
                      return (
                        <td
                          key={regime}
                          className="rounded-md border border-dashed border-white/[0.06] bg-zinc-900/30 px-2 py-2 text-center text-[10px] text-muted-foreground"
                        >
                          —
                        </td>
                      );
                    }
                    const tone = cellTone(cell.winRate, cell.trades, regime);
                    return (
                      <td
                        key={regime}
                        className={cn(
                          "rounded-md px-2 py-2 text-center text-xs",
                          tone
                        )}
                      >
                        <div className="font-numeric text-sm font-semibold tabular-nums">
                          {cell.winRate.toFixed(0)}%
                        </div>
                        <div className="text-[10px] uppercase tracking-wider opacity-80">
                          {cell.avgR >= 0 ? "+" : ""}
                          {cell.avgR.toFixed(2)}R · n={cell.trades}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-white/[0.06] pt-3 text-[10px] uppercase tracking-wider text-muted-foreground">
          <span>By regime:</span>
          {REGIME_ORDER.map((r) => {
            const cell = matrix.byRegime[r];
            if (cell.trades === 0) return null;
            const Icon = cell.avgR > 0 ? TrendingUp : cell.avgR < 0 ? TrendingDown : Minus;
            return (
              <span
                key={r}
                className="inline-flex items-center gap-1"
              >
                <Badge variant={REGIME_LABELS[r].tone} size="sm">
                  {REGIME_LABELS[r].label}
                </Badge>
                <Icon
                  className={cn(
                    "h-3 w-3",
                    cell.avgR > 0
                      ? "text-success"
                      : cell.avgR < 0
                        ? "text-destructive"
                        : "text-muted-foreground"
                  )}
                />
                <span className="font-numeric tabular-nums">
                  {cell.avgR >= 0 ? "+" : ""}
                  {cell.avgR.toFixed(2)}R · n={cell.trades}
                </span>
              </span>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
