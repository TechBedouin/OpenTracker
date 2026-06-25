"use client";

import * as React from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
  Dot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AnimatedNumber } from "@/components/motion/counter";
import { cn, formatCurrency, formatNumber, formatPercent } from "@/lib/utils";

export interface EquityPoint {
  date: string;
  equity: number;
  highWater: number;
  drawdownPct: number;
  drawdownDollars: number;
  tradePnl: number;
  tradeId: string | null;
  tradeR: number | null;
  cumR: number;
}

interface EquityCurveHeroProps {
  data: EquityPoint[];
  startingBalance: number;
  currency: string;
  isLoading?: boolean;
}

type Mode = "dollars" | "r" | "percent";

function compact(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return value.toFixed(0);
}

function ChartTooltip({
  active,
  payload,
  currency,
}: {
  active?: boolean;
  payload?: Array<{ payload: EquityPoint }>;
  currency: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]!.payload;
  const date = new Date(point.date);
  const positive = point.tradePnl >= 0;
  return (
    <div className="rounded-lg border border-white/10 bg-zinc-950/95 px-3 py-2 text-xs shadow-2xl shadow-black/60 backdrop-blur-xl">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {date.toLocaleDateString("en-US", {
          month: "short",
          day: "2-digit",
          year: "numeric",
        })}
      </p>
      <p className="mt-1 font-numeric font-semibold tabular-nums text-foreground">
        {formatCurrency(point.equity, currency)}
      </p>
      <p className="mt-0.5 font-numeric tabular-nums text-muted-foreground">
        {positive ? "+" : ""}
        {formatCurrency(point.tradePnl, currency)} · {point.tradeR === null ? "—" : `${point.tradeR > 0 ? "+" : ""}${point.tradeR.toFixed(2)}R`}
      </p>
      {point.drawdownPct > 0 ? (
        <p className="mt-0.5 text-[10px] text-destructive">
          DD {point.drawdownPct.toFixed(1)}%
        </p>
      ) : null}
    </div>
  );
}

export function EquityCurveHero({
  data,
  startingBalance,
  currency,
  isLoading,
}: EquityCurveHeroProps) {
  const [mode, setMode] = React.useState<Mode>("dollars");
  void mode;
  void setMode;
  const [hovered, setHovered] = React.useState<EquityPoint | null>(null);

  if (isLoading) {
    return (
      <Card variant="glass" className="h-full">
        <CardHeader>
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-2 h-3 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[320px] w-full" />
        </CardContent>
      </Card>
    );
  }

  if (data.length === 0) {
    return (
      <Card variant="glass" className="h-full">
        <CardHeader>
          <CardTitle>Equity Curve</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No closed trades in this window. Log a few trades to see the curve.
          </p>
        </CardContent>
      </Card>
    );
  }

  const last = data[data.length - 1]!;
  const first = data[0]!;
  const delta = last.equity - startingBalance;
  const deltaPct =
    startingBalance > 0 ? (delta / startingBalance) * 100 : 0;
  const maxDD = data.reduce(
    (max, p) => (p.drawdownPct > max ? p.drawdownPct : max),
    0
  );
  const positive = delta >= 0;
  const TrendIcon = positive ? ArrowUpRight : ArrowDownRight;

  const seriesData = data.map((point, idx) => ({
    ...point,
    idx,
    drawdownAbs: point.drawdownPct,
    underWater: -point.drawdownPct,
  }));

  return (
    <Card variant="glass" className="relative h-full overflow-hidden">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-primary/10 to-transparent"
        aria-hidden
      />
      <CardHeader className="relative flex flex-row items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Equity Curve
          </p>
          <CardTitle className="mt-1 flex items-baseline gap-2">
            <AnimatedNumber
              value={last.equity}
              format="currency"
              currency={currency}
              className="text-3xl font-semibold tracking-tight"
            />
            <span
              className={cn(
                "inline-flex items-center gap-0.5 text-sm font-medium font-numeric tabular-nums",
                positive ? "text-success" : "text-destructive"
              )}
            >
              <TrendIcon className="h-3.5 w-3.5" aria-hidden />
              {positive ? "+" : ""}
              {formatCurrency(delta, currency)} ({deltaPct >= 0 ? "+" : ""}
              {formatNumber(deltaPct, { maximumFractionDigits: 1 })}
              %)
            </span>
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            {data.length} closed trade{data.length === 1 ? "" : "s"} · starting{" "}
            {formatCurrency(startingBalance, currency)} · max DD{" "}
            {maxDD.toFixed(1)}%
          </p>
        </div>
        <div className="flex flex-col items-end gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-1.5 w-1.5 rounded-full bg-success" aria-hidden />
            <span>Equity</span>
            <span className="ml-3 inline-flex h-1.5 w-1.5 rounded-full bg-destructive" aria-hidden />
            <span>Drawdown</span>
          </div>
          <div className="text-[10px] text-muted-foreground">
            Hover for trade detail
          </div>
        </div>
      </CardHeader>
      <CardContent className="relative">
        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={seriesData}
              margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
              onMouseMove={(state) => {
                const payload = state?.activePayload as
                  | Array<{ payload: EquityPoint }>
                  | undefined;
                if (payload && payload.length > 0) {
                  setHovered(payload[0]!.payload);
                }
              }}
              onMouseLeave={() => setHovered(null)}
            >
              <defs>
                <linearGradient id="equityGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(160 84% 39%)" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="hsl(160 84% 39%)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="drawdownGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(0 84% 60%)" stopOpacity={0.05} />
                  <stop offset="100%" stopColor="hsl(0 84% 60%)" stopOpacity={0.35} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="hsl(240 4% 16%)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(value: string) => {
                  const d = new Date(value);
                  return d.toLocaleDateString("en-US", {
                    month: "short",
                    day: "2-digit",
                  });
                }}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fill: "hsl(240 5% 65%)" }}
                minTickGap={32}
              />
              <YAxis
                yAxisId="equity"
                tickFormatter={(value: number) => `$${compact(value)}`}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fill: "hsl(240 5% 65%)" }}
                width={56}
                domain={["auto", "auto"]}
              />
              <YAxis
                yAxisId="dd"
                orientation="right"
                tickFormatter={(value: number) => `${value.toFixed(0)}%`}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fill: "hsl(0 70% 65%)" }}
                width={40}
                domain={[0, "auto"]}
                reversed
              />
              <Tooltip
                cursor={{ stroke: "hsl(240 4% 30%)" }}
                content={<ChartTooltip currency={currency} />}
              />
              <ReferenceLine
                yAxisId="equity"
                y={startingBalance}
                stroke="hsl(240 4% 30%)"
                strokeDasharray="4 4"
                ifOverflow="extendDomain"
              />
              <Area
                yAxisId="dd"
                type="monotone"
                dataKey="underWater"
                stroke="hsl(0 84% 60%)"
                strokeWidth={0}
                fill="url(#drawdownGradient)"
                fillOpacity={1}
                isAnimationActive={false}
                dot={false}
              />
              <Area
                yAxisId="equity"
                type="monotone"
                dataKey="equity"
                stroke="hsl(160 84% 45%)"
                strokeWidth={2}
                fill="url(#equityGradient)"
                fillOpacity={1}
                dot={false}
                isAnimationActive={false}
                activeDot={(props: unknown) => {
                  const { cx, cy, payload } = props as {
                    cx: number;
                    cy: number;
                    payload: EquityPoint;
                  };
                  if (cx === undefined || cy === undefined) return <g />;
                  return (
                    <Dot
                      key={`active-${payload.tradeId ?? `${cx}-${cy}`}`}
                      cx={cx}
                      cy={cy}
                      r={4}
                      fill={payload.tradePnl >= 0 ? "hsl(160 84% 50%)" : "hsl(0 84% 60%)"}
                      stroke="hsl(240 10% 8%)"
                      strokeWidth={2}
                    />
                  );
                }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
            <span>
              High water:{" "}
              <span className="font-numeric font-semibold text-foreground">
                {formatCurrency(
                  data.reduce((m, p) => (p.highWater > m ? p.highWater : m), startingBalance),
                  currency
                )}
              </span>
            </span>
            <span>
              Max DD:{" "}
              <span className="font-numeric font-semibold text-destructive">
                {maxDD.toFixed(1)}%
              </span>
            </span>
            <span>
              Net R:{" "}
              <span
                className={cn(
                  "font-numeric font-semibold",
                  (last.cumR ?? 0) >= 0 ? "text-success" : "text-destructive"
                )}
              >
                {last.cumR > 0 ? "+" : ""}
                {last.cumR.toFixed(2)}R
              </span>
            </span>
          </div>
          {hovered?.tradeId ? (
            <Button asChild variant="outline" size="sm">
              <Link href={`/trades/${hovered.tradeId}`}>View trade</Link>
            </Button>
          ) : (
            <span className="text-muted-foreground">
              First trade:{" "}
              {new Date(first.date).toLocaleDateString("en-US", {
                month: "short",
                day: "2-digit",
              })}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function EquityCurveSkeleton() {
  return (
    <Card variant="glass" className="h-full">
      <CardHeader>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-2 h-3 w-48" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[320px] w-full" />
      </CardContent>
    </Card>
  );
}

void AreaChart;
void formatPercent;
