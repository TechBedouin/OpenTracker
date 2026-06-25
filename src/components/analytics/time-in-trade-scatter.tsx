"use client";

import * as React from "react";
import {
  CartesianGrid,
  ReferenceArea,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { TrendingDown, TrendingUp, Clock, Hourglass } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatNumber } from "@/lib/utils";
import type { TimeInTradeStats, TimeInTradePoint } from "@/lib/analytics/time-in-trade";

interface TimeInTradeScatterProps {
  data: TimeInTradeStats;
  isLoading?: boolean;
}

function ScatterTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: TimeInTradePoint }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]!.payload;
  return (
    <div className="rounded-lg border border-white/10 bg-zinc-950/95 px-3 py-2 text-xs shadow-2xl shadow-black/60 backdrop-blur-xl">
      <p className="font-numeric font-semibold text-foreground">
        {point.minutes.toFixed(1)} min · {point.rMultiple >= 0 ? "+" : ""}
        {point.rMultiple.toFixed(2)}R
      </p>
      <p className="mt-0.5 text-muted-foreground">{point.pair}</p>
    </div>
  );
}

export function TimeInTradeScatter({ data, isLoading }: TimeInTradeScatterProps) {
  if (isLoading) {
    return (
      <Card variant="glass">
        <CardHeader>
          <Skeleton className="h-4 w-40" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (data.points.length === 0) {
    return (
      <Card variant="glass">
        <CardHeader>
          <CardTitle>Time in Trade vs R</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Need at least one closed trade to plot.
          </p>
        </CardContent>
      </Card>
    );
  }

  const { quickMin, heldMin } = data.boundaries;
  const win = data.points.filter((p) => p.rMultiple > 0);
  const loss = data.points.filter((p) => p.rMultiple < 0);

  return (
    <Card variant="glass">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle>Time in Trade vs R</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Median hold {data.medianMinutes.toFixed(1)} min · median R {data.medianR.toFixed(2)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="success" size="sm">
            <TrendingUp className="h-3 w-3" /> {data.countByQuadrant.QUICK_WIN} quick wins
          </Badge>
          <Badge variant="info" size="sm">
            <Hourglass className="h-3 w-3" /> {data.countByQuadrant.HELD_WINNER} held
          </Badge>
          <Badge variant="warning" size="sm">
            <Clock className="h-3 w-3" /> {data.countByQuadrant.SCALP_LOSS} scalp loss
          </Badge>
          <Badge variant="destructive" size="sm">
            <TrendingDown className="h-3 w-3" /> {data.countByQuadrant.BAG_HOLDER} bag holders
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart
              margin={{ top: 12, right: 12, left: 0, bottom: 12 }}
            >
              <CartesianGrid stroke="hsl(240 4% 16%)" strokeDasharray="3 3" />
              <XAxis
                type="number"
                dataKey="logMinutes"
                name="Minutes"
                tickFormatter={(v: number) => `${Math.round(Math.pow(10, v))}m`}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fill: "hsl(240 5% 65%)" }}
                label={{
                  value: "Hold time (log scale, min)",
                  position: "insideBottom",
                  offset: -4,
                  fontSize: 10,
                  fill: "hsl(240 5% 65%)",
                }}
              />
              <YAxis
                type="number"
                dataKey="rMultiple"
                name="R"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fill: "hsl(240 5% 65%)" }}
                width={48}
                label={{
                  value: "R-multiple",
                  angle: -90,
                  position: "insideLeft",
                  fontSize: 10,
                  fill: "hsl(240 5% 65%)",
                }}
              />
              <ZAxis range={[40, 80]} />
              <ReferenceArea
                x1={Math.log10(0.5)}
                y1={0}
                x2={Math.log10(quickMin)}
                y2={10}
                fill="hsl(160 84% 39%)"
                fillOpacity={0.06}
                stroke="hsl(160 84% 39%)"
                strokeOpacity={0.15}
                strokeDasharray="3 3"
                label={{
                  value: "Quick wins",
                  position: "insideTopLeft",
                  fontSize: 9,
                  fill: "hsl(160 84% 65%)",
                }}
              />
              <ReferenceArea
                x1={Math.log10(quickMin)}
                y1={0}
                x2={Math.log10(1440)}
                y2={10}
                fill="hsl(217 91% 60%)"
                fillOpacity={0.05}
                stroke="hsl(217 91% 60%)"
                strokeOpacity={0.1}
                strokeDasharray="3 3"
                label={{
                  value: "Held winners",
                  position: "insideTopRight",
                  fontSize: 9,
                  fill: "hsl(217 91% 70%)",
                }}
              />
              <ReferenceArea
                x1={Math.log10(0.5)}
                y1={-10}
                x2={Math.log10(quickMin)}
                y2={0}
                fill="hsl(35 92% 60%)"
                fillOpacity={0.05}
                stroke="hsl(35 92% 60%)"
                strokeOpacity={0.1}
                strokeDasharray="3 3"
                label={{
                  value: "Scalp losses",
                  position: "insideBottomLeft",
                  fontSize: 9,
                  fill: "hsl(35 92% 70%)",
                }}
              />
              <ReferenceArea
                x1={Math.log10(heldMin)}
                y1={-10}
                x2={Math.log10(1440)}
                y2={0}
                fill="hsl(0 84% 60%)"
                fillOpacity={0.06}
                stroke="hsl(0 84% 60%)"
                strokeOpacity={0.15}
                strokeDasharray="3 3"
                label={{
                  value: "Bag holders",
                  position: "insideBottomRight",
                  fontSize: 9,
                  fill: "hsl(0 84% 70%)",
                }}
              />
              <Tooltip cursor={{ strokeDasharray: "3 3" }} content={<ScatterTooltip />} />
              <Scatter name="Loss" data={loss} fill="hsl(0 84% 60%)" />
              <Scatter name="Win" data={win} fill="hsl(160 84% 45%)" />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <Quadrant
            label="Quick wins"
            count={data.countByQuadrant.QUICK_WIN}
            medianR={data.medianRByQuadrant.QUICK_WIN}
            medianMin={data.medianMinutesByQuadrant.QUICK_WIN}
            tone="success"
          />
          <Quadrant
            label="Held winners"
            count={data.countByQuadrant.HELD_WINNER}
            medianR={data.medianRByQuadrant.HELD_WINNER}
            medianMin={data.medianMinutesByQuadrant.HELD_WINNER}
            tone="info"
          />
          <Quadrant
            label="Scalp losses"
            count={data.countByQuadrant.SCALP_LOSS}
            medianR={data.medianRByQuadrant.SCALP_LOSS}
            medianMin={data.medianMinutesByQuadrant.SCALP_LOSS}
            tone="warning"
          />
          <Quadrant
            label="Bag holders"
            count={data.countByQuadrant.BAG_HOLDER}
            medianR={data.medianRByQuadrant.BAG_HOLDER}
            medianMin={data.medianMinutesByQuadrant.BAG_HOLDER}
            tone="destructive"
          />
        </div>
        <p className="mt-3 text-[10px] text-muted-foreground">
          Quick &lt; {quickMin}m · Held &gt; {heldMin}m · Median hold {formatNumber(data.medianMinutes, { maximumFractionDigits: 1 })} min
        </p>
      </CardContent>
    </Card>
  );
}

function Quadrant({
  label,
  count,
  medianR,
  medianMin,
  tone,
}: {
  label: string;
  count: number;
  medianR: number;
  medianMin: number;
  tone: "success" | "info" | "warning" | "destructive";
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-white/[0.06] bg-zinc-950/40 p-2.5",
        tone === "success" && "border-success/30",
        tone === "destructive" && "border-destructive/30",
        tone === "warning" && "border-warning/30",
        tone === "info" && "border-info/30"
      )}
    >
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 font-numeric text-base font-semibold tabular-nums",
          tone === "success" && "text-success",
          tone === "destructive" && "text-destructive",
          tone === "warning" && "text-warning",
          tone === "info" && "text-info"
        )}
      >
        {count}
      </p>
      <p className="text-[10px] text-muted-foreground">
        {medianR >= 0 ? "+" : ""}
        {medianR.toFixed(2)}R · {medianMin.toFixed(0)}m
      </p>
    </div>
  );
}
