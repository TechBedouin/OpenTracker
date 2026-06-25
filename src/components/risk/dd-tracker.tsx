"use client";

import * as React from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatCurrency } from "@/lib/utils";
import type { DrawdownState } from "@/lib/risk/drawdown";

export interface DDTrackerProps {
  daily: DrawdownState;
  weekly: DrawdownState;
  max: DrawdownState;
  className?: string;
}

export function DDTracker({ daily, weekly, max, className }: DDTrackerProps) {
  return (
    <Card variant="glass" className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Drawdown</CardTitle>
        <CardDescription>
          Live tracking against your account limits. Amber at 50%, red at 80%.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <DDBar
          label="Daily"
          state={daily}
          helperText="Resets at 00:00 broker time"
        />
        <DDBar
          label="Weekly"
          state={weekly}
          helperText="Resets Monday 00:00 broker time"
        />
        <DDBar
          label="Max (trailing)"
          state={max}
          helperText="From high-water mark"
        />
      </CardContent>
    </Card>
  );
}

interface DDBarProps {
  label: string;
  state: DrawdownState;
  helperText?: string;
}

function DDBar({ label, state, helperText }: DDBarProps) {
  const consumedPct = clamp(state.consumedPct);
  const remaining = state.remainingAmount;
  const variant = pickVariant(consumedPct);
  const lossAmount = state.drawdownAmount;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5">
          <span className="font-medium uppercase tracking-wider text-foreground">
            {label}
          </span>
          <span className="text-muted-foreground">{helperText}</span>
        </div>
        <div className="flex items-center gap-2 text-foreground">
          <span className="font-numeric tabular-nums">
            {consumedPct.toFixed(1)}%
          </span>
          <span className="text-muted-foreground">/ 100%</span>
        </div>
      </div>
      <Progress
        value={consumedPct}
        variant={variant}
        size="lg"
        aria-label={`${label} drawdown consumed`}
      />
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Loss{" "}
          <span className="font-numeric tabular-nums text-foreground/80">
            {formatCurrency(lossAmount)}
          </span>
        </span>
        <span>
          Remaining{" "}
          <span className="font-numeric tabular-nums text-foreground/80">
            {formatCurrency(remaining)}
          </span>
        </span>
      </div>
    </div>
  );
}

function clamp(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(value, 0), 100);
}

function pickVariant(consumedPct: number): "default" | "warning" | "destructive" {
  if (consumedPct >= 80) return "destructive";
  if (consumedPct >= 50) return "warning";
  return "default";
}
