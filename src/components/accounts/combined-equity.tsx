"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Decimal from "decimal.js";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCurrency } from "@/lib/utils";
import type { AccountType } from "@prisma/client";

interface CombinedEquitySeriesPoint {
  date: string;
  [accountId: string]: string | number;
}

interface CombinedEquityProps {
  accounts: Array<{
    id: string;
    name: string;
    currency: string;
    type: AccountType;
    series: Array<{ date: string; balance: number; equity: number }>;
  }>;
  baseCurrency: string;
  className?: string;
  title?: string;
  description?: string;
  height?: number;
}

const TYPE_COLORS: Record<AccountType, string> = {
  REAL: "hsl(160 84% 50%)",
  DEMO: "hsl(220 14% 70%)",
  PROP_CHALLENGE: "hsl(38 92% 55%)",
  PROP_FUNDED: "hsl(199 89% 60%)",
  PAPER: "hsl(280 65% 70%)",
};

function fxRateTo(currency: string, base: string): number {
  if (currency === base) return 1;
  const map: Record<string, Record<string, number>> = {
    USD: { EUR: 0.92, GBP: 0.79, JPY: 156, AUD: 1.52, CAD: 1.36, CHF: 0.88, NZD: 1.65, SGD: 1.34 },
    EUR: { USD: 1.09, GBP: 0.86, JPY: 170, AUD: 1.65, CAD: 1.48, CHF: 0.96, NZD: 1.79, SGD: 1.46 },
    GBP: { USD: 1.27, EUR: 1.16, JPY: 197, AUD: 1.92, CAD: 1.72, CHF: 1.12, NZD: 2.08, SGD: 1.7 },
    JPY: { USD: 0.0064, EUR: 0.0059, GBP: 0.0051, AUD: 0.0098, CAD: 0.0087, CHF: 0.0057, NZD: 0.011, SGD: 0.0086 },
  };
  const direct = map[currency]?.[base];
  if (typeof direct === "number") return direct;
  if (currency === "USD") {
    const usdMap = map.USD;
    if (usdMap) {
      const usd = usdMap[base];
      if (typeof usd === "number") return usd;
    }
  }
  return 1;
}

export function CombinedEquity({
  accounts,
  baseCurrency,
  className,
  title = "Combined equity",
  description,
  height = 320,
}: CombinedEquityProps) {
  const { merged, totalKey, accountOrder } = React.useMemo(() => {
    const dateSet = new Set<string>();
    for (const a of accounts) {
      for (const p of a.series) dateSet.add(p.date);
    }
    const dates = Array.from(dateSet).sort(
      (a, b) => new Date(a).getTime() - new Date(b).getTime()
    );
    const order = accounts.map((a) => ({ id: a.id, name: a.name, type: a.type, currency: a.currency }));
    const merged: CombinedEquitySeriesPoint[] = dates.map((d) => {
      const row: CombinedEquitySeriesPoint = { date: d };
      let total = new Decimal(0);
      for (const acc of accounts) {
        const point = acc.series.find((p) => p.date === d);
        const valRaw = point ? point.equity ?? point.balance : null;
        if (valRaw === null) {
          row[acc.id] = 0;
          continue;
        }
        const rate = fxRateTo(acc.currency, baseCurrency);
        const converted = new Decimal(valRaw).mul(rate).toNumber();
        row[acc.id] = Number(converted.toFixed(2));
        total = total.plus(converted);
      }
      row[totalKey] = total.toDecimalPlaces(2).toNumber();
      return row;
    });
    return { merged: merged, totalKey: "__total__", accountOrder: order };
  }, [accounts, baseCurrency]);

  if (accounts.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {description ? <CardDescription>{description}</CardDescription> : null}
        </CardHeader>
        <CardContent>
          <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">
            Add an account to see combined equity.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        <div style={{ width: "100%", height }} aria-label="Combined equity chart">
          <ResponsiveContainer>
            <AreaChart data={merged} margin={{ top: 10, right: 16, bottom: 0, left: 0 }}>
              <defs>
                {accountOrder.map((acc) => (
                  <linearGradient
                    key={`grad-${acc.id}`}
                    id={`grad-${acc.id}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor={TYPE_COLORS[acc.type]} stopOpacity={0.55} />
                    <stop offset="100%" stopColor={TYPE_COLORS[acc.type]} stopOpacity={0.02} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid stroke="hsl(0 0% 100% / 0.06)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: "hsl(0 0% 65%)", fontSize: 11 }}
                tickFormatter={(v: string) => {
                  try {
                    return new Date(v).toLocaleDateString(undefined, { month: "short", day: "numeric" });
                  } catch {
                    return v;
                  }
                }}
                tickLine={false}
                axisLine={false}
                minTickGap={32}
              />
              <YAxis
                tick={{ fill: "hsl(0 0% 65%)", fontSize: 11 }}
                tickFormatter={(v: number) => formatCurrency(v, baseCurrency, { maximumFractionDigits: 0 })}
                tickLine={false}
                axisLine={false}
                width={70}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const total = payload.find((p) => p.dataKey === totalKey)?.value as number | undefined;
                  return (
                    <div className="rounded-lg border border-white/10 bg-zinc-950/95 p-3 text-xs shadow-2xl backdrop-blur-2xl">
                      <p className="mb-2 text-foreground/80">
                        {new Date(label as string).toLocaleString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                        })}
                      </p>
                      {payload
                        .filter((p) => p.dataKey !== totalKey)
                        .map((p) => {
                          const acc = accountOrder.find((a) => a.id === p.dataKey);
                          if (!acc) return null;
                          return (
                            <div key={String(p.dataKey)} className="flex items-center justify-between gap-4 py-0.5">
                              <span className="flex items-center gap-2 text-muted-foreground">
                                <span
                                  aria-hidden
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: TYPE_COLORS[acc.type] }}
                                />
                                {acc.name}
                              </span>
                              <span className="font-numeric tabular-nums text-foreground">
                                {formatCurrency(p.value as number, baseCurrency, { maximumFractionDigits: 0 })}
                              </span>
                            </div>
                          );
                        })}
                      {typeof total === "number" ? (
                        <div className="mt-2 flex items-center justify-between gap-4 border-t border-white/10 pt-2">
                          <span className="font-semibold text-foreground">Total</span>
                          <span className="font-numeric tabular-nums font-semibold text-foreground">
                            {formatCurrency(total, baseCurrency, { maximumFractionDigits: 0 })}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  );
                }}
              />
              <Legend
                verticalAlign="top"
                height={28}
                formatter={(value: string) => {
                  const acc = accountOrder.find((a) => a.id === value);
                  return <span className="text-xs text-foreground/80">{acc?.name ?? value}</span>;
                }}
              />
              {accountOrder.map((acc) => (
                <Area
                  key={acc.id}
                  type="monotone"
                  dataKey={acc.id}
                  stackId="1"
                  stroke={TYPE_COLORS[acc.type]}
                  strokeWidth={1.5}
                  fill={`url(#grad-${acc.id})`}
                  isAnimationActive={false}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

export function CombinedEquitySkeleton({ className }: { className?: string }) {
  return (
    <Card className={cn(className)}>
      <CardHeader>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-48" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[280px] w-full" />
      </CardContent>
    </Card>
  );
}
