"use client";

import type * as React from "react";
import Link from "next/link";
import type { z } from "zod";
import { Activity, ArrowUpRight, Tag } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass";
import {
  cn,
  formatNumber,
  formatPercent,
} from "@/lib/utils";
import { SetupAdherenceRing } from "@/components/playbook/setup-adherence-ring";
import {
  MARKET_LABELS,
  SESSION_LABELS,
} from "@/lib/validators/playbook";
import type { setupStatusEnum } from "@/lib/validators/playbook";
import { driftLabel, type DriftState } from "@/lib/playbook/drift";
import { performanceBand } from "@/lib/playbook/performance";

export interface SetupCardKpis {
  trades: number;
  wins: number;
  losses: number;
  breakeven: number;
  winRate: number;
  avgR: number;
  expectancy: number;
  profitFactor: number;
  maxDrawdown: number;
  adherenceAvg: number;
  adherenceAdjustedR: number;
  totalR: number;
  bestR: number;
  worstR: number;
  longestWinStreak: number;
  longestLossStreak: number;
  lastTradeAt: Date | string | null;
}

export interface SetupCardData {
  id: string;
  name: string;
  description: string | null;
  market: string;
  session: string | null;
  htfTimeframe: string | null;
  ltfTimeframe: string | null;
  rrTarget: number | null;
  status: z.infer<typeof setupStatusEnum>;
  currentVersion: number;
  ruleCount: number;
  checklistCount: number;
  exampleCount: number;
  tradeCount: number;
  tags: { id: string; name: string; color: string }[];
  kpis: SetupCardKpis | null;
  drift: { driftState: DriftState; confidence: number; message: string } | null;
}

interface SetupCardProps {
  setup: SetupCardData;
  className?: string;
}

type SetupStatus = z.infer<typeof setupStatusEnum>;

const STATUS_VARIANT: Record<SetupStatus, "success" | "warning" | "outline"> = {
  ACTIVE: "success",
  WATCHLIST: "warning",
  RETIRED: "outline",
};

const STATUS_LABEL: Record<SetupStatus, string> = {
  ACTIVE: "Active",
  WATCHLIST: "Watchlist",
  RETIRED: "Retired",
};

const DRIFT_VARIANT: Record<DriftState, "success" | "warning" | "destructive"> = {
  HEALTHY: "success",
  DRIFTING: "warning",
  BROKEN: "destructive",
};

export function SetupCard({ setup, className }: SetupCardProps) {
  const kpis = setup.kpis;
  const winRatePct = kpis ? kpis.winRate * 100 : 0;
  const winRateBand = kpis ? performanceBand(kpis.winRate) : null;
  const expectancyBand =
    kpis && kpis.trades > 0
      ? kpis.expectancy > 0.2
        ? { label: "Positive edge", variant: "success" as const }
        : kpis.expectancy > 0
          ? { label: "Marginal", variant: "warning" as const }
          : { label: "Negative edge", variant: "destructive" as const }
      : null;

  return (
    <GlassCard
      interactive
      glow="blue"
      className={cn(
        "group flex h-full flex-col p-5 transition-all duration-base ease-out-quart",
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <Badge variant="glass" size="sm">
              {MARKET_LABELS[setup.market as keyof typeof MARKET_LABELS] ??
                setup.market}
            </Badge>
            {setup.session && setup.session !== "ANY" ? (
              <Badge variant="outline" size="sm">
                {SESSION_LABELS[
                  setup.session as keyof typeof SESSION_LABELS
                ] ?? setup.session}
              </Badge>
            ) : null}
            {setup.htfTimeframe && setup.ltfTimeframe ? (
              <Badge variant="outline" size="sm">
                {setup.htfTimeframe} → {setup.ltfTimeframe}
              </Badge>
            ) : null}
          </div>
          <h3 className="truncate text-base font-semibold tracking-tight text-foreground">
            {setup.name}
          </h3>
          {setup.description ? (
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
              {setup.description}
            </p>
          ) : null}
        </div>
        <SetupAdherenceRing
          score={kpis ? Math.round(kpis.adherenceAvg) : 0}
          size={56}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-white/[0.05] bg-zinc-950/40 p-2.5">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Win rate
          </p>
          <p
            className={cn(
              "mt-0.5 font-numeric text-base font-semibold tabular-nums",
              winRateBand?.variant === "success" && "text-success",
              winRateBand?.variant === "warning" && "text-warning",
              winRateBand?.variant === "destructive" && "text-destructive"
            )}
          >
            {kpis && kpis.trades > 0
              ? formatPercent(winRatePct, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })
              : "—"}
          </p>
          <p className="text-[10px] text-muted-foreground">
            {kpis?.trades ?? 0} trade{kpis?.trades === 1 ? "" : "s"}
          </p>
        </div>
        <div className="rounded-lg border border-white/[0.05] bg-zinc-950/40 p-2.5">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Expectancy
          </p>
          <p
            className={cn(
              "mt-0.5 font-numeric text-base font-semibold tabular-nums",
              expectancyBand?.variant === "success" && "text-success",
              expectancyBand?.variant === "warning" && "text-warning",
              expectancyBand?.variant === "destructive" && "text-destructive"
            )}
          >
            {kpis && kpis.trades > 0
              ? `${kpis.expectancy >= 0 ? "+" : ""}${kpis.expectancy.toFixed(2)}R`
              : "—"}
          </p>
          <p className="text-[10px] text-muted-foreground">
            PF {kpis && kpis.trades > 0 ? kpis.profitFactor.toFixed(2) : "—"}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Badge variant={STATUS_VARIANT[setup.status]} size="sm">
          {STATUS_LABEL[setup.status]}
        </Badge>
        {setup.drift && setup.drift.driftState !== "HEALTHY" ? (
          <Badge variant={DRIFT_VARIANT[setup.drift.driftState]} size="sm">
            <Activity className="h-3 w-3" />
            {driftLabel(setup.drift.driftState)}
          </Badge>
        ) : null}
        {setup.rrTarget ? (
          <Badge variant="glass" size="sm">
            {setup.rrTarget}R target
          </Badge>
        ) : null}
      </div>

      {setup.tags.length > 0 ? (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {setup.tags.slice(0, 3).map((tag) => (
            <span
              key={tag.id}
              className="inline-flex items-center gap-1 rounded-md border border-white/[0.05] bg-white/[0.02] px-1.5 py-0.5 text-[10px] text-muted-foreground"
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: tag.color }}
                aria-hidden
              />
              {tag.name}
            </span>
          ))}
          {setup.tags.length > 3 ? (
            <span className="text-[10px] text-muted-foreground">
              +{setup.tags.length - 3}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Tag className="h-3 w-3" />
            {setup.ruleCount} rule{setup.ruleCount === 1 ? "" : "s"}
          </span>
          <span>v{setup.currentVersion}</span>
        </div>
        <Button asChild size="sm" variant="ghost" className="group/btn">
          <Link href={`/playbook/${setup.id}`}>
            Open
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover/btn:translate-x-0.5" />
          </Link>
        </Button>
      </div>
    </GlassCard>
  );
}

export function summarizeTradeCount(n: number): string {
  return formatNumber(n, { notation: n >= 10000 ? "compact" : "standard" });
}
