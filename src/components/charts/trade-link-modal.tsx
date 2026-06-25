"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Link2,
  Loader2,
  Search,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn, formatCurrency } from "@/lib/utils";
import {
  ROLE_LABELS,
  type screenshotRoleEnum,
} from "@/lib/validators/chart";
import type { z } from "zod";

type ScreenshotRole = z.infer<typeof screenshotRoleEnum>;

interface TradeLink {
  id: string;
  tradeId: string;
  screenshotId: string;
  role: string;
  order: number;
  trade: {
    id: string;
    pair: string;
    direction: "LONG" | "SHORT";
    entryTime: string;
    pnl: string | null;
    pnlR: string | null;
    status: string;
  };
}

interface TradeListItem {
  id: string;
  pair: string;
  direction: "LONG" | "SHORT";
  entryTime: string;
  pnl: string | null;
  pnlR: string | null;
  status: string;
  account: { name: string; currency: string };
}

const ROLES: Array<{ value: ScreenshotRole; label: string }> = [
  { value: "HTF_CONTEXT", label: "HTF Context" },
  { value: "ENTRY", label: "Entry" },
  { value: "MID_TRADE", label: "Mid Trade" },
  { value: "EXIT", label: "Exit" },
  { value: "REVIEW", label: "Review" },
  { value: "ANNOTATED", label: "Annotated" },
  { value: "CONTEXT", label: "Context" },
  { value: "LTF", label: "LTF" },
  { value: "HTF", label: "HTF" },
];

interface TradeLinkModalProps {
  screenshotId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currency?: string;
}

function formatTime(value: string): string {
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatPnl(value: string | null): number {
  if (!value) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function TradeLinkModal({
  screenshotId,
  open,
  onOpenChange,
  currency = "USD",
}: TradeLinkModalProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [query, setQuery] = React.useState("");
  const [role, setRole] = React.useState<ScreenshotRole>("CONTEXT");

  const { data: linksData, isLoading: linksLoading } = useQuery<{ links: TradeLink[] }>({
    queryKey: ["chart-links", screenshotId],
    queryFn: async () => {
      const res = await fetch(`/api/charts/${screenshotId}/link-trade`);
      if (!res.ok) return { links: [] };
      return res.json();
    },
    enabled: open,
  });

  const { data: tradesData, isLoading: tradesLoading } = useQuery<{
    trades: TradeListItem[];
  }>({
    queryKey: ["trades-for-link", query],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (query) params.set("search", query);
      params.set("take", "20");
      const res = await fetch(`/api/trades?${params.toString()}`);
      if (!res.ok) return { trades: [] };
      return res.json();
    },
    enabled: open,
  });

  const linkMutation = useMutation({
    mutationFn: async (input: { tradeId: string; role: ScreenshotRole }) => {
      const res = await fetch(`/api/charts/${screenshotId}/link-trade`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(err?.error ?? "Could not link");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("Chart linked to trade");
      void queryClient.invalidateQueries({
        queryKey: ["chart-links", screenshotId],
      });
      void queryClient.invalidateQueries({ queryKey: ["chart", screenshotId] });
      void queryClient.invalidateQueries({ queryKey: ["charts"] });
      router.refresh();
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Link failed";
      toast.error(message);
    },
  });

  const unlinkMutation = useMutation({
    mutationFn: async (tradeId: string) => {
      const res = await fetch(
        `/api/charts/${screenshotId}/link-trade?tradeId=${encodeURIComponent(tradeId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(err?.error ?? "Could not unlink");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("Chart unlinked");
      void queryClient.invalidateQueries({
        queryKey: ["chart-links", screenshotId],
      });
      void queryClient.invalidateQueries({ queryKey: ["chart", screenshotId] });
      router.refresh();
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Unlink failed";
      toast.error(message);
    },
  });

  const trades = tradesData?.trades ?? [];
  const links = linksData?.links ?? [];
  const linkedTradeIds = new Set(links.map((l) => l.tradeId));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="xl" className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="h-4 w-4" aria-hidden /> Link to trade
          </DialogTitle>
          <DialogDescription>
            Attach this chart to a trade as HTF context, entry, mid, exit, or review.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Linked trades
            </p>
            {linksLoading ? (
              <div className="rounded-md border border-white/10 bg-white/[0.02] p-3 text-center text-xs text-muted-foreground">
                Loading…
              </div>
            ) : links.length === 0 ? (
              <div className="rounded-md border border-dashed border-white/[0.08] p-3 text-center text-xs text-muted-foreground">
                Not linked to any trade yet.
              </div>
            ) : (
              <ul className="space-y-1.5">
                {links.map((link) => {
                  const pnl = formatPnl(link.trade.pnl);
                  const isWinner = pnl > 0;
                  const isLoser = pnl < 0;
                  return (
                    <li
                      key={link.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-white/10 bg-white/[0.02] px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold">
                            {link.trade.pair}
                          </span>
                          <Badge variant="outline" size="sm">
                            {ROLE_LABELS[link.role as ScreenshotRole] ?? link.role}
                          </Badge>
                        </div>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {formatTime(link.trade.entryTime)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "text-xs font-numeric tabular-nums",
                          isWinner
                            ? "text-emerald-400"
                            : isLoser
                            ? "text-destructive"
                            : "text-muted-foreground"
                        )}
                      >
                        {formatCurrency(pnl, currency)}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => unlinkMutation.mutate(link.tradeId)}
                        disabled={unlinkMutation.isPending}
                        aria-label="Unlink"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Link to a trade
            </p>
            <div className="mb-2 flex items-center gap-2">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by pair, P&L, or notes…"
                  className="pl-9"
                />
              </div>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as ScreenshotRole)}
                className="h-10 rounded-md border border-white/10 bg-zinc-950/40 px-2 text-sm"
                aria-label="Screenshot role"
              >
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
            {tradesLoading ? (
              <div className="flex h-32 items-center justify-center">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              </div>
            ) : trades.length === 0 ? (
              <div className="rounded-md border border-dashed border-white/[0.08] p-3 text-center text-xs text-muted-foreground">
                No trades match.
              </div>
            ) : (
              <ul className="max-h-64 space-y-1.5 overflow-y-auto">
                {trades.map((trade) => {
                  const pnl = formatPnl(trade.pnl);
                  const isWinner = pnl > 0;
                  const isLoser = pnl < 0;
                  const isLinked = linkedTradeIds.has(trade.id);
                  return (
                    <li
                      key={trade.id}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-md border border-white/10 bg-white/[0.02] px-3 py-2 transition-colors",
                        isLinked
                          ? "opacity-50"
                          : "hover:border-primary/40 hover:bg-primary/5"
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold">
                            {trade.pair}
                          </span>
                          <span
                            className={cn(
                              "inline-flex h-5 w-5 items-center justify-center rounded-md",
                              trade.direction === "LONG"
                                ? "bg-success/15 text-success"
                                : "bg-destructive/15 text-destructive"
                            )}
                            aria-hidden
                          >
                            {trade.direction === "LONG" ? (
                              <TrendingUp className="h-3 w-3" />
                            ) : (
                              <TrendingDown className="h-3 w-3" />
                            )}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {trade.account.name}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {formatTime(trade.entryTime)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "text-xs font-numeric tabular-nums",
                          isWinner
                            ? "text-emerald-400"
                            : isLoser
                            ? "text-destructive"
                            : "text-muted-foreground"
                        )}
                      >
                        {formatCurrency(pnl, trade.account.currency)}
                      </span>
                      <Button
                        type="button"
                        variant={isLinked ? "ghost" : "outline"}
                        size="sm"
                        disabled={isLinked || linkMutation.isPending}
                        onClick={() =>
                          linkMutation.mutate({ tradeId: trade.id, role })
                        }
                      >
                        {isLinked ? "Linked" : "Link"}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-2 text-[11px] text-muted-foreground">
              Can&apos;t find the trade? <Link href="/trades/new" className="text-primary hover:underline">Log a new trade</Link>.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
