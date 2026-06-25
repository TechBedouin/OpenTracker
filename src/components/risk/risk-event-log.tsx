"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  History,
  Shield,
  TrendingUp,
  Zap,
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn, formatCurrency, formatPercent } from "@/lib/utils";

export type RiskEventType =
  | "PRE_TRADE_VALIDATION"
  | "DAILY_RESET"
  | "WEEKLY_RESET"
  | "LOCKOUT_TRIGGERED"
  | "LOCKOUT_LIFTED"
  | "KELLY_RECALC"
  | "RULE_DEVIATION";

export interface RiskEventItem {
  id: string;
  type: string;
  amount: number | null;
  pctOfEquity: number | null;
  payload: unknown;
  occurredAt: Date | string;
}

export interface RiskEventLogProps {
  events: ReadonlyArray<RiskEventItem>;
  className?: string;
  maxHeight?: number;
}

export function RiskEventLog({ events, className, maxHeight = 420 }: RiskEventLogProps) {
  if (events.length === 0) {
    return (
      <Card variant="glass" className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="h-4 w-4 text-primary" aria-hidden />
            Risk Event Log
          </CardTitle>
          <CardDescription>
            Append-only ledger of validations, lockouts, and rule deviations.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-dashed border-white/[0.08] bg-zinc-900/20 p-6 text-center text-sm text-muted-foreground">
            No events yet. Run a pre-trade check to seed the ledger.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card variant="glass" className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <History className="h-4 w-4 text-primary" aria-hidden />
          Risk Event Log
        </CardTitle>
        <CardDescription>
          Append-only ledger. Latest {events.length} events.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea style={{ maxHeight }} className="px-6 pb-6">
          <ol className="space-y-2">
            {events.map((event, index) => (
              <EventRow key={event.id} event={event} index={index} />
            ))}
          </ol>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

interface EventRowProps {
  event: RiskEventItem;
  index: number;
}

function EventRow({ event, index }: EventRowProps) {
  const meta = describeEvent(event);
  const date = typeof event.occurredAt === "string" ? new Date(event.occurredAt) : event.occurredAt;
  return (
    <motion.li
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25, delay: index * 0.03 }}
      className="flex items-start gap-3 rounded-lg border border-white/[0.04] bg-zinc-900/30 p-3"
    >
      <div className={cn("mt-0.5 rounded-md p-1.5", meta.iconWrap)}>
        <meta.icon className="h-3.5 w-3.5" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-medium text-foreground">{meta.title}</span>
            <Badge variant={meta.badgeVariant} size="sm">
              {meta.tag}
            </Badge>
          </div>
          <time className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {formatRelative(date)}
          </time>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">{meta.description}</p>
        {event.amount !== null ? (
          <div className="mt-1 flex items-center gap-3 text-xs">
            <span className="text-muted-foreground">Amount</span>
            <span className="font-numeric tabular-nums text-foreground/90">
              {formatCurrency(event.amount)}
            </span>
            {event.pctOfEquity !== null ? (
              <>
                <span className="text-muted-foreground">Equity</span>
                <span className="font-numeric tabular-nums text-foreground/90">
                  {formatPercent(event.pctOfEquity, { maximumFractionDigits: 2 })}
                </span>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
      <ChevronRight className="mt-0.5 h-3.5 w-3.5 text-muted-foreground/40" aria-hidden />
    </motion.li>
  );
}

function describeEvent(event: RiskEventItem) {
  switch (event.type) {
    case "PRE_TRADE_VALIDATION":
      return {
        icon: Shield,
        iconWrap: "bg-primary/15 text-primary",
        badgeVariant: "default" as const,
        tag: "Validated",
        title: "Pre-trade validation",
        description: extractSummary(event.payload) ?? "Pre-trade check completed.",
      };
    case "DAILY_RESET":
      return {
        icon: TrendingUp,
        iconWrap: "bg-success/15 text-success",
        badgeVariant: "success" as const,
        tag: "Reset",
        title: "Daily reset",
        description: "Daily drawdown counters cleared.",
      };
    case "WEEKLY_RESET":
      return {
        icon: TrendingUp,
        iconWrap: "bg-success/15 text-success",
        badgeVariant: "success" as const,
        tag: "Reset",
        title: "Weekly reset",
        description: "Weekly drawdown counters cleared.",
      };
    case "LOCKOUT_TRIGGERED":
      return {
        icon: AlertCircle,
        iconWrap: "bg-destructive/15 text-destructive",
        badgeVariant: "destructive" as const,
        tag: "Lockout",
        title: "Lockout triggered",
        description: extractSummary(event.payload) ?? "Trading locked out.",
      };
    case "LOCKOUT_LIFTED":
      return {
        icon: CheckCircle2,
        iconWrap: "bg-success/15 text-success",
        badgeVariant: "success" as const,
        tag: "Lifted",
        title: "Lockout lifted",
        description: "Trading enabled again.",
      };
    case "KELLY_RECALC":
      return {
        icon: Activity,
        iconWrap: "bg-info/15 text-info",
        badgeVariant: "info" as const,
        tag: "Kelly",
        title: "Kelly recalculated",
        description: extractSummary(event.payload) ?? "Kelly fractions updated.",
      };
    case "RULE_DEVIATION":
      return {
        icon: AlertTriangle,
        iconWrap: "bg-warning/15 text-warning",
        badgeVariant: "warning" as const,
        tag: "Deviation",
        title: "Rule deviation",
        description: extractSummary(event.payload) ?? "Plan vs actual diverged.",
      };
    default:
      return {
        icon: Zap,
        iconWrap: "bg-muted text-muted-foreground",
        badgeVariant: "outline" as const,
        tag: event.type,
        title: "Risk event",
        description: extractSummary(event.payload) ?? "Risk engine event recorded.",
      };
  }
}

function extractSummary(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const candidate = (payload as { summary?: unknown; message?: unknown }).summary ??
    (payload as { message?: unknown }).message;
  if (typeof candidate === "string" && candidate.length > 0) return candidate;
  return null;
}

function formatRelative(date: Date): string {
  const diff = Date.now() - date.getTime();
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return "just now";
  if (diff < hour) return `${Math.floor(diff / minute)}m ago`;
  if (diff < day) return `${Math.floor(diff / hour)}h ago`;
  if (diff < 7 * day) return `${Math.floor(diff / day)}d ago`;
  return date.toLocaleDateString();
}
