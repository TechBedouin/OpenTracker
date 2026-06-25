"use client";

import * as React from "react";
import { Award, BarChart3, Target, TrendingUp, Wallet } from "lucide-react";

import { StatCard, StatLabel, StatNumber } from "@/components/ui/stat";
import { cn, formatCurrency } from "@/lib/utils";
import type { TradeStats } from "@/lib/queries/trades";

interface TradeStatsRowProps {
  stats: TradeStats;
  currency: string;
}

function StatIcon({ tone, children }: { tone: "blue" | "emerald" | "crimson" | "amber"; children: React.ReactNode }) {
  const colors = {
    blue: "bg-primary/15 text-primary",
    emerald: "bg-success/15 text-success",
    crimson: "bg-destructive/15 text-destructive",
    amber: "bg-warning/15 text-warning",
  } as const;
  return (
    <span
      className={cn(
        "inline-flex h-7 w-7 items-center justify-center rounded-md",
        colors[tone]
      )}
      aria-hidden
    >
      {children}
    </span>
  );
}

function formatPnl(value: string, currency: string): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return formatCurrency(0, currency);
  return formatCurrency(num, currency);
}

function formatR(value: number): string {
  if (!Number.isFinite(value)) return "0.00R";
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}R`;
}

export function TradeStatsRow({ stats, currency }: TradeStatsRowProps) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <StatCard>
        <div className="flex items-start justify-between gap-2">
          <StatLabel>Total trades</StatLabel>
          <StatIcon tone="blue">
            <BarChart3 className="h-3.5 w-3.5" />
          </StatIcon>
        </div>
        <StatNumber value={stats.total} format="number" />
      </StatCard>
      <StatCard>
        <div className="flex items-start justify-between gap-2">
          <StatLabel>Win rate</StatLabel>
          <StatIcon tone={stats.winRate >= 50 ? "emerald" : "crimson"}>
            <Target className="h-3.5 w-3.5" />
          </StatIcon>
        </div>
        <StatNumber
          value={stats.winRate}
          format="percent"
          precision={1}
          showSign={false}
        />
        <p className="mt-1 text-xs text-muted-foreground">
          {stats.wins}W · {stats.losses}L
        </p>
      </StatCard>
      <StatCard>
        <div className="flex items-start justify-between gap-2">
          <StatLabel>Net P&amp;L</StatLabel>
          <StatIcon
            tone={
              Number(stats.pnlTotal) > 0
                ? "emerald"
                : Number(stats.pnlTotal) < 0
                ? "crimson"
                : "blue"
            }
          >
            <Wallet className="h-3.5 w-3.5" />
          </StatIcon>
        </div>
        <StatNumber
          value={Number(stats.pnlTotal)}
          format="currency"
          currency={currency}
        />
      </StatCard>
      <StatCard>
        <div className="flex items-start justify-between gap-2">
          <StatLabel>Avg R</StatLabel>
          <StatIcon
            tone={
              stats.avgR > 0 ? "emerald" : stats.avgR < 0 ? "crimson" : "blue"
            }
          >
            <TrendingUp className="h-3.5 w-3.5" />
          </StatIcon>
        </div>
        <StatNumber value={stats.avgR} format="r-multiple" precision={2} />
        <p className="mt-1 text-xs text-muted-foreground">
          Expectancy: {formatR(stats.expectancy)}
        </p>
      </StatCard>
      <StatCard>
        <div className="flex items-start justify-between gap-2">
          <StatLabel>Best / Worst</StatLabel>
          <StatIcon tone="amber">
            <Award className="h-3.5 w-3.5" />
          </StatIcon>
        </div>
        <div className="mt-1 space-y-1">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="text-muted-foreground">Best</span>
            <span className="font-numeric font-semibold text-emerald-400 tabular-nums">
              {stats.bestTrade
                ? formatPnl(stats.bestTrade.pnl, currency)
                : "—"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="text-muted-foreground">Worst</span>
            <span className="font-numeric font-semibold text-destructive tabular-nums">
              {stats.worstTrade
                ? formatPnl(stats.worstTrade.pnl, currency)
                : "—"}
            </span>
          </div>
        </div>
      </StatCard>
    </div>
  );
}
