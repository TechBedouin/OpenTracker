"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn, formatCurrency } from "@/lib/utils";

export interface EquitySectionPoint {
  date: string;
  equity: number;
  highWater: number;
  drawdownPct: number;
  cumR: number;
}

interface EquitySectionProps {
  points: EquitySectionPoint[];
  startingBalance: number;
  totalPnl: number;
  totalR: number;
  maxDrawdownPct: number;
  currency: string;
  title?: string;
}

function fmtDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(iso));
}

function ChartTooltip({
  active,
  payload,
  currency,
}: {
  active?: boolean;
  payload?: Array<{ payload: EquitySectionPoint }>;
  currency: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  return (
    <div className="rounded-lg border border-white/10 bg-zinc-950/90 px-3 py-2 text-xs shadow-xl">
      <div className="text-muted-foreground">{fmtDate(point.date)}</div>
      <div className="mt-1 font-numeric font-semibold tabular-nums text-foreground">
        {formatCurrency(point.equity, currency)}
      </div>
      <div className="mt-0.5 text-muted-foreground">
        {point.cumR >= 0 ? "+" : ""}
        {point.cumR.toFixed(2)}R
      </div>
    </div>
  );
}

export function ReportSectionEquity({
  points,
  startingBalance,
  totalPnl,
  totalR,
  maxDrawdownPct,
  currency,
  title = "Equity Curve",
}: EquitySectionProps) {
  const isPositive = totalR >= 0;
  const stroke = isPositive ? "#10b981" : "#f43f5e";
  const hasData = points.length > 1;

  return (
    <Card variant="glass">
      <CardHeader className="flex flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            From {formatCurrency(startingBalance, currency, {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })} over {points.length} sessions
          </p>
        </div>
        <div className="text-right">
          <div
            className={cn(
              "font-numeric text-2xl font-semibold tabular-nums",
              isPositive ? "text-success" : "text-destructive"
            )}
          >
            {totalPnl >= 0 ? "+" : ""}
            {formatCurrency(totalPnl, currency, {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })}
          </div>
          <div
            className={cn(
              "text-xs font-numeric tabular-nums",
              isPositive ? "text-success" : "text-destructive"
            )}
          >
            {totalR >= 0 ? "+" : ""}
            {totalR.toFixed(2)}R
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {hasData ? (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={points}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="equity-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor={stroke}
                      stopOpacity={0.32}
                    />
                    <stop
                      offset="100%"
                      stopColor={stroke}
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.04)"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={fmtDate}
                  tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={48}
                />
                <YAxis
                  tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  tickFormatter={(v: number) =>
                    new Intl.NumberFormat("en-US", {
                      notation: "compact",
                      maximumFractionDigits: 1,
                      style: "currency",
                      currency,
                    }).format(v)
                  }
                />
                <ReferenceLine
                  y={startingBalance}
                  stroke="rgba(255,255,255,0.16)"
                  strokeDasharray="4 4"
                />
                <Tooltip
                  content={<ChartTooltip currency={currency} />}
                  cursor={{
                    stroke: "rgba(255,255,255,0.18)",
                    strokeWidth: 1,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="equity"
                  stroke={stroke}
                  strokeWidth={2}
                  fill="url(#equity-fill)"
                  isAnimationActive={true}
                  animationDuration={1200}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
            Not enough closed trades in this range to plot an equity curve.
          </div>
        )}
        <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
          <span>
            Max drawdown{" "}
            <span className="font-numeric tabular-nums text-destructive">
              {maxDrawdownPct.toFixed(1)}%
            </span>
          </span>
          <span>
            High water{" "}
            <span className="font-numeric tabular-nums text-foreground">
              {formatCurrency(
                Math.max(startingBalance, ...points.map((p) => p.equity)),
                currency,
                { minimumFractionDigits: 0, maximumFractionDigits: 0 }
              )}
            </span>
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
