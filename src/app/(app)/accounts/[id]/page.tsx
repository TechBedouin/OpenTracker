import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Decimal from "decimal.js";
import {
  Activity,
  BarChart3,
  Briefcase,
  Calendar,
  ChevronRight,
  DollarSign,
  Eye,
  ListChecks,
  Percent,
  Settings,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  getAccount,
  getAccountOpenPositions,
  getAccountEquitySeries,
  getRecentTradesForAccount,
} from "@/lib/queries/accounts";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatCard, StatDelta, StatLabel, StatNumber } from "@/components/ui/stat";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Breadcrumbs } from "@/components/app/breadcrumbs";
import { AccountTypeIcon, accountTypeLabel } from "@/components/accounts/account-type-icon";
import { ConnectionHealth } from "@/components/accounts/connection-health";
import { EquityCurveMini } from "@/components/accounts/equity-curve-mini";
import { CsvImport } from "@/components/accounts/csv-import";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const metadata: Metadata = {
  title: "Account — OpenTracker",
  description: "Account detail, equity curve, trades, and compliance.",
};

export const dynamic = "force-dynamic";

function toNum(value: { toString(): string } | null | undefined, fallback = 0): number {
  if (!value) return fallback;
  const n = Number(value.toString());
  return Number.isFinite(n) ? n : fallback;
}

function formatPair(pair: string): string {
  if (pair === "XAUUSD") return "XAU/USD";
  if (pair.length === 6) return `${pair.slice(0, 3)}/${pair.slice(3)}`;
  return pair;
}

function formatDirection(direction: string): string {
  return direction === "LONG" ? "Long" : "Short";
}

export default async function AccountDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await auth();
  const userId = session?.user?.id ?? null;
  if (!userId) return null;

  let account;
  try {
    account = await getAccount(params.id);
  } catch {
    notFound();
  }

  const [equitySeries, recentTrades, openPositions, rule] = await Promise.all([
    getAccountEquitySeries(account.id, 60).catch(() => []),
    getRecentTradesForAccount(account.id, 8).catch(() => []),
    getAccountOpenPositions(account.id).catch(() => []),
    prisma.propFirmRule.findUnique({ where: { accountId: account.id } }).catch(() => null),
  ]);

  const starting = toNum(account.startingBalance);
  const current = toNum(account.currentBalance, starting);
  const equity = toNum(account.currentEquity, current);
  const delta = new Decimal(current).minus(starting);
  const deltaPct = starting > 0 ? delta.div(starting).mul(100).toDecimalPlaces(2).toNumber() : 0;
  const peakEquity = equitySeries.length
    ? Math.max(...equitySeries.map((p) => p.equity ?? p.balance))
    : equity;
  const drawdownPct =
    peakEquity > 0 ? Math.max(0, ((peakEquity - equity) / peakEquity) * 100) : 0;

  const totalPnlFromTrades = recentTrades.reduce((acc, t) => {
    if (t.pnl === null || t.pnl === undefined) return acc;
    return acc + toNum(t.pnl);
  }, 0);
  const winCount = recentTrades.filter((t) => t.pnl !== null && toNum(t.pnl) > 0).length;
  const lossCount = recentTrades.filter((t) => t.pnl !== null && toNum(t.pnl) < 0).length;
  const winRate = winCount + lossCount > 0 ? (winCount / (winCount + lossCount)) * 100 : 0;

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Accounts", href: "/accounts" },
          { label: account.name },
        ]}
      />

      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <AccountTypeIcon type={account.type} size="lg" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-2xl font-semibold tracking-tight">{account.name}</h1>
              <Badge variant="outline" className="text-[10px] uppercase">
                {accountTypeLabel[account.type]}
              </Badge>
              {account.status === "PAUSED" ? <Badge variant="warning">Paused</Badge> : null}
              {account.status === "ARCHIVED" ? <Badge variant="secondary">Archived</Badge> : null}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span>{account.currency}</span>
              {account.leverage ? <span>1:{account.leverage}</span> : null}
              {account.broker?.name ? <span>{account.broker.name}</span> : null}
              {account.tags.length > 0 ? (
                <span className="flex items-center gap-1">
                  {account.tags.slice(0, 4).map((t) => (
                    <Badge key={t} variant="outline" className="text-[10px]">
                      {t}
                    </Badge>
                  ))}
                </span>
              ) : null}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ConnectionHealth status={account.syncStatus} lastSyncAt={account.lastSyncAt} />
          <Button asChild variant="outline" size="sm">
            <Link href={`/accounts/${account.id}/settings`}>
              <Settings className="h-3.5 w-3.5" aria-hidden />
              Settings
            </Link>
          </Button>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard variant="elevated" size="lg" className="lg:col-span-2">
          <StatLabel size="lg">Current equity</StatLabel>
          <StatNumber
            value={equity}
            format="currency"
            currency={account.currency}
            size="2xl"
          />
          <div className="mt-2 flex items-center gap-2">
            <StatDelta value={deltaPct} format="percent" showIcon />
            <span className="text-xs text-muted-foreground">
              {formatCurrency(Math.abs(delta.toNumber()), account.currency, { signDisplay: "always" })} all-time
            </span>
          </div>
        </StatCard>
        <StatCard variant="glass" size="default">
          <StatLabel>Starting balance</StatLabel>
          <StatNumber
            value={starting}
            format="currency"
            currency={account.currency}
            size="lg"
          />
        </StatCard>
        <StatCard variant="glass" size="default">
          <StatLabel>Drawdown</StatLabel>
          <StatNumber value={drawdownPct} format="percent" size="lg" />
          <p className="mt-1 text-xs text-muted-foreground">
            From peak equity of {formatCurrency(peakEquity, account.currency, { maximumFractionDigits: 0 })}
          </p>
        </StatCard>
      </section>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Equity curve</CardTitle>
              <CardDescription>Last 60 days, daily snapshots</CardDescription>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <BarChart3 className="h-3.5 w-3.5" aria-hidden />
              {equitySeries.length} points
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <EquityCurveMini
            data={equitySeries}
            currency={account.currency}
            height={220}
            showAxis
          />
        </CardContent>
      </Card>

      <Tabs defaultValue="overview">
        <TabsList variant="glass">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="trades">Trades</TabsTrigger>
          <TabsTrigger value="positions">Open positions</TabsTrigger>
          <TabsTrigger value="import">Import</TabsTrigger>
          {account.type === "PROP_CHALLENGE" || account.type === "PROP_FUNDED" ? (
            <TabsTrigger value="rules">Prop rules</TabsTrigger>
          ) : null}
        </TabsList>

        <TabsContent value="overview" className="space-y-4 pt-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <KpiCard
              icon={<Briefcase className="h-4 w-4" aria-hidden />}
              label="Trade count"
              value={formatNumber(account._count.trades)}
              sub="all-time"
            />
            <KpiCard
              icon={<Activity className="h-4 w-4" aria-hidden />}
              label="Open positions"
              value={formatNumber(account._count.positions)}
              sub="live"
            />
            <KpiCard
              icon={<DollarSign className="h-4 w-4" aria-hidden />}
              label="Recent P&L"
              value={formatCurrency(totalPnlFromTrades, account.currency, { signDisplay: "always" })}
              sub={`${recentTrades.length} trades`}
              tone={totalPnlFromTrades >= 0 ? "success" : "destructive"}
            />
            <KpiCard
              icon={<Percent className="h-4 w-4" aria-hidden />}
              label="Recent win rate"
              value={formatNumber(winRate, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%"}
              sub={`${winCount}W · ${lossCount}L`}
            />
            <KpiCard
              icon={<Wallet className="h-4 w-4" aria-hidden />}
              label="Health score"
              value={account.healthScore !== null ? formatNumber(account.healthScore) : "—"}
              sub="composite 0–100"
              tone={
                (account.healthScore ?? 0) >= 80
                  ? "success"
                  : (account.healthScore ?? 0) >= 50
                  ? "warning"
                  : "destructive"
              }
            />
            <KpiCard
              icon={<Calendar className="h-4 w-4" aria-hidden />}
              label="Added"
              value={new Date(account.createdAt).toLocaleDateString()}
              sub={account.archivedAt ? `archived ${new Date(account.archivedAt).toLocaleDateString()}` : "active"}
            />
          </div>
        </TabsContent>

        <TabsContent value="trades" className="pt-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Recent trades</CardTitle>
                  <CardDescription>The {recentTrades.length} most recent fills</CardDescription>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link href={`/trades?accountId=${account.id}`}>
                    See all
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {recentTrades.length === 0 ? (
                <EmptyState
                  icon={<ListChecks className="h-6 w-6" aria-hidden />}
                  title="No trades yet"
                  description="Import a CSV or log a trade manually to get started."
                />
              ) : (
                <ul className="divide-y divide-border/40">
                  {recentTrades.map((t) => {
                    const pnl = t.pnl ? toNum(t.pnl) : null;
                    const isWin = pnl !== null && pnl > 0;
                    return (
                      <li key={t.id} className="flex items-center gap-3 py-2.5 text-sm">
                        <Badge
                          variant={isWin ? "success" : pnl !== null && pnl < 0 ? "destructive" : "secondary"}
                          className="font-mono"
                        >
                          {formatDirection(t.direction)}
                        </Badge>
                        <span className="font-medium">{formatPair(t.pair)}</span>
                        <span className="ml-auto font-numeric tabular-nums text-xs text-muted-foreground">
                          {new Date(t.entryTime).toLocaleDateString()}
                        </span>
                        <span
                          className={cn(
                            "w-24 text-right font-numeric tabular-nums",
                            isWin
                              ? "text-success"
                              : pnl !== null && pnl < 0
                              ? "text-destructive"
                              : "text-muted-foreground"
                          )}
                        >
                          {pnl === null
                            ? "—"
                            : formatCurrency(pnl, account.currency, { signDisplay: "always" })}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="positions" className="pt-4">
          <Card>
            <CardHeader>
              <CardTitle>Open positions</CardTitle>
              <CardDescription>
                Live ticking P&amp;L. {openPositions.length} open.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {openPositions.length === 0 ? (
                <EmptyState
                  icon={<Eye className="h-6 w-6" aria-hidden />}
                  title="No open positions"
                  description="Open positions will appear here when your broker is connected."
                />
              ) : (
                <ul className="space-y-2">
                  {openPositions.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between rounded-lg border border-border/40 bg-muted/20 p-3 text-sm"
                    >
                      <div>
                        <p className="font-medium">{formatPair(p.symbol)}</p>
                        <p className="text-xs text-muted-foreground">
                          {p.side} {formatNumber(toNum(p.size))} @ {formatNumber(toNum(p.entryPrice))}
                        </p>
                      </div>
                      <div className="text-right">
                        <p
                          className={cn(
                            "font-numeric tabular-nums text-sm font-semibold",
                            p.unrealizedPnl !== null && toNum(p.unrealizedPnl) >= 0
                              ? "text-success"
                              : p.unrealizedPnl !== null
                              ? "text-destructive"
                              : "text-muted-foreground"
                          )}
                        >
                          {p.unrealizedPnl !== null
                            ? formatCurrency(toNum(p.unrealizedPnl), account.currency, { signDisplay: "always" })
                            : "—"}
                        </p>
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          unrealized
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="import" className="pt-4">
          <Card>
            <CardHeader>
              <CardTitle>Import trades from CSV</CardTitle>
              <CardDescription>
                Upload a statement from MT5, MT4, cTrader, or another broker. We&apos;ll
                detect the format and let you map columns before committing.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CsvImport accountId={account.id} accountCurrency={account.currency} />
            </CardContent>
          </Card>
        </TabsContent>

        {account.type === "PROP_CHALLENGE" || account.type === "PROP_FUNDED" ? (
          <TabsContent value="rules" className="pt-4">
            <Card>
              <CardHeader>
                <CardTitle>Prop firm rules</CardTitle>
                <CardDescription>
                  Compliance thresholds. Set in account settings to attach a template.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {rule ? (
                  <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <RuleRow label="Daily DD" value={`${toNum(rule.dailyDdPercent)}%`} />
                    <RuleRow label="Max DD" value={`${toNum(rule.totalDdPercent)}%`} />
                    <RuleRow label="Profit target" value={`${toNum(rule.profitTargetPct)}%`} />
                    <RuleRow label="Min trading days" value={String(rule.minTradingDays)} />
                    <RuleRow label="Max trading days" value={rule.maxTradingDays ? String(rule.maxTradingDays) : "—"} />
                    <RuleRow
                      label="Consistency rule"
                      value={rule.consistencyRule ? "Enabled" : "Off"}
                    />
                  </ul>
                ) : (
                  <EmptyState
                    icon={<ListChecks className="h-6 w-6" aria-hidden />}
                    title="No prop rules attached"
                    description="Attach a template from account settings to enable compliance tracking."
                    action={
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/accounts/${account.id}/settings`}>
                          Attach rules
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                        </Link>
                      </Button>
                    }
                  />
                )}
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <KpiCard
                    icon={<TrendingDown className="h-4 w-4" aria-hidden />}
                    label="Daily DD limit"
                    value={`${toNum(account.dailyDDLimit)}%`}
                    sub="warns at 50%, alerts at 80%"
                  />
                  <KpiCard
                    icon={<TrendingUp className="h-4 w-4" aria-hidden />}
                    label="Max DD limit"
                    value={`${toNum(account.maxDDLimit)}%`}
                    sub="failing this breaches the account"
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  tone?: "success" | "warning" | "destructive" | "default";
}) {
  const toneClass =
    tone === "success"
      ? "text-success"
      : tone === "destructive"
      ? "text-destructive"
      : tone === "warning"
      ? "text-warning"
      : "text-foreground";
  return (
    <Card>
      <CardContent className="flex items-start gap-3 p-4">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white/[0.04] text-muted-foreground ring-1 ring-white/[0.06]">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className={cn("mt-0.5 font-numeric text-lg font-semibold tabular-nums", toneClass)}>
            {value}
          </p>
          {sub ? <p className="text-xs text-muted-foreground">{sub}</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}

function RuleRow({ label, value }: { label: string; value: string }) {
  return (
    <li className="flex items-center justify-between rounded-lg border border-border/40 bg-muted/20 px-3 py-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-numeric font-semibold tabular-nums">{value}</span>
    </li>
  );
}
