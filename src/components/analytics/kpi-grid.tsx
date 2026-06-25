"use client";

import * as React from "react";
import {
  Activity,
  Award,
  BarChart3,
  CircleDollarSign,
  Flame,
  Percent,
  PiggyBank,
  ShieldAlert,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { GlassCard } from "@/components/ui/glass";
import { Skeleton } from "@/components/ui/skeleton";
import { StatDelta, StatLabel, StatNumber } from "@/components/ui/stat";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";
import type { KPISet } from "@/lib/analytics/kpis";

interface KPIGridProps {
  kpis: KPISet;
  currency: string;
  isLoading?: boolean;
}

interface TileProps {
  label: string;
  value: string;
  subLabel?: string;
  icon: React.ReactNode;
  tone: "default" | "success" | "destructive" | "warning" | "info";
  loading?: boolean;
  delta?: { value: number; format: "percent" | "number" | "currency" };
}

function Tile({ label, value, subLabel, icon, tone, loading, delta }: TileProps) {
  const toneClass = {
    default: "text-foreground",
    success: "text-success",
    destructive: "text-destructive",
    warning: "text-warning",
    info: "text-info",
  }[tone];

  if (loading) {
    return (
      <GlassCard intensity="medium" className="p-4">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="mt-2 h-7 w-24" />
        <Skeleton className="mt-2 h-3 w-12" />
      </GlassCard>
    );
  }

  return (
    <GlassCard intensity="medium" className="p-4">
      <div className="flex items-center justify-between gap-2">
        <StatLabel size="sm">{label}</StatLabel>
        <span
          className={cn(
            "inline-flex h-6 w-6 items-center justify-center rounded-md",
            tone === "default" && "bg-white/[0.06] text-muted-foreground",
            tone === "success" && "bg-success/15 text-success",
            tone === "destructive" && "bg-destructive/15 text-destructive",
            tone === "warning" && "bg-warning/15 text-warning",
            tone === "info" && "bg-info/15 text-info"
          )}
          aria-hidden
        >
          {icon}
        </span>
      </div>
      <div className="mt-1.5 flex items-baseline gap-2">
        <span
          className={cn(
            "font-numeric text-xl font-semibold tracking-tight tabular-nums",
            toneClass
          )}
        >
          {value}
        </span>
        {delta ? (
          <StatDelta
            value={delta.value}
            format={delta.format}
            inverseColors
            size="sm"
          />
        ) : null}
      </div>
      {subLabel ? (
        <p className="mt-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
          {subLabel}
        </p>
      ) : null}
    </GlassCard>
  );
}

function winRateTile(kpis: KPISet): TileProps {
  return {
    label: "Win Rate",
    value: `${kpis.winRate.toFixed(1)}%`,
    subLabel: `${kpis.wins}W / ${kpis.losses}L / ${kpis.breakEven}BE`,
    icon: <Percent className="h-3.5 w-3.5" />,
    tone: kpis.winRate >= 50 ? "success" : kpis.winRate >= 40 ? "info" : "warning",
  };
}

function profitFactorTile(kpis: KPISet, currency: string): TileProps {
  return {
    label: "Profit Factor",
    value: kpis.profitFactor >= 99 ? "∞" : kpis.profitFactor.toFixed(2),
    subLabel: `Net ${formatCurrency(kpis.totalPnl, currency)}`,
    icon: <BarChart3 className="h-3.5 w-3.5" />,
    tone:
      kpis.profitFactor >= 1.5
        ? "success"
        : kpis.profitFactor >= 1
          ? "info"
          : "destructive",
  };
}

function expectancyTile(): TileProps {
  return {
    label: "Expectancy",
    value: "—",
    icon: <Target className="h-3.5 w-3.5" />,
    tone: "info",
  };
}

function avgWinTile(kpis: KPISet, currency: string): TileProps {
  return {
    label: "Avg Win",
    value: formatCurrency(kpis.avgWin, currency),
    subLabel: `+${kpis.avgWinR.toFixed(2)}R`,
    icon: <TrendingUp className="h-3.5 w-3.5" />,
    tone: "success",
  };
}

function avgLossTile(kpis: KPISet, currency: string): TileProps {
  return {
    label: "Avg Loss",
    value: formatCurrency(kpis.avgLoss, currency),
    subLabel: `-${kpis.avgLossR.toFixed(2)}R`,
    icon: <TrendingDown className="h-3.5 w-3.5" />,
    tone: "destructive",
  };
}

function rrTile(kpis: KPISet): TileProps {
  return {
    label: "RR Ratio",
    value: kpis.rrRatio >= 99 ? "∞" : `${kpis.rrRatio.toFixed(2)}:1`,
    subLabel: `Payoff ${kpis.payOffRatio.toFixed(2)}`,
    icon: <Award className="h-3.5 w-3.5" />,
    tone: kpis.rrRatio >= 1.5 ? "success" : kpis.rrRatio >= 1 ? "info" : "warning",
  };
}

function sharpeTile(kpis: KPISet): TileProps {
  return {
    label: "Sharpe",
    value: kpis.sharpe.toFixed(2),
    subLabel: `Sortino ${kpis.sortino.toFixed(2)}`,
    icon: <Activity className="h-3.5 w-3.5" />,
    tone: kpis.sharpe >= 1 ? "success" : kpis.sharpe >= 0.5 ? "info" : "warning",
  };
}

function sortinoTile(kpis: KPISet): TileProps {
  return {
    label: "Sortino",
    value: kpis.sortino >= 99 ? "∞" : kpis.sortino.toFixed(2),
    subLabel: "Downside-only vol",
    icon: <ShieldAlert className="h-3.5 w-3.5" />,
    tone: kpis.sortino >= 1.5 ? "success" : kpis.sortino >= 0.5 ? "info" : "warning",
  };
}

function maxDDTile(kpis: KPISet, currency: string): TileProps {
  return {
    label: "Max Drawdown",
    value: `${kpis.maxDrawdownPct.toFixed(1)}%`,
    subLabel: `-${formatCurrency(kpis.maxDrawdownDollars, currency)}`,
    icon: <Flame className="h-3.5 w-3.5" />,
    tone:
      kpis.maxDrawdownPct >= 30
        ? "destructive"
        : kpis.maxDrawdownPct >= 15
          ? "warning"
          : "info",
  };
}

function streaksTile(kpis: KPISet): TileProps {
  return {
    label: "Max Streaks",
    value: `${kpis.maxConsecutiveWins}W / ${kpis.maxConsecutiveLosses}L`,
    subLabel: `Current: ${kpis.currentStreak} ${kpis.currentStreakType === "win" ? "W" : kpis.currentStreakType === "loss" ? "L" : "—"}`,
    icon: <PiggyBank className="h-3.5 w-3.5" />,
    tone:
      kpis.currentStreakType === "win"
        ? "success"
        : kpis.currentStreakType === "loss"
          ? "destructive"
          : "info",
  };
}

function recoveryTile(kpis: KPISet): TileProps {
  return {
    label: "Recovery Factor",
    value: kpis.recoveryFactor >= 99 ? "∞" : kpis.recoveryFactor.toFixed(2),
    subLabel: "Net / Max DD",
    icon: <Wallet className="h-3.5 w-3.5" />,
    tone: kpis.recoveryFactor >= 2 ? "success" : kpis.recoveryFactor >= 1 ? "info" : "warning",
  };
}

function totalTradesTile(kpis: KPISet, currency: string): TileProps {
  return {
    label: "Total Trades",
    value: formatNumber(kpis.totalTrades),
    subLabel: `${formatCurrency(kpis.totalPnl, currency)} · ${kpis.totalR.toFixed(2)}R`,
    icon: <CircleDollarSign className="h-3.5 w-3.5" />,
    tone: kpis.totalPnl >= 0 ? "success" : "destructive",
  };
}

export function KPIGrid({ kpis, currency, isLoading }: KPIGridProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 12 }).map((_, idx) => (
          <Tile
            key={idx}
            label="—"
            value="—"
            icon={<Percent className="h-3.5 w-3.5" />}
            tone="default"
            loading
          />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
      <Tile {...winRateTile(kpis)} />
      <Tile {...profitFactorTile(kpis, currency)} />
      <Tile {...expectancyTile()} value={`${kpis.expectancy >= 0 ? "+" : ""}${kpis.expectancy.toFixed(2)}R`} subLabel="Avg R per trade" />
      <Tile {...avgWinTile(kpis, currency)} />
      <Tile {...avgLossTile(kpis, currency)} />
      <Tile {...rrTile(kpis)} />
      <Tile {...sharpeTile(kpis)} />
      <Tile {...sortinoTile(kpis)} />
      <Tile {...maxDDTile(kpis, currency)} />
      <Tile {...streaksTile(kpis)} />
      <Tile {...recoveryTile(kpis)} />
      <Tile {...totalTradesTile(kpis, currency)} />
    </div>
  );
}

void StatNumber;
