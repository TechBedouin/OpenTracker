"use client";

import * as React from "react";
import Link from "next/link";
import { Calendar } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export interface AdherenceHeatmapCell {
  setupId: string;
  setupName: string;
  weekStart: string;
  score: number | null;
  count: number;
}

interface AdherenceHeatmapProps {
  cells: AdherenceHeatmapCell[];
  setups: { id: string; name: string }[];
  className?: string;
}

function colorForScore(score: number | null): string {
  if (score === null) return "bg-zinc-900/40";
  if (score >= 80) return "bg-success/60";
  if (score >= 60) return "bg-warning/60";
  if (score > 0) return "bg-destructive/60";
  return "bg-zinc-800/60";
}

function formatWeekLabel(weekStart: string): string {
  const date = new Date(weekStart);
  if (Number.isNaN(date.getTime())) return weekStart;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(date);
}

function buildWeeks(months: number): string[] {
  const weeks: string[] = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setUTCMonth(today.getUTCMonth() - months);
  const day = start.getUTCDay();
  const offsetToMonday = (day + 6) % 7;
  start.setUTCDate(start.getUTCDate() - offsetToMonday);
  const cursor = new Date(start);
  while (cursor <= today) {
    weeks.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }
  return weeks;
}

export function AdherenceHeatmap({ cells, setups, className }: AdherenceHeatmapProps) {
  const weeks = React.useMemo(() => buildWeeks(12), []);
  const cellMap = React.useMemo(() => {
    const map = new Map<string, AdherenceHeatmapCell>();
    for (const cell of cells) {
      map.set(`${cell.setupId}:${cell.weekStart}`, cell);
    }
    return map;
  }, [cells]);

  if (setups.length === 0) {
    return (
      <Card variant="glass" className={className}>
        <CardContent className="flex flex-col items-center gap-2 p-6 text-center text-sm text-muted-foreground">
          <Calendar className="h-5 w-5" />
          <p>No setups to map yet.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card variant="glass" className={className}>
      <CardContent className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Adherence heatmap
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Last 12 months, weekly resolution
            </p>
          </div>
          <Legend />
        </div>
        <div className="overflow-x-auto scrollbar-thin">
          <TooltipProvider delayDuration={150}>
            <div className="min-w-[700px] space-y-1">
              <div
                className="grid items-center gap-[3px] text-[10px] text-muted-foreground"
                style={{
                  gridTemplateColumns: `160px repeat(${weeks.length}, minmax(10px, 1fr))`,
                }}
              >
                <div />
                {weeks.map((week, idx) => (
                  <div
                    key={week}
                    className={cn(
                      "text-center",
                      idx % 4 === 0 ? "opacity-100" : "opacity-0"
                    )}
                  >
                    {formatWeekLabel(week)}
                  </div>
                ))}
              </div>
              {setups.map((setup) => (
                <div
                  key={setup.id}
                  className="grid items-center gap-[3px]"
                  style={{
                    gridTemplateColumns: `160px repeat(${weeks.length}, minmax(10px, 1fr))`,
                  }}
                >
                  <Link
                    href={`/playbook/${setup.id}`}
                    className="truncate text-xs text-foreground hover:text-primary"
                  >
                    {setup.name}
                  </Link>
                  {weeks.map((week) => {
                    const cell = cellMap.get(`${setup.id}:${week}`);
                    const score = cell?.score ?? null;
                    return (
                      <Tooltip key={week}>
                        <TooltipTrigger asChild>
                          <div
                            className={cn(
                              "h-4 w-full rounded-sm border border-white/[0.04] transition-transform hover:scale-110",
                              colorForScore(score)
                            )}
                            aria-label={
                              score === null
                                ? `${setup.name} - no data`
                                : `${setup.name} ${score.toFixed(0)}% adherence`
                            }
                          />
                        </TooltipTrigger>
                        <TooltipContent side="top">
                          <p className="text-xs font-medium">
                            {setup.name}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            Week of {formatWeekLabel(week)}
                          </p>
                          {score !== null ? (
                            <p className="text-xs">
                              {score.toFixed(0)}% adherence ({cell?.count ?? 0}{" "}
                              trade{(cell?.count ?? 0) === 1 ? "" : "s"})
                            </p>
                          ) : (
                            <p className="text-xs text-muted-foreground">
                              No trades
                            </p>
                          )}
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              ))}
            </div>
          </TooltipProvider>
        </div>
      </CardContent>
    </Card>
  );
}

function Legend() {
  return (
    <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
      <span>&lt; 60%</span>
      <span className="h-3 w-3 rounded-sm bg-destructive/60" aria-hidden />
      <span className="h-3 w-3 rounded-sm bg-warning/60" aria-hidden />
      <span className="h-3 w-3 rounded-sm bg-success/60" aria-hidden />
      <span>≥ 80%</span>
    </div>
  );
}
