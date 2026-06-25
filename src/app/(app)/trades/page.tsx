import Link from "next/link";
import { Plus, Sparkles } from "lucide-react";

import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getTradeStats,
  listAccounts,
  listOpenTrades,
  listSetups,
  listTrades,
  listRecentTags,
} from "@/lib/queries/trades";
import { tradeFiltersSchema, type TradeFilters } from "@/lib/validators/trade";
import { TradeList } from "@/components/trades/trade-list";
import { TradeStatsRow } from "@/components/trades/trade-stats";
import { TradeFiltersBar } from "@/components/trades/trade-filters";
import { TradeEmptyState } from "@/components/trades/trade-empty";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Record<string, string | string[] | undefined>;
}

function parseFilters(
  params: PageProps["searchParams"]
): { filters: TradeFilters; activeTab: "all" | "open" | "closed" } {
  const filters: TradeFilters = {};
  const get = (key: string): string | undefined => {
    const v = params[key];
    return typeof v === "string" ? v : undefined;
  };
  const getAll = (key: string): string[] => {
    const v = params[key];
    if (Array.isArray(v)) return v;
    if (typeof v === "string") return [v];
    return [];
  };
  const pair = getAll("pair");
  if (pair.length > 0) {
    const result = tradeFiltersSchema.shape.pair.safeParse(pair);
    if (result.success) filters.pair = result.data;
  }
  const direction = get("direction");
  if (direction === "LONG" || direction === "SHORT") {
    filters.direction = direction;
  }
  const accountId = get("accountId");
  if (accountId) filters.accountId = accountId;
  const setupId = get("setupId");
  if (setupId) filters.setupId = setupId;
  const pnlSign = get("pnlSign");
  if (pnlSign === "positive" || pnlSign === "negative") {
    filters.pnlSign = pnlSign;
  }
  const dateFrom = get("dateFrom");
  if (dateFrom) {
    const d = new Date(dateFrom);
    if (!Number.isNaN(d.getTime())) filters.dateFrom = d;
  }
  const dateTo = get("dateTo");
  if (dateTo) {
    const d = new Date(dateTo);
    if (!Number.isNaN(d.getTime())) filters.dateTo = d;
  }
  const search = get("search");
  if (search) filters.search = search;
  const minConfidence = get("minConfidence");
  if (minConfidence) {
    const n = Number(minConfidence);
    if (Number.isFinite(n)) filters.minConfidence = n;
  }
  const maxConfidence = get("maxConfidence");
  if (maxConfidence) {
    const n = Number(maxConfidence);
    if (Number.isFinite(n)) filters.maxConfidence = n;
  }
  const sort = get("sort");
  if (sort === "entryTime:desc" || sort === "entryTime:asc" || sort === "pnl:desc" || sort === "pnl:asc" || sort === "rr:desc") {
    filters.sort = sort;
  }

  const tab = get("tab");
  const activeTab: "all" | "open" | "closed" =
    tab === "open" || tab === "closed" ? tab : "closed";

  return { filters, activeTab };
}

export default async function TradesPage({ searchParams }: PageProps) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return null;
  }

  const { filters, activeTab } = parseFilters(searchParams);

  const [closedResult, openResult, stats, accounts, setups, recentTags] =
    await Promise.all([
      listTrades({
        ...filters,
        status: activeTab === "open" ? "OPEN" : activeTab === "closed" ? "CLOSED" : undefined,
        take: 100,
      }),
      activeTab === "all" ? listOpenTrades() : Promise.resolve(null),
      getTradeStats({}),
      listAccounts(),
      listSetups(),
      listRecentTags(20),
    ]);

  const trades = activeTab === "all"
    ? [...openResult!.filter((t) => !closedResult.trades.some((c) => c.id === t.id)), ...closedResult.trades]
    : closedResult.trades;
  const total = activeTab === "all"
    ? (openResult?.length ?? 0) + closedResult.total
    : closedResult.total;

  const primaryCurrency = accounts[0]?.currency ?? "USD";
  const accountOptions = accounts.map((a) => ({ id: a.id, name: a.name }));
  const setupOptions = setups.map((s) => ({ id: s.id, name: s.name }));

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Trade Log
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Every decision, recorded.
          </h1>
          <p className="text-sm text-muted-foreground">
            {total} {activeTab === "open" ? "open" : activeTab === "closed" ? "closed" : ""} trade
            {total === 1 ? "" : "s"} on this view. Honest data is the only path
            to a sharp edge.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild>
            <Link href="/trades/new">
              <Plus className="h-4 w-4" aria-hidden />
              Log trade
            </Link>
          </Button>
        </div>
      </header>

      <TradeStatsRow stats={stats} currency={primaryCurrency} />

      <Tabs value={activeTab} className="w-full">
        <TabsList variant="pills" className="w-full justify-start">
          <TabsTrigger value="closed" asChild>
            <Link href="/trades?tab=closed">Closed</Link>
          </TabsTrigger>
          <TabsTrigger value="open" asChild>
            <Link href="/trades?tab=open">Open positions</Link>
          </TabsTrigger>
          <TabsTrigger value="all" asChild>
            <Link href="/trades?tab=all">All</Link>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <TradeFiltersBar
        accounts={accountOptions}
        setups={setupOptions}
        initialFilters={filters}
      />

      {trades.length === 0 ? (
        <TradeEmptyState
          hasFilters={Object.values(filters).some(
            (v) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0)
          )}
        />
      ) : (
        <TradeList
          trades={trades}
          currency={primaryCurrency}
          isLoading={false}
        />
      )}

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Showing {trades.length} of {total} trade{total === 1 ? "" : "s"}
        </span>
        {recentTags.length > 0 ? (
          <span className="inline-flex items-center gap-1">
            <Sparkles className="h-3 w-3" aria-hidden />
            {recentTags.length} tag{recentTags.length === 1 ? "" : "s"} in your library
          </span>
        ) : null}
      </div>
    </div>
  );
}
