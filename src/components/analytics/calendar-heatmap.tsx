"use client";

import * as React from "react";
import { useMemo } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface CalendarDay {
  date: string;
  netR: number;
  pnl: number;
  trades: number;
}

interface CalendarHeatmapProps {
  days: CalendarDay[];
  startDate: Date;
  isLoading?: boolean;
}

const DAY_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""];

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function getIntensity(value: number): string {
  if (value > 3) return "bg-emerald-500";
  if (value > 1.5) return "bg-emerald-500/70";
  if (value > 0.5) return "bg-emerald-500/40";
  if (value > 0) return "bg-emerald-500/20";
  if (value === 0) return "bg-zinc-800/40";
  if (value > -0.5) return "bg-rose-500/20";
  if (value > -1.5) return "bg-rose-500/40";
  if (value > -3) return "bg-rose-500/70";
  return "bg-rose-500";
}

function CalendarCell({ day, monthStart }: { day: CalendarDay | null; monthStart: boolean }) {
  if (!day) {
    return <div className="aspect-square w-3" />;
  }
  const isFuture = new Date(day.date) > new Date();
  const intensity = isFuture ? "bg-zinc-900/40" : getIntensity(day.netR);
  return (
    <div
      className={cn(
        "group relative aspect-square w-3 rounded-sm",
        intensity,
        monthStart && "ml-2"
      )}
      title={`${day.date}: ${day.netR >= 0 ? "+" : ""}${day.netR.toFixed(2)}R · ${day.trades} trades`}
    />
  );
}

export function CalendarHeatmap({ days, startDate, isLoading }: CalendarHeatmapProps) {
  const matrix = useMemo(() => {
    const map = new Map<string, CalendarDay>();
    for (const d of days) {
      map.set(d.date, d);
    }
    const start = startOfDay(startDate);
    const end = startOfDay(new Date());
    const totalDays =
      Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
    const weeks: Array<Array<CalendarDay | null>> = [];
    let current: CalendarDay[] = Array.from({ length: 7 }, () => null as unknown as CalendarDay);
    const firstDay = start.getDay();
    for (let i = 0; i < firstDay; i += 1) {
      (current as unknown as Array<CalendarDay | null>).push(null);
    }
    for (let i = 0; i < totalDays; i += 1) {
      const d = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const day = map.get(key) ?? {
        date: key,
        netR: 0,
        pnl: 0,
        trades: 0,
      };
      (current as unknown as Array<CalendarDay | null>).push(day);
      if ((current as unknown as Array<CalendarDay | null>).length === 7) {
        weeks.push(current as unknown as Array<CalendarDay | null>);
        current = [] as unknown as Array<CalendarDay>;
      }
    }
    if ((current as unknown as Array<CalendarDay | null>).length > 0) {
      weeks.push(current as unknown as Array<CalendarDay | null>);
    }
    return { weeks, totalDays };
  }, [days, startDate]);

  if (isLoading) {
    return (
      <Card variant="glass">
        <CardHeader>
          <Skeleton className="h-4 w-32" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    );
  }

  const monthLabels: Array<{ label: string; weekIndex: number }> = [];
  let lastMonth = -1;
  matrix.weeks.forEach((week, weekIndex) => {
    for (const day of week) {
      if (day) {
        const month = new Date(day.date).getMonth();
        if (month !== lastMonth) {
          monthLabels.push({
            label: new Date(day.date).toLocaleDateString("en-US", { month: "short" }),
            weekIndex,
          });
          lastMonth = month;
        }
        break;
      }
    }
  });

  return (
    <Card variant="glass">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle>Calendar Heatmap</CardTitle>
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
          <span>−3R</span>
          <span className="inline-flex items-center gap-0.5">
            <span className="h-2 w-2 rounded-sm bg-rose-500/70" />
            <span className="h-2 w-2 rounded-sm bg-rose-500/20" />
            <span className="h-2 w-2 rounded-sm bg-zinc-800/40" />
            <span className="h-2 w-2 rounded-sm bg-emerald-500/20" />
            <span className="h-2 w-2 rounded-sm bg-emerald-500/70" />
          </span>
          <span>+3R</span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto scrollbar-thin">
          <div className="min-w-[760px]">
            <div className="ml-7 mb-1 grid grid-flow-col auto-cols-min gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
              {monthLabels.map((m, idx) => (
                <span
                  key={`${m.label}-${idx}`}
                  style={{ gridColumnStart: m.weekIndex + 1 }}
                >
                  {m.label}
                </span>
              ))}
            </div>
            <div className="flex gap-1">
              <div className="flex w-7 flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                {DAY_LABELS.map((label, idx) => (
                  <span key={idx} className="h-3 leading-3">
                    {label}
                  </span>
                ))}
              </div>
              <div className="flex gap-1">
                {matrix.weeks.map((week, weekIdx) => (
                  <div key={weekIdx} className="flex flex-col gap-1">
                    {week.map((day, dayIdx) => (
                      <CalendarCell
                        key={dayIdx}
                        day={day}
                        monthStart={dayIdx === 0 && weekIdx > 0}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
              <span>{matrix.totalDays} days</span>
              <span>
                Hover a square for daily R
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
