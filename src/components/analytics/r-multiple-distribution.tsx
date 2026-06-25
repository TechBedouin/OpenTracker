"use client";

import * as React from "react";
import {
  Bar,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { RDistribution } from "@/lib/analytics/r-distribution";

interface RDistributionChartProps {
  data: RDistribution;
  isLoading?: boolean;
}

function HistogramTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: { bin: string; count: number; frequency: number; curve: number } }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]!.payload;
  return (
    <div className="rounded-lg border border-white/10 bg-zinc-950/95 px-3 py-2 text-xs shadow-2xl shadow-black/60 backdrop-blur-xl">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {point.bin}
      </p>
      <p className="mt-1 font-numeric font-semibold text-foreground">
        {point.count} trade{point.count === 1 ? "" : "s"}
      </p>
      <p className="mt-0.5 text-muted-foreground">
        {(point.frequency * 100).toFixed(1)}% of sample
      </p>
    </div>
  );
}

export function RDistributionChart({ data, isLoading }: RDistributionChartProps) {
  if (isLoading) {
    return (
      <Card variant="glass">
        <CardHeader>
          <Skeleton className="h-4 w-32" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (data.bins.length === 0 || data.total === 0) {
    return (
      <Card variant="glass">
        <CardHeader>
          <CardTitle>R-Multiple Distribution</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Log closed trades to see your R-multiple histogram.
          </p>
        </CardContent>
      </Card>
    );
  }

  const chartData = data.bins.map((bin, idx) => ({
    bin: `${bin.binStart.toFixed(2)}R`,
    center: (bin.binStart + bin.binEnd) / 2,
    count: bin.count,
    frequency: bin.frequency,
    curve: data.normalCurve[idx]?.y ?? 0,
    isWin: bin.isWin,
  }));

  const median = data.median;
  const mean = data.mean;
  const mode = data.mode;
  const skewTone =
    Math.abs(data.skewness) < 0.5
      ? "balanced"
      : data.skewness > 0
        ? "right-skewed"
        : "left-skewed";

  return (
    <Card variant="glass">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle>R-Multiple Distribution</CardTitle>
        <div className="text-right text-[10px] uppercase tracking-wider text-muted-foreground">
          <p>{data.total} trades</p>
          <p>
            Mean {mean >= 0 ? "+" : ""}
            {mean.toFixed(2)}R · Median {median >= 0 ? "+" : ""}
            {median.toFixed(2)}R
          </p>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
            >
              <XAxis
                dataKey="bin"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fill: "hsl(240 5% 65%)" }}
                minTickGap={16}
                interval="preserveStartEnd"
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fill: "hsl(240 5% 65%)" }}
                width={32}
              />
              <Tooltip cursor={{ fill: "hsl(240 4% 12%)" }} content={<HistogramTooltip />} />
              <Bar
                dataKey="count"
                radius={[2, 2, 0, 0]}
                isAnimationActive={false}
              >
                {chartData.map((entry, idx) => (
                  <rect
                    key={`bar-${idx}`}
                    fill={
                      entry.center >= 1
                        ? "hsl(160 84% 45%)"
                        : entry.center >= 0
                          ? "hsl(160 60% 35%)"
                          : entry.center >= -1
                            ? "hsl(0 60% 45%)"
                            : "hsl(0 84% 55%)"
                    }
                  />
                ))}
              </Bar>
              <Line
                type="monotone"
                dataKey="curve"
                stroke="hsl(217 91% 65%)"
                strokeWidth={2}
                strokeDasharray="3 3"
                dot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <Stat
            label="Mode"
            value={`${mode >= 0 ? "+" : ""}${mode.toFixed(2)}R`}
            tone={mode > 0 ? "success" : "destructive"}
          />
          <Stat
            label="Skewness"
            value={data.skewness.toFixed(2)}
            tone={skewTone === "balanced" ? "info" : data.skewness > 0 ? "success" : "warning"}
          />
          <Stat
            label="Kurtosis"
            value={data.kurtosis.toFixed(2)}
            tone="info"
          />
          <Stat
            label="σ (Std Dev)"
            value={`${data.stdDev.toFixed(2)}R`}
            tone="info"
          />
          <Stat
            label="> 2R"
            value={`${(data.pctAboveTwoR * 100).toFixed(1)}%`}
            tone="success"
          />
          <Stat
            label="< -1R"
            value={`${(data.pctBelowMinusOneR * 100).toFixed(1)}%`}
            tone="destructive"
          />
          <Stat
            label="Range"
            value={`${data.minR.toFixed(1)}R — ${data.maxR.toFixed(1)}R`}
            tone="info"
          />
          <Stat
            label="Reads as"
            value={data.pctAboveTwoR > data.pctBelowMinusOneR ? "Let winners run" : "Cut winners short"}
            tone={data.pctAboveTwoR > data.pctBelowMinusOneR ? "success" : "warning"}
          />
        </div>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: "default" | "success" | "destructive" | "warning" | "info" }) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-zinc-950/40 px-3 py-2">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 font-numeric text-sm font-semibold tabular-nums",
          tone === "success" && "text-success",
          tone === "destructive" && "text-destructive",
          tone === "warning" && "text-warning",
          tone === "info" && "text-info",
          tone === "default" && "text-foreground"
        )}
      >
        {value}
      </p>
    </div>
  );
}
