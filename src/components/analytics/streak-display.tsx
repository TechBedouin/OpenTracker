"use client";

import * as React from "react";
import { Flame, Snowflake } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatNumber } from "@/lib/utils";
import type { StreakSummary } from "@/lib/analytics/streaks";

interface StreakDisplayProps {
  data: StreakSummary;
  isLoading?: boolean;
}

export function StreakDisplay({ data, isLoading }: StreakDisplayProps) {
  if (isLoading) {
    return (
      <Card variant="glass">
        <CardHeader>
          <Skeleton className="h-4 w-32" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-4 w-full" />
        </CardContent>
      </Card>
    );
  }

  const currentType = data.currentStreakType;
  const Icon = currentType === "win" ? Flame : currentType === "loss" ? Snowflake : null;
  const tone =
    currentType === "win"
      ? "success"
      : currentType === "loss"
        ? "destructive"
        : "info";

  return (
    <Card variant="glass">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Streak Analysis</CardTitle>
        <Badge variant={tone === "info" ? "outline" : (tone as "success" | "destructive")} size="sm">
          {data.streakConditionalWinRate.toFixed(0)}% WR after a loss
        </Badge>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile
            label="Current streak"
            value={`${data.currentStreak} ${currentType === "win" ? "W" : currentType === "loss" ? "L" : ""}`}
            tone={tone}
            icon={Icon ? <Icon className="h-3.5 w-3.5" /> : null}
          />
          <StatTile
            label="Longest W streak"
            value={formatNumber(data.longestWinStreak)}
            tone="success"
            icon={<Flame className="h-3.5 w-3.5" />}
          />
          <StatTile
            label="Longest L streak"
            value={formatNumber(data.longestLossStreak)}
            tone="destructive"
            icon={<Snowflake className="h-3.5 w-3.5" />}
          />
          <StatTile
            label="WR after loss"
            value={`${data.streakConditionalWinRate.toFixed(0)}%`}
            tone={data.streakConditionalWinRate >= 50 ? "success" : data.streakConditionalWinRate >= 35 ? "warning" : "destructive"}
            icon={null}
          />
        </div>
        {data.streakDistribution.length > 0 ? (
          <div className="mt-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Distribution
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {data.streakDistribution.slice(0, 12).map((d) => (
                <div
                  key={d.length}
                  className="flex flex-col items-center rounded-md border border-white/[0.06] bg-zinc-950/40 px-2 py-1 text-[10px] uppercase tracking-wider"
                >
                  <span className="text-muted-foreground">{d.length}x</span>
                  <span className="mt-0.5 flex items-center gap-1">
                    {d.wins > 0 ? (
                      <span className="text-success">{d.wins}W</span>
                    ) : null}
                    {d.losses > 0 ? (
                      <span className="text-destructive">{d.losses}L</span>
                    ) : null}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
        {data.streakConditionalWinRate < 35 ? (
          <p className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            Trading immediately after a loss drops your WR to{" "}
            {data.streakConditionalWinRate.toFixed(0)}%. Consider a forced cooldown.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function StatTile({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: string;
  tone: "success" | "destructive" | "warning" | "info";
  icon: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-white/[0.06] bg-zinc-950/40 p-3",
        tone === "success" && "border-success/30",
        tone === "destructive" && "border-destructive/30",
        tone === "warning" && "border-warning/30"
      )}
    >
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
        {icon}
        {label}
      </div>
      <p
        className={cn(
          "mt-1 font-numeric text-lg font-semibold tabular-nums",
          tone === "success" && "text-success",
          tone === "destructive" && "text-destructive",
          tone === "warning" && "text-warning",
          tone === "info" && "text-foreground"
        )}
      >
        {value}
      </p>
    </div>
  );
}
