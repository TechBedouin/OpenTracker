"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, Flame, ShieldHalf, Sparkles } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn, formatCurrency, formatPercent } from "@/lib/utils";
import type { DrawdownState } from "@/lib/risk/drawdown";



export interface RiskSummaryCardProps {
  account: {
    name: string;
    currency: string;
    startingBalance: number;
    currentEquity: number;
    todayPnl: number;
  };
  riskProfile: {
    defaultRiskPct: number;
    maxRiskPct: number;
  } | null;
  daily: DrawdownState;
  openPositionCount: number;
  openRiskAmount: number;
  className?: string;
}

export function RiskSummaryCard({
  account,
  riskProfile,
  daily,
  openPositionCount,
  openRiskAmount,
  className,
}: RiskSummaryCardProps) {
  const pnlPositive = account.todayPnl >= 0;
  const PnlIcon = pnlPositive ? ArrowUpRight : ArrowDownRight;

  return (
    <Card variant="glass" className={cn("relative overflow-hidden", className)}>
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-primary/15 to-transparent"
        aria-hidden
      />
      <CardHeader className="relative pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldHalf className="h-4 w-4 text-primary" aria-hidden />
              Risk Cockpit
            </CardTitle>
            <CardDescription>{account.name}</CardDescription>
          </div>
          <Badge variant="glass" size="sm">
            {openPositionCount} open
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="relative space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Stat
            label="Current equity"
            value={formatCurrency(account.currentEquity, account.currency)}
            tone="primary"
            large
          />
          <Stat
            label="Today"
            value={formatCurrency(account.todayPnl, account.currency)}
            icon={<PnlIcon className="h-3.5 w-3.5" aria-hidden />}
            tone={pnlPositive ? "success" : "destructive"}
            large
          />
        </div>
        <Separator className="bg-white/[0.06]" />
        <div className="grid grid-cols-3 gap-3 text-xs">
          <MiniStat
            label="Default risk"
            value={
              riskProfile
                ? formatPercent(riskProfile.defaultRiskPct, { maximumFractionDigits: 2 })
                : "—"
            }
          />
          <MiniStat
            label="Max risk"
            value={
              riskProfile
                ? formatPercent(riskProfile.maxRiskPct, { maximumFractionDigits: 2 })
                : "—"
            }
          />
          <MiniStat
            label="Open risk"
            value={formatCurrency(openRiskAmount, account.currency)}
            tone={openRiskAmount > 0 ? "warning" : "default"}
          />
        </div>
        <div className="rounded-lg border border-white/[0.06] bg-zinc-950/40 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Flame className="h-3 w-3" aria-hidden /> Daily drawdown
            </span>
            <span className="font-numeric tabular-nums text-foreground">
              {daily.consumedPct.toFixed(1)}% used
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-800/60">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, daily.consumedPct)}%` }}
              transition={{ duration: 0.45, ease: [0.25, 1, 0.5, 1] }}
              className={cn(
                "h-full rounded-full",
                daily.severity === "safe" && "bg-success",
                daily.severity === "warning" && "bg-warning",
                daily.severity === "danger" && "bg-destructive",
                daily.severity === "breached" && "bg-zinc-900",
              )}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
            <span>Remaining {formatCurrency(daily.remainingAmount, account.currency)}</span>
            <span>
              Budget {formatCurrency(
                daily.consumedDollars + daily.remainingAmount,
                account.currency,
              )}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Sparkles className="h-3 w-3 text-primary" aria-hidden />
          <span>Pre-trade check is a system contract, not a suggestion.</span>
        </div>
      </CardContent>
    </Card>
  );
}

interface StatProps {
  label: string;
  value: string;
  icon?: React.ReactNode;
  tone?: "primary" | "success" | "destructive" | "warning" | "default";
  large?: boolean;
}

function Stat({ label, value, icon, tone = "default", large = false }: StatProps) {
  const toneClass = {
    primary: "text-primary",
    success: "text-success",
    destructive: "text-destructive",
    warning: "text-warning",
    default: "text-foreground",
  }[tone];
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "mt-1 flex items-center gap-1.5 font-numeric font-semibold tabular-nums",
          large ? "text-2xl" : "text-base",
          toneClass,
        )}
      >
        {icon}
        {value}
      </p>
    </div>
  );
}

function MiniStat({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "warning";
}) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-0.5 font-numeric text-sm font-semibold tabular-nums",
          tone === "warning" ? "text-warning" : "text-foreground",
        )}
      >
        {value}
      </p>
    </div>
  );
}
