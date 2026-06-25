"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LayoutGrid, List, MoreHorizontal, Pencil, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { TradeCard } from "@/components/trades/trade-card";
import { cn, formatCurrency } from "@/lib/utils";
import {
  DIRECTION_LABELS,
  PAIR_LABELS,
  SESSION_LABELS,
  TRADE_STATUS_LABELS,
  type letterGradeEnum,
  type pairEnum,
  type sessionEnum,
  type tradeStatusEnum,
} from "@/lib/validators/trade";
import type { TradeWithRelations } from "@/lib/queries/trades";

type ViewMode = "table" | "grid";

const VIEW_STORAGE_KEY = "edge.trades.view";

function gradeVariant(grade: (typeof letterGradeEnum.options)[number] | null) {
  switch (grade) {
    case "A_PLUS":
    case "A":
      return "grade-a" as const;
    case "B":
      return "grade-b" as const;
    case "C":
      return "grade-c" as const;
    case "D":
    case "F":
      return "grade-d" as const;
    default:
      return "outline" as const;
  }
}

function gradeLabel(grade: (typeof letterGradeEnum.options)[number] | null) {
  if (!grade) return "—";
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
      return "—";
  }
}

function statusVariant(status: (typeof tradeStatusEnum.options)[number]) {
  switch (status) {
    case "OPEN":
      return "info" as const;
    case "CLOSED":
      return "success" as const;
    case "CANCELLED":
      return "warning" as const;
    default:
      return "default" as const;
  }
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

function formatDateTime(value: Date | string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface TradeListProps {
  trades: TradeWithRelations[];
  currency: string;
  onDelete?: (id: string) => void;
  isLoading?: boolean;
}

function TradeRow({
  trade,
  currency,
  onDelete,
}: {
  trade: TradeWithRelations;
  currency: string;
  onDelete?: (id: string) => void;
}) {
  const pnl = formatPnl(trade.pnl);
  const r = formatR(trade.pnlR);
  const grade = trade.grade ?? trade.processGrade ?? null;
  const pairLabel = PAIR_LABELS[trade.pair as (typeof pairEnum.options)[number]];
  const sessionLabel =
    SESSION_LABELS[trade.session as (typeof sessionEnum.options)[number]];
  const isWinner = pnl > 0;
  const isLoser = pnl < 0;
  const screenshotCount = trade.tradeScreenshots.length;

  return (
    <div className="grid grid-cols-12 items-center gap-3 rounded-lg border border-white/[0.04] bg-zinc-950/40 px-3 py-2.5 transition-colors hover:border-white/10 hover:bg-zinc-900/50">
      <div className="col-span-3 flex items-center gap-2 min-w-0">
        <span
          className={cn(
            "inline-flex h-7 w-7 items-center justify-center rounded-md",
            trade.direction === "LONG"
              ? "bg-success/15 text-success"
              : "bg-destructive/15 text-destructive"
          )}
          aria-hidden
        >
          {trade.direction === "LONG" ? (
            <TrendingUp className="h-3.5 w-3.5" />
          ) : (
            <TrendingDown className="h-3.5 w-3.5" />
          )}
        </span>
        <div className="min-w-0">
          <Link
            href={`/trades/${trade.id}`}
            className="block truncate text-sm font-medium hover:text-primary"
          >
            {pairLabel}{" "}
            <span className="text-xs text-muted-foreground">
              · {DIRECTION_LABELS[trade.direction]}
            </span>
          </Link>
          <p className="truncate text-[11px] text-muted-foreground">
            {formatDateTime(trade.entryTime)} · {sessionLabel}
          </p>
        </div>
      </div>
      <div className="col-span-2 hidden text-xs sm:block">
        <p className="truncate text-foreground">{trade.account.name}</p>
        <p className="truncate text-[11px] text-muted-foreground">
          {Number(trade.entry).toString()} → {Number(trade.stopLoss).toString()}
        </p>
      </div>
      <div className="col-span-1 hidden text-center text-xs sm:block">
        <p className="font-numeric font-semibold tabular-nums">
          {Number(trade.lotSize).toString()}
        </p>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
          {trade.confidenceEntry}/10
        </p>
      </div>
      <div className="col-span-2 text-right">
        <p
          className={cn(
            "font-numeric text-sm font-semibold tabular-nums",
            isWinner
              ? "text-emerald-400"
              : isLoser
              ? "text-destructive"
              : "text-muted-foreground"
          )}
        >
          {pnl === 0 && trade.status === "OPEN"
            ? "—"
            : formatCurrency(pnl, currency)}
        </p>
        <p
          className={cn(
            "font-numeric text-[11px] tabular-nums",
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
      <div className="col-span-2 hidden flex-wrap items-center gap-1 sm:flex">
        <Badge variant={statusVariant(trade.status)} size="sm">
          {TRADE_STATUS_LABELS[trade.status]}
        </Badge>
        <Badge variant={gradeVariant(grade)} size="sm">
          {gradeLabel(grade)}
        </Badge>
        {screenshotCount > 0 ? (
          <span className="text-[10px] text-muted-foreground">
            · {screenshotCount} img
          </span>
        ) : null}
      </div>
      <div className="col-span-2 flex items-center justify-end gap-1.5">
        <Button asChild variant="ghost" size="icon-sm" aria-label="View trade">
          <Link href={`/trades/${trade.id}`}>
            <Pencil className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </Button>
        {onDelete ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="More actions">
                <MoreHorizontal className="h-4 w-4" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link href={`/trades/${trade.id}`}>View detail</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/trades/${trade.id}/edit`}>Edit</Link>
              </DropdownMenuItem>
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
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
    </div>
  );
}

export function TradeList({
  trades,
  currency,
  isLoading,
}: TradeListProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [view, setView] = React.useState<ViewMode>("table");

  React.useEffect(() => {
    try {
      const stored = window.localStorage.getItem(VIEW_STORAGE_KEY);
      if (stored === "grid" || stored === "table") {
        setView(stored);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function setAndPersistView(next: ViewMode) {
    setView(next);
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/trades/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const err = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(err?.error ?? "Could not delete trade");
      }
      return id;
    },
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: ["trades"] });
      queryClient.invalidateQueries({ queryKey: ["trade-stats"] });
      toast.success("Trade deleted");
      if (router) {
        router.refresh();
      }
      void id;
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Delete failed";
      toast.error(message);
    },
  });

  function handleDelete(id: string) {
    if (typeof window === "undefined") return;
    const confirmed = window.confirm(
      "Delete this trade permanently? This cannot be undone."
    );
    if (confirmed) {
      deleteMutation.mutate(id);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, idx) => (
          <Skeleton key={idx} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (trades.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end gap-1">
        <span className="mr-2 text-xs text-muted-foreground">View</span>
        <Button
          type="button"
          variant={view === "table" ? "default" : "ghost"}
          size="icon-sm"
          onClick={() => setAndPersistView("table")}
          aria-label="Table view"
          aria-pressed={view === "table"}
        >
          <List className="h-4 w-4" aria-hidden />
        </Button>
        <Button
          type="button"
          variant={view === "grid" ? "default" : "ghost"}
          size="icon-sm"
          onClick={() => setAndPersistView("grid")}
          aria-label="Grid view"
          aria-pressed={view === "grid"}
        >
          <LayoutGrid className="h-4 w-4" aria-hidden />
        </Button>
      </div>
      {view === "table" ? (
        <div className="rounded-2xl border border-white/[0.04] bg-zinc-950/30 p-1.5">
          <div className="grid grid-cols-12 gap-3 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <div className="col-span-3">Trade</div>
            <div className="col-span-2 hidden sm:block">Account / Levels</div>
            <div className="col-span-1 hidden text-center sm:block">Lot · Conf</div>
            <div className="col-span-2 text-right">P&amp;L / R</div>
            <div className="col-span-2 hidden sm:block">Status</div>
            <div className="col-span-2 text-right">Actions</div>
          </div>
          <div className="space-y-1.5">
            {trades.map((trade) => (
              <TradeRow
                key={trade.id}
                trade={trade}
                currency={currency}
                onDelete={handleDelete}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {trades.map((trade) => (
            <TradeCard
              key={trade.id}
              trade={trade}
              currency={currency}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
