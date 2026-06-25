"use client";

import { TrendingUp, Target, Scale, Activity, Zap, Layers } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard, StatLabel, StatNumber } from "@/components/ui/stat";
import { cn } from "@/lib/utils";

export interface KpiSectionData {
  totalTrades: number;
  wins: number;
  losses: number;
  breakEven: number;
  winRate: number;
  profitFactor: number;
  expectancy: number;
  totalPnl: number;
  totalR: number;
  maxDrawdownPct: number;
  avgWinR: number;
  avgLossR: number;
  sharpe: number;
  sortino: number;
  bestTrade: { id: string; pnl: number } | null;
  worstTrade: { id: string; pnl: number } | null;
}

interface KpiSectionProps {
  kpis: KpiSectionData;
  currency: string;
  title?: string;
}

export function ReportSectionKpis({
  kpis,
  currency,
  title = "Performance KPIs",
}: KpiSectionProps) {
  const cells: Array<{
    label: string;
    value: number;
    format: "number" | "currency" | "percent" | "r-multiple";
    icon: React.ReactNode;
    tone?: "positive" | "negative" | "neutral";
    caption?: string;
  }> = [
    {
      label: "Net P&L",
      value: kpis.totalPnl,
      format: "currency",
      icon: <TrendingUp className="h-3.5 w-3.5" aria-hidden />,
      tone: kpis.totalPnl >= 0 ? "positive" : "negative",
    },
    {
      label: "Total R",
      value: kpis.totalR,
      format: "r-multiple",
      icon: <Layers className="h-3.5 w-3.5" aria-hidden />,
      tone: kpis.totalR >= 0 ? "positive" : "negative",
    },
    {
      label: "Win rate",
      value: kpis.winRate,
      format: "percent",
      icon: <Target className="h-3.5 w-3.5" aria-hidden />,
      caption: `${kpis.wins}W / ${kpis.losses}L`,
    },
    {
      label: "Profit factor",
      value: kpis.profitFactor,
      format: "number",
      icon: <Scale className="h-3.5 w-3.5" aria-hidden />,
    },
    {
      label: "Expectancy",
      value: kpis.expectancy,
      format: "r-multiple",
      icon: <Zap className="h-3.5 w-3.5" aria-hidden />,
      tone: kpis.expectancy >= 0 ? "positive" : "negative",
    },
    {
      label: "Max drawdown",
      value: kpis.maxDrawdownPct,
      format: "percent",
      icon: <Activity className="h-3.5 w-3.5" aria-hidden />,
      tone: "negative",
    },
  ];

  return (
    <Card variant="glass">
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <p className="text-xs text-muted-foreground">
          {kpis.totalTrades} closed trades in range.
        </p>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {cells.map((cell) => (
            <StatCard key={cell.label} variant="elevated" size="sm">
              <StatLabel icon={cell.icon}>{cell.label}</StatLabel>
              <StatNumber
                value={cell.value}
                format={cell.format}
                currency={currency}
                precision={
                  cell.format === "r-multiple"
                    ? 2
                    : cell.format === "percent"
                      ? 1
                      : cell.format === "currency"
                        ? 0
                        : 2
                }
                showSign={cell.format === "r-multiple" || cell.format === "currency"}
                className={cn(
                  "mt-2",
                  cell.tone === "positive" && "text-success",
                  cell.tone === "negative" && "text-destructive"
                )}
              />
              {cell.caption ? (
                <div className="mt-1 text-[10px] text-muted-foreground">
                  {cell.caption}
                </div>
              ) : null}
            </StatCard>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MiniStat label="Avg win" value={`${kpis.avgWinR.toFixed(2)}R`} />
          <MiniStat label="Avg loss" value={`${kpis.avgLossR.toFixed(2)}R`} />
          <MiniStat label="Sharpe" value={kpis.sharpe.toFixed(2)} />
          <MiniStat label="Sortino" value={kpis.sortino.toFixed(2)} />
        </div>
      </CardContent>
    </Card>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-0.5 font-numeric text-sm font-semibold tabular-nums text-foreground">
        {value}
      </div>
    </div>
  );
}
