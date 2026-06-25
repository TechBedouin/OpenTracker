"use client";

import * as React from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatCurrency } from "@/lib/utils";

export interface CompoundChartData {
  month: string;
  best: number;
  worst: number;
  median: number;
  expected: number;
}

export interface RechartsChartProps {
  data: ReadonlyArray<CompoundChartData>;
  start: number;
  currency: string;
}

export function RechartsChart({ data, start, currency }: RechartsChartProps) {
  return (
    <div className="rounded-md border border-white/[0.06] bg-zinc-950/40 p-3">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Projected balance (6 months)
      </p>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data as CompoundChartData[]}
            margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id="rangeGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="hsl(217 91% 60%)" stopOpacity={0.3} />
                <stop offset="100%" stopColor="hsl(217 91% 60%)" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="hsl(240 4% 16%)" strokeDasharray="3 3" />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: "hsl(240 5% 65%)" }}
            />
            <YAxis
              tickFormatter={(value: number) => formatCurrencyShort(value)}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: "hsl(240 5% 65%)" }}
              width={64}
            />
            <Tooltip
              cursor={{ stroke: "hsl(240 4% 30%)" }}
              contentStyle={{
                backgroundColor: "hsl(240 6% 8%)",
                border: "1px solid hsl(240 4% 16%)",
                borderRadius: 8,
                fontSize: 12,
              }}
              formatter={(value: number, name: string) => [formatCurrency(value, currency), labelFor(name)]}
            />
            <Legend
              wrapperStyle={{ fontSize: 10, color: "hsl(240 5% 65%)" }}
              formatter={(value: string) => labelFor(value)}
            />
            <Area
              type="monotone"
              dataKey="best"
              stroke="hsl(160 84% 39%)"
              fill="url(#rangeGradient)"
              fillOpacity={1}
              strokeWidth={1}
              dot={false}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="worst"
              stroke="hsl(0 84% 60%)"
              fill="hsl(0 84% 60%)"
              fillOpacity={0.05}
              strokeWidth={1}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="median"
              stroke="hsl(217 91% 60%)"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="expected"
              stroke="hsl(199 89% 48%)"
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={false}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-1 text-[10px] text-muted-foreground">
        Starting at {formatCurrency(start, currency)} · best/worst band · solid = median · dashed = expected
      </p>
    </div>
  );
}

function formatCurrencyShort(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return value.toFixed(0);
}

function labelFor(name: string): string {
  switch (name) {
    case "best":
      return "Best";
    case "worst":
      return "Worst";
    case "median":
      return "Median";
    case "expected":
      return "Expected";
    default:
      return name;
  }
}
