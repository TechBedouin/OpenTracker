"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { TrendingDown, TrendingUp } from "lucide-react";

import { cn, formatCurrency } from "@/lib/utils";
import type { DrawdownState } from "@/lib/risk/drawdown";

const severityClass: Record<DrawdownState["severity"], string> = {
  safe: "bg-success/15 text-success",
  warning: "bg-warning/15 text-warning",
  danger: "bg-destructive/15 text-destructive",
  breached: "bg-destructive/30 text-destructive",
};

const meterClass: Record<DrawdownState["severity"], string> = {
  safe: "bg-gradient-to-r from-emerald-500 to-emerald-400",
  warning: "bg-gradient-to-r from-amber-500 to-amber-400",
  danger: "bg-gradient-to-r from-red-500 to-red-400",
  breached: "bg-gradient-to-r from-zinc-900 to-zinc-700",
};

export interface DayCapitalMeterProps {
  state: DrawdownState;
  className?: string;
  showTilt?: boolean;
  tiltFactor?: number;
}

export function DayCapitalMeter({
  state,
  className,
  showTilt = false,
  tiltFactor,
}: DayCapitalMeterProps) {
  const { remainingAmount, startingBalance, consumedPct, severity, isLocked } = state;
  const dailyBudget = Math.max(startingBalance, remainingAmount + state.consumedDollars);
  const ratio = clampPercent(consumedPct) / 100;

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Day Capital
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <motion.span
              key={remainingAmount}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="font-numeric text-2xl font-semibold tabular-nums text-foreground"
            >
              {formatCurrency(remainingAmount)}
            </motion.span>
            <span className="text-xs text-muted-foreground">remaining</span>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Daily Budget
          </p>
          <p className="mt-1 font-numeric text-sm tabular-nums text-foreground/80">
            {formatCurrency(dailyBudget)}
          </p>
        </div>
      </div>
      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-zinc-800/60">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(100, ratio * 100)}%` }}
          transition={{ duration: 0.4, ease: [0.25, 1, 0.5, 1] }}
          className={cn("absolute inset-y-0 left-0 rounded-full", meterClass[severity])}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-px bg-white/20"
          style={{ left: "50%" }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-px bg-destructive/40"
          style={{ left: "80%" }}
          aria-hidden
        />
      </div>
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5 text-muted-foreground">
          {severity === "safe" ? (
            <TrendingUp className="h-3 w-3 text-success" aria-hidden />
          ) : (
            <TrendingDown className="h-3 w-3 text-destructive" aria-hidden />
          )}
          <span className="font-numeric tabular-nums">
            {consumedPct.toFixed(1)}% used
          </span>
        </div>
        <div className="flex items-center gap-2">
          {showTilt && tiltFactor !== undefined && tiltFactor < 1 ? (
            <span className="rounded-md border border-warning/30 bg-warning/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-warning">
              Tilt-guard ×{tiltFactor.toFixed(2)}
            </span>
          ) : null}
          <span
            className={cn(
              "rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
              severityClass[severity],
            )}
          >
            {isLocked ? "Locked" : severity}
          </span>
        </div>
      </div>
    </div>
  );
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(value, 0), 100);
}
