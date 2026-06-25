"use client";

import * as React from "react";
import Link from "next/link";
import Decimal from "decimal.js";
import { Briefcase, ChevronRight, Settings, TrendingUp } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass";
import { AccountTypeIcon, accountTypeLabel } from "@/components/accounts/account-type-icon";
import { BalanceDisplay } from "@/components/accounts/balance-display";
import { ConnectionHealth } from "@/components/accounts/connection-health";
import { EquityCurveMini } from "@/components/accounts/equity-curve-mini";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";
import type { AccountWithRelations } from "@/lib/queries/accounts";

interface AccountCardProps {
  account: AccountWithRelations;
  equitySeries?: Array<{ date: string; balance: number; equity: number }>;
  className?: string;
}

function toNum(value: { toString(): string } | null | undefined, fallback = 0): number {
  if (!value) return fallback;
  const n = Number(value.toString());
  return Number.isFinite(n) ? n : fallback;
}

function healthTone(score: number | null): {
  label: string;
  color: "emerald" | "amber" | "crimson" | "muted";
  bg: string;
  ring: string;
  text: string;
} {
  if (score === null || score === undefined) {
    return {
      label: "—",
      color: "muted",
      bg: "bg-zinc-500/15",
      ring: "ring-zinc-500/30",
      text: "text-zinc-300",
    };
  }
  if (score >= 80) {
    return {
      label: `${score}`,
      color: "emerald",
      bg: "bg-emerald-500/15",
      ring: "ring-emerald-500/30",
      text: "text-emerald-400",
    };
  }
  if (score >= 50) {
    return {
      label: `${score}`,
      color: "amber",
      bg: "bg-amber-500/15",
      ring: "ring-amber-500/30",
      text: "text-amber-400",
    };
  }
  return {
    label: `${score}`,
    color: "crimson",
    bg: "bg-rose-500/15",
    ring: "ring-rose-500/30",
    text: "text-rose-400",
  };
}

export function AccountCard({ account, equitySeries, className }: AccountCardProps) {
  const starting = toNum(account.startingBalance);
  const current = toNum(account.currentBalance, starting);
  const equity = toNum(account.currentEquity, current);
  const tone = healthTone(account.healthScore);
  const delta = new Decimal(current).minus(starting);
  const deltaPct = starting > 0 ? delta.div(starting).mul(100).toDecimalPlaces(2).toNumber() : 0;
  const isPaused = account.status === "PAUSED";

  return (
    <GlassCard
      interactive
      glow={tone.color === "muted" ? "blue" : tone.color === "emerald" ? "emerald" : tone.color === "crimson" ? "crimson" : "blue"}
      className={cn("group flex flex-col p-5", className)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <AccountTypeIcon type={account.type} size="default" />
          <div className="min-w-0">
            <Link
              href={`/accounts/${account.id}`}
              className="block truncate text-base font-semibold tracking-tight transition-colors hover:text-primary"
            >
              {account.name}
            </Link>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
              <span>{accountTypeLabel[account.type]}</span>
              <span>·</span>
              <span>{account.currency}</span>
              {account.leverage ? (
                <>
                  <span>·</span>
                  <span>1:{account.leverage}</span>
                </>
              ) : null}
              {account.broker?.name ? (
                <>
                  <span>·</span>
                  <span className="truncate normal-case tracking-normal">
                    {account.broker.name}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </div>
        <div
          className={cn(
            "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1",
            tone.bg,
            tone.ring,
            tone.text
          )}
          aria-label={`Health score ${tone.label}`}
        >
          {tone.label}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Current equity
          </p>
          <BalanceDisplay
            value={equity}
            startingValue={starting}
            currency={account.currency}
            size="default"
            showDelta
          />
        </div>
          <div>
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Today&apos;s P&amp;L
          </p>
          <div className="mt-0.5 flex items-baseline gap-1">
            <span
              className={cn(
                "font-numeric text-lg font-semibold tabular-nums",
                delta.greaterThan(0)
                  ? "text-success"
                  : delta.lessThan(0)
                  ? "text-destructive"
                  : "text-muted-foreground"
              )}
            >
              {delta.greaterThan(0) ? "+" : delta.lessThan(0) ? "−" : ""}
              {formatCurrency(Math.abs(delta.toNumber()), account.currency)}
            </span>
            <span
              className={cn(
                "text-xs font-medium tabular-nums",
                delta.greaterThan(0)
                  ? "text-success"
                  : delta.lessThan(0)
                  ? "text-destructive"
                  : "text-muted-foreground"
              )}
            >
              ({delta.greaterThan(0) ? "+" : delta.lessThan(0) ? "−" : ""}
              {formatNumber(Math.abs(deltaPct), {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
              %)
            </span>
          </div>
        </div>
      </div>

      <div className="mt-3 -mx-1">
        <EquityCurveMini
          data={equitySeries ?? []}
          currency={account.currency}
          height={56}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="gap-1 text-[10px]">
          <Briefcase className="h-3 w-3" aria-hidden />
          {account._count.trades} trades
        </Badge>
        <Badge variant="outline" className="gap-1 text-[10px]">
          <TrendingUp className="h-3 w-3" aria-hidden />
          {account._count.positions} open
        </Badge>
        {isPaused ? <Badge variant="warning">Paused</Badge> : null}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-border/40 pt-3">
        <ConnectionHealth
          status={account.syncStatus}
          lastSyncAt={account.lastSyncAt}
        />
        <div className="flex items-center gap-1">
          <Button asChild variant="ghost" size="icon-sm" aria-label="Account settings">
            <Link href={`/accounts/${account.id}/settings`}>
              <Settings className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className="text-xs">
            <Link href={`/accounts/${account.id}`}>
              Open
              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
    </GlassCard>
  );
}
