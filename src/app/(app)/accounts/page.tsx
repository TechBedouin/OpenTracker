import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Wallet } from "lucide-react";
import Decimal from "decimal.js";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard, StatDelta, StatLabel, StatNumber } from "@/components/ui/stat";
import { AccountCard } from "@/components/accounts/account-card";
import { CombinedEquity } from "@/components/accounts/combined-equity";
import { getCombinedStats, getAccountEquitySeries } from "@/lib/queries/accounts";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Accounts — OpenTracker",
  description: "Multi-account cockpit for your prop firms, brokers, and demo accounts.",
};

export const dynamic = "force-dynamic";

function toNum(value: { toString(): string } | null | undefined, fallback = 0): number {
  if (!value) return fallback;
  const n = Number(value.toString());
  return Number.isFinite(n) ? n : fallback;
}

export default async function AccountsPage() {
  const session = await auth();
  const userId = session?.user?.id ?? null;
  if (!userId) {
    return null;
  }

  const [stats, baseCurrency, equitySeries] = await Promise.all([
    getCombinedStats().catch(() => null),
    prisma.user
      .findUnique({ where: { id: userId }, select: { currency: true } })
      .then((u) => u?.currency ?? "USD"),
    prisma.dailyEquity
      .findMany({
        where: { userId, accountId: null },
        orderBy: { date: "asc" },
        take: 30,
        select: { date: true, balance: true, equity: true },
      })
      .catch(() => []),
  ]);

  const seriesByAccount = await Promise.all(
    (stats?.accounts ?? []).map(async (a) => ({
      id: a.id,
      name: a.name,
      currency: a.currency,
      type: a.type,
      series: await getAccountEquitySeries(a.id, 30).catch(() => []),
    }))
  );

  const empty = !stats || stats.accountCount === 0;
  const totalPnl = stats?.totalPnl ?? 0;
  const totalPnlPct = stats?.totalPnlPct ?? 0;
  const isPositive = totalPnl >= 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <Wallet className="h-3.5 w-3.5" aria-hidden />
            Account sync
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Accounts</h1>
          <p className="text-sm text-muted-foreground">
            One cockpit for every prop, broker, and demo account you trade.
          </p>
        </div>
        <Button asChild>
          <Link href="/accounts/new">
            <Plus className="h-4 w-4" aria-hidden />
            Add account
          </Link>
        </Button>
      </header>

      {empty ? (
        <EmptyState
          variant="bordered"
          icon={<Wallet className="h-7 w-7" aria-hidden />}
          title="No accounts yet"
          description="Add your first trading account to see combined equity, per-account health, and live sync status."
          action={
            <Button asChild>
              <Link href="/accounts/new">
                <Plus className="h-4 w-4" aria-hidden />
                Add your first account
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          <section aria-label="Combined portfolio">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <StatCard variant="elevated" size="lg" className="lg:col-span-2">
                <StatLabel size="lg">Combined equity</StatLabel>
                <StatNumber
                  value={stats?.totalEquity ?? 0}
                  format="currency"
                  currency={baseCurrency}
                  size="2xl"
                />
                <div className="mt-2 flex items-center gap-2">
                  <StatDelta
                    value={totalPnlPct}
                    format="percent"
                    size="default"
                    showIcon
                  />
                  <span className="text-xs text-muted-foreground">
                    {formatCurrency(Math.abs(totalPnl), baseCurrency, { signDisplay: "always" })} all-time
                  </span>
                </div>
              </StatCard>
              <StatCard variant="glass" size="default">
                <StatLabel>Starting capital</StatLabel>
                <StatNumber
                  value={stats?.totalStarting ?? 0}
                  format="currency"
                  currency={baseCurrency}
                  size="lg"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {stats?.accountCount ?? 0} account{stats?.accountCount === 1 ? "" : "s"} tracked
                </p>
              </StatCard>
              <StatCard variant="glass" size="default">
                <StatLabel>Live accounts</StatLabel>
                <StatNumber
                  value={stats?.liveCount ?? 0}
                  format="number"
                  size="lg"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {stats?.totalOpenPositions ?? 0} open · {stats?.totalTrades ?? 0} trades
                </p>
              </StatCard>
            </div>
          </section>

          <CombinedEquity
            accounts={seriesByAccount}
            baseCurrency={baseCurrency}
            title="Combined equity curve"
            description="Stacked area across all active accounts, normalized to your base currency."
          />

          <section aria-label="Account cards" className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold">Your accounts</h2>
                <p className="text-xs text-muted-foreground">
                  {stats?.accountCount ?? 0} active · {stats?.accountsAtRisk ?? 0} need attention
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/accounts/new">
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                  New account
                </Link>
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {(stats?.accounts ?? []).map((account) => (
                <AccountCard
                  key={account.id}
                  account={account}
                  equitySeries={
                    seriesByAccount.find((s) => s.id === account.id)?.series ?? []
                  }
                />
              ))}
            </div>
          </section>

          <Card>
            <CardHeader>
              <CardTitle>Portfolio breakdown</CardTitle>
              <CardDescription>
                Per-account share of combined equity, sorted by current balance.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[...(stats?.accounts ?? [])]
                .sort(
                  (a, b) =>
                    toNum(b.currentBalance, toNum(b.startingBalance)) -
                    toNum(a.currentBalance, toNum(a.startingBalance))
                )
                .map((a) => {
                  const bal = toNum(a.currentBalance, toNum(a.startingBalance));
                  const pct =
                    (stats?.totalEquity ?? 0) > 0
                      ? (bal / (stats?.totalEquity ?? 1)) * 100
                      : 0;
                  return (
                    <div key={a.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <Link
                          href={`/accounts/${a.id}`}
                          className="font-medium text-foreground hover:text-primary"
                        >
                          {a.name}
                        </Link>
                        <span className="font-numeric tabular-nums text-muted-foreground">
                          {formatCurrency(bal, a.currency)} · {formatPercent(pct, { minimumFractionDigits: 1 })}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted/40">
                        <div
                          className="h-full rounded-full bg-primary/70 transition-all duration-slow ease-out-quart"
                          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
            </CardContent>
          </Card>

          {equitySeries.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Recent equity snapshots</CardTitle>
                <CardDescription>
                  Daily snapshots from the last {equitySeries.length} days.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {equitySeries.slice(-10).map((s) => (
                    <li
                      key={s.date.toISOString()}
                      className="rounded-md border border-border/40 bg-muted/20 p-2"
                    >
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {new Date(s.date).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })}
                      </p>
                      <p className="font-numeric tabular-nums text-sm font-semibold">
                        {formatNumber(toNum(s.equity), {
                          style: "currency",
                          currency: baseCurrency,
                        } as Intl.NumberFormatOptions)}
                      </p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}

          <p className="text-xs text-muted-foreground">
            Combined P&amp;L{" "}
            <span
              className={
                isPositive ? "text-success" : totalPnl < 0 ? "text-destructive" : "text-muted-foreground"
              }
            >
              {new Decimal(totalPnl).toDecimalPlaces(2).toString()} {baseCurrency}
            </span>{" "}
            since starting capital.
          </p>
        </>
      )}
    </div>
  );
}
