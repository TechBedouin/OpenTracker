"use client";

import * as React from "react";
import Link from "next/link";
import { Eye, MoreHorizontal, Pencil, TrendingDown, TrendingUp, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GlassCard } from "@/components/ui/glass";
import { cn, formatCurrency } from "@/lib/utils";
import {
  DIRECTION_LABELS,
  EMOTION_LABELS,
  PAIR_LABELS,
  SESSION_LABELS,
  TRADE_STATUS_LABELS,
  type directionEnum,
  type emotionEnum,
  type letterGradeEnum,
  type pairEnum,
  type sessionEnum,
  type tradeStatusEnum,
} from "@/lib/validators/trade";
import type { TradeWithRelations } from "@/lib/queries/trades";

interface TradeCardProps {
  trade: TradeWithRelations;
  currency: string;
  onDelete?: (id: string) => void;
}

function formatPnl(value: { toString(): string } | null | undefined): number {
  if (!value) return 0;
  const n = Number(value.toString());
  return Number.isFinite(n) ? n : 0;
}

function formatR(value: { toString(): string } | null | undefined): number {
  if (!value) return 0;
  const n = Number(value.toString());
  return Number.isFinite(n) ? n : 0;
}

function gradeVariant(
  grade: (typeof letterGradeEnum.options)[number] | null
): "grade-a" | "grade-b" | "grade-c" | "grade-d" | "outline" {
  switch (grade) {
    case "A_PLUS":
    case "A":
      return "grade-a";
    case "B":
      return "grade-b";
    case "C":
      return "grade-c";
    case "D":
    case "F":
      return "grade-d";
    default:
      return "outline";
  }
}

function gradeLabel(grade: (typeof letterGradeEnum.options)[number] | null) {
  if (!grade) return "Ungraded";
  switch (grade) {
    case "A_PLUS":
      return "A+";
    case "A":
      return "A";
    case "B":
      return "B";
    case "C":
      return "C";
    case "D":
      return "D";
    case "F":
      return "F";
    default:
      return "Ungraded";
  }
}

function statusVariant(
  status: (typeof tradeStatusEnum.options)[number]
): "default" | "success" | "warning" | "info" {
  switch (status) {
    case "OPEN":
      return "info";
    case "CLOSED":
      return "success";
    case "CANCELLED":
      return "warning";
    default:
      return "default";
  }
}

function directionVariant(direction: (typeof directionEnum.options)[number]) {
  return direction === "LONG" ? "success" : "destructive";
}

function formatTime(value: Date | string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatShortDate(value: Date | string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getEmotionLabel(
  value: (typeof emotionEnum.options)[number] | null | undefined
) {
  return value ? EMOTION_LABELS[value] : null;
}

export function TradeCard({ trade, currency, onDelete }: TradeCardProps) {
  const pnl = formatPnl(trade.pnl);
  const r = formatR(trade.pnlR);
  const direction = trade.direction;
  const isWinner = pnl > 0;
  const isLoser = pnl < 0;
  const status = trade.status;
  const pairLabel = PAIR_LABELS[trade.pair as (typeof pairEnum.options)[number]];
  const sessionLabel =
    SESSION_LABELS[trade.session as (typeof sessionEnum.options)[number]];
  const grade = trade.grade ?? trade.processGrade ?? null;
  const emotionEntry = getEmotionLabel(
    trade.emotionEntry as (typeof emotionEnum.options)[number]
  );
  const tags = trade.tags ?? [];
  const screenshotCount = trade.tradeScreenshots.length;

  return (
    <GlassCard interactive className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-md",
              direction === "LONG"
                ? "bg-success/15 text-success"
                : "bg-destructive/15 text-destructive"
            )}
            aria-hidden
          >
            {direction === "LONG" ? (
              <TrendingUp className="h-4 w-4" />
            ) : (
              <TrendingDown className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-numeric text-sm font-semibold tracking-tight">
                {pairLabel}
              </h3>
              <Badge variant={directionVariant(direction)} size="sm">
                {DIRECTION_LABELS[direction]}
              </Badge>
              <Badge variant={statusVariant(status)} size="sm">
                {TRADE_STATUS_LABELS[status]}
              </Badge>
              <Badge variant={gradeVariant(grade)} size="sm">
                {gradeLabel(grade)}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatTime(trade.entryTime)} · {sessionLabel} · {trade.account.name}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="text-right">
            <p
              className={cn(
                "font-numeric text-lg font-semibold tabular-nums",
                isWinner
                  ? "text-emerald-400"
                  : isLoser
                  ? "text-destructive"
                  : "text-muted-foreground"
              )}
            >
              {pnl === 0 && status === "OPEN" ? "—" : formatCurrency(pnl, currency)}
            </p>
            <p
              className={cn(
                "font-numeric text-xs tabular-nums",
                r > 0
                  ? "text-emerald-400"
                  : r < 0
                  ? "text-destructive"
                  : "text-muted-foreground"
              )}
            >
              {r === 0 ? "0.00R" : `${r > 0 ? "+" : ""}${r.toFixed(2)}R`}
            </p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Trade actions">
                <MoreHorizontal className="h-4 w-4" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link href={`/trades/${trade.id}`}>
                  <Eye className="h-3.5 w-3.5" aria-hidden /> View
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/trades/${trade.id}/edit`}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                </Link>
              </DropdownMenuItem>
              {onDelete ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={(event) => {
                      event.preventDefault();
                      onDelete(trade.id);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <div>
          <p className="uppercase tracking-wider text-muted-foreground">Entry</p>
          <p className="font-numeric font-semibold tabular-nums">
            {Number(trade.entry).toString()}
          </p>
        </div>
        <div>
          <p className="uppercase tracking-wider text-muted-foreground">SL</p>
          <p className="font-numeric font-semibold tabular-nums">
            {Number(trade.stopLoss).toString()}
          </p>
        </div>
        <div>
          <p className="uppercase tracking-wider text-muted-foreground">Lot</p>
          <p className="font-numeric font-semibold tabular-nums">
            {Number(trade.lotSize).toString()}
          </p>
        </div>
        <div>
          <p className="uppercase tracking-wider text-muted-foreground">Conf</p>
          <p className="font-numeric font-semibold tabular-nums">
            {trade.confidenceEntry}/10
          </p>
        </div>
      </div>
      {trade.whyITookThis ? (
        <p className="mt-3 line-clamp-2 text-xs text-muted-foreground">
          {trade.whyITookThis}
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
        {emotionEntry ? (
          <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5">
            {emotionEntry}
          </span>
        ) : null}
        {trade.exit ? (
          <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5">
            Exit {Number(trade.exit).toString()}
          </span>
        ) : null}
        {trade.exitTime ? (
          <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5">
            {formatShortDate(trade.exitTime)}
          </span>
        ) : null}
        {screenshotCount > 0 ? (
          <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5">
            {screenshotCount} img
          </span>
        ) : null}
      </div>
      {tags.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1">
          {tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="rounded-md border border-white/10 bg-white/[0.02] px-1.5 py-0.5 text-[10px] text-muted-foreground"
            >
              #{tag}
            </span>
          ))}
          {tags.length > 4 ? (
            <span className="rounded-md px-1 py-0.5 text-[10px] text-muted-foreground">
              +{tags.length - 4}
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="mt-3 flex items-center justify-between">
        <Link
          href={`/trades/${trade.id}`}
          className="text-xs text-primary hover:underline"
        >
          View detail →
        </Link>
        {trade.regretScore !== null ? (
          <span className="text-[11px] text-muted-foreground">
            Regret {trade.regretScore}/10
          </span>
        ) : null}
      </div>
    </GlassCard>
  );
}
