import { redirect } from "next/navigation";
import { BarChart3 } from "lucide-react";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getAnalyticsOverview, getBehavioralEvents, getSegmentation } from "@/lib/queries/analytics";
import { analyticsRangePresetEnum } from "@/lib/validators/analytics";
import type { analyticsFiltersSchema } from "@/lib/validators/analytics";
import { listAccounts, listSetups } from "@/lib/queries/trades";
import { AnalyticsFiltersBar } from "@/components/analytics/analytics-filters";
import { EquityCurveHero } from "@/components/analytics/equity-curve-hero";
import { KPIGrid } from "@/components/analytics/kpi-grid";
import { AsymmetryScoreCard } from "@/components/analytics/asymmetry-score-card";
import { BehaviorTaxCounter } from "@/components/analytics/behavior-tax-counter";
import { StreakDisplay } from "@/components/analytics/streak-display";
import { TimeInTradeScatter } from "@/components/analytics/time-in-trade-scatter";
import { RDistributionChart } from "@/components/analytics/r-multiple-distribution";
import { CalendarHeatmap } from "@/components/analytics/calendar-heatmap";
import { SegmentationTable } from "@/components/analytics/segmentation-table";
import { RegimeMatrixView } from "@/components/analytics/regime-matrix";
import { SetupDecayDetector } from "@/components/analytics/setup-decay-detector";
import { RegretAnalysis } from "@/components/analytics/regret-analysis";
import { BehavioralInsightsPanel } from "@/components/analytics/behavioral-insights-panel";
import { WhatIfSimulator } from "@/components/analytics/what-if-simulator";
import { AnalyticsEmpty } from "@/components/analytics/analytics-empty";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Record<string, string | string[] | undefined>;
}

function parseFilters(
  params: PageProps["searchParams"]
): { filters: ReturnType<typeof analyticsFiltersSchema.parse>; range: (typeof analyticsRangePresetEnum.options)[number] } {
  const rangeRaw = typeof params.range === "string" ? params.range : "30D";
  const range = (analyticsRangePresetEnum.options.find((r) => r === rangeRaw) ??
    "30D") as (typeof analyticsRangePresetEnum.options)[number];

  const pairRaw = Array.isArray(params.pair) ? params.pair : params.pair ? [params.pair] : [];
  const sessionRaw = Array.isArray(params.session)
    ? params.session
    : params.session
      ? [params.session]
      : [];

  const dir = typeof params.direction === "string" ? params.direction : undefined;
  const accountId = typeof params.accountId === "string" ? params.accountId : undefined;
  const setupId = typeof params.setupId === "string" ? params.setupId : undefined;

  const dateFromStr = typeof params.dateFrom === "string" ? params.dateFrom : undefined;
  const dateToStr = typeof params.dateTo === "string" ? params.dateTo : undefined;
  const dateFrom = dateFromStr ? new Date(dateFromStr) : undefined;
  const dateTo = dateToStr ? new Date(dateToStr) : undefined;

  return {
    filters: {
      range,
      pair: pairRaw.length > 0
        ? (pairRaw.filter((p) => p.length > 0) as never)
        : undefined,
      session: sessionRaw.length > 0
        ? (sessionRaw.filter((s) => s.length > 0) as never)
        : undefined,
      direction: dir === "LONG" || dir === "SHORT" ? dir : undefined,
      accountId,
      setupId,
      dateFrom,
      dateTo,
    },
    range,
  };
}

async function getAccountBalances(userId: string) {
  const account = await prisma.account.findFirst({
    where: { userId, archivedAt: null },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      currency: true,
      startingBalance: true,
      currentBalance: true,
    },
  });
  if (!account) return null;
  return {
    id: account.id,
    name: account.name,
    currency: account.currency,
    startingBalance: account.startingBalance ? Number(account.startingBalance.toString()) : 0,
    currentBalance: account.currentBalance ? Number(account.currentBalance.toString()) : 0,
  };
}

export default async function PerformanceLabPage({ searchParams }: PageProps) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/sign-in");
  }
  const { filters, range } = parseFilters(searchParams);
  const [overview, segmentation, behavioral, accounts, setups, primaryAccount] = await Promise.all([
    getAnalyticsOverview(session.user.id, filters),
    getSegmentation(session.user.id, filters),
    getBehavioralEvents(session.user.id, filters, { windowDays: 30 }),
    listAccounts(),
    listSetups(),
    getAccountBalances(session.user.id),
  ]);

  const accountOptions = accounts.map((a) => ({ id: a.id, name: a.name }));
  const setupOptions = setups.map((s) => ({ id: s.id, name: s.name }));
  const hasTrades = overview.tradeCount > 0;
  const hasActiveFilters = Object.entries(filters).some(
    ([key, value]) =>
      key !== "range" &&
      value !== undefined &&
      value !== null &&
      value !== "" &&
      !(Array.isArray(value) && value.length === 0)
  );

  if (!hasTrades) {
    return (
      <div className="space-y-6">
        <header className="space-y-1">
          <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <BarChart3 className="h-3.5 w-3.5" aria-hidden />
            Performance Lab
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            The truth machine
          </h1>
          <p className="text-sm text-muted-foreground">
            Equity curve, KPIs, behavior tax, regime fit, and what-ifs. Computed
            from your real trades.
          </p>
        </header>
        <AnalyticsFiltersBar
          accounts={accountOptions}
          setups={setupOptions}
          initialFilters={filters}
          initialRange={range}
        />
        <AnalyticsEmpty hasFilters={hasActiveFilters} />
      </div>
    );
  }

  const calendarDays = buildCalendarDays(overview.equity.points, overview.kpis.totalTrades);
  const calendarStart = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);

  const startingBalance = primaryAccount?.currentBalance ?? 10000;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <BarChart3 className="h-3.5 w-3.5" aria-hidden />
            Performance Lab
            {primaryAccount ? (
              <span className="text-muted-foreground">· {primaryAccount.name}</span>
            ) : null}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            The truth machine
          </h1>
          <p className="text-sm text-muted-foreground">
            {overview.tradeCount} trade{overview.tradeCount === 1 ? "" : "s"} in
            the last {overview.rangeDays} day
            {overview.rangeDays === 1 ? "" : "s"}. Equity, behavior, and edge
            quality, all in one view.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>
            Net P&amp;L{" "}
            <span
              className={
                overview.kpis.totalPnl >= 0
                  ? "font-numeric font-semibold tabular-nums text-success"
                  : "font-numeric font-semibold tabular-nums text-destructive"
              }
            >
              {overview.kpis.totalPnl >= 0 ? "+" : ""}
              {formatMoney(overview.kpis.totalPnl, overview.primaryCurrency)}
            </span>
          </span>
          <span className="inline-flex h-1.5 w-1.5 rounded-full bg-success shadow-glow-emerald" aria-hidden />
        </div>
      </header>

      <AnalyticsFiltersBar
        accounts={accountOptions}
        setups={setupOptions}
        initialFilters={filters}
        initialRange={range}
      />

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <EquityCurveHero
            data={overview.equity.points}
            startingBalance={startingBalance}
            currency={overview.primaryCurrency}
          />
        </div>
        <AsymmetryScoreCard score={overview.asymmetry} />
      </section>

      <section>
        <KPIGrid
          kpis={overview.kpis}
          currency={overview.primaryCurrency}
        />
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <BehaviorTaxCounter
            report={overview.behaviorTax}
            currency={overview.primaryCurrency}
          />
        </div>
        <StreakDisplay data={overview.streaks} />
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <CalendarHeatmap
          days={calendarDays}
          startDate={calendarStart}
        />
        <RDistributionChart data={overview.distribution} />
      </section>

      <section>
        <SegmentationTable
          report={segmentation}
          currency={overview.primaryCurrency}
        />
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <TimeInTradeScatter data={overview.timeInTrade} />
        <RegretAnalysis report={overview.regret} currency={overview.primaryCurrency} />
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <RegimeMatrixView matrix={overview.regimeMatrix} />
        <SetupDecayDetector scan={overview.decay} />
      </section>

      <section className="grid grid-cols-1 gap-6">
        <BehavioralInsightsPanel
          report={behavioral}
          coinFlips={overview.coinFlips}
          currency={overview.primaryCurrency}
        />
      </section>

      <section>
        <WhatIfSimulator
          currency={overview.primaryCurrency}
          defaultStartingBalance={startingBalance}
          defaultAccountId={primaryAccount?.id ?? null}
          defaultRangeDays={overview.rangeDays}
        />
      </section>
    </div>
  );
}

function formatMoney(value: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function buildCalendarDays(
  points: Array<{ date: string; tradePnl: number; tradeR: number | null }>,
  totalTrades: number
): Array<{ date: string; netR: number; pnl: number; trades: number }> {
  if (totalTrades === 0) return [];
  const map = new Map<string, { netR: number; pnl: number; trades: number }>();
  for (const p of points) {
    const day = p.date.slice(0, 10);
    const existing = map.get(day) ?? { netR: 0, pnl: 0, trades: 0 };
    existing.netR += p.tradeR ?? 0;
    existing.pnl += p.tradePnl;
    existing.trades += 1;
    map.set(day, existing);
  }
  return Array.from(map.entries()).map(([date, v]) => ({ date, ...v }));
}
