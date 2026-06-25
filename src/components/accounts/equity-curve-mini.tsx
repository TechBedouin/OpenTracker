"use client";

import * as React from "react";
import { Area, AreaChart, ResponsiveContainer, YAxis } from "recharts";
import Decimal from "decimal.js";

interface EquityPoint {
  date: string;
  balance: number;
  equity?: number | null;
}

interface EquityCurveMiniProps {
  data: EquityPoint[];
  currency: string;
  height?: number;
  positive?: boolean;
  showAxis?: boolean;
  className?: string;
}

export function EquityCurveMini({
  data,
  currency,
  height = 48,
  positive,
  showAxis = false,
  className,
}: EquityCurveMiniProps) {
  const { chartData, isPositive, minValue, maxValue } = React.useMemo(() => {
    if (!data || data.length === 0) {
      return { chartData: [], isPositive: true, minValue: 0, maxValue: 0 };
    }
    const sorted = [...data].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    const points = sorted.map((p) => ({
      ...p,
      value: p.equity ?? p.balance,
    }));
    const first = points[0]?.value ?? 0;
    const last = points[points.length - 1]?.value ?? first;
    const values = points.map((p) => p.value);
    const computedMin = Math.min(...values);
    const computedMax = Math.max(...values);
    const derived = new Decimal(last).minus(first).greaterThanOrEqualTo(0);
    return {
      chartData: points,
      isPositive: positive ?? derived,
      minValue: computedMin,
      maxValue: computedMax,
    };
  }, [data, positive]);

  if (chartData.length < 2) {
    return (
      <div
        className={["flex w-full items-center justify-center text-xs text-muted-foreground", className]
          .filter(Boolean)
          .join(" ")}
        style={{ height }}
        aria-label={`No equity data for ${currency}`}
      >
        No equity history yet
      </div>
    );
  }

  const stroke = isPositive ? "hsl(160 84% 39%)" : "hsl(346 84% 60%)";
  const fill = isPositive ? "hsl(160 84% 39% / 0.18)" : "hsl(346 84% 60% / 0.18)";

  const padding = Math.max((maxValue - minValue) * 0.15, maxValue * 0.005, 1);
  const domain: [number, number] = [minValue - padding, maxValue + padding];

  return (
    <div className={className} style={{ width: "100%", height }} aria-label={`Equity curve in ${currency}`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 4, right: 0, bottom: 4, left: 0 }}>
          <defs>
            <linearGradient id={`equityFill-${currency}-${isPositive ? "pos" : "neg"}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={fill} stopOpacity={0.9} />
              <stop offset="100%" stopColor={fill} stopOpacity={0} />
            </linearGradient>
          </defs>
          {showAxis ? (
            <YAxis
              domain={domain}
              hide={false}
              tick={{ fill: "hsl(0 0% 65%)", fontSize: 10 }}
              width={48}
              tickLine={false}
              axisLine={false}
              orientation="right"
            />
          ) : null}
          <Area
            type="monotone"
            dataKey="value"
            stroke={stroke}
            strokeWidth={1.5}
            fill={`url(#equityFill-${currency}-${isPositive ? "pos" : "neg"})`}
            isAnimationActive={false}
            baseLine={minValue - padding}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
