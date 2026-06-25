"use client";

import * as React from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface CalendarSectionDay {
  date: string;
  netR: number;
  pnl: number;
  trades: number;
}

interface CalendarSectionProps {
  days: CalendarSectionDay[];
  title?: string;
}

function cellColor(day: CalendarSectionDay): string {
  if (day.trades === 0) return "bg-white/[0.02]";
  const intensity = Math.min(1, Math.abs(day.netR) / 4);
  const opacity =
    intensity < 0.25
      ? "/20"
      : intensity < 0.5
        ? "/40"
        : intensity < 0.75
          ? "/70"
          : "";
  return day.netR >= 0
    ? `bg-success${opacity}`
    : `bg-destructive${opacity}`;
}

function fmtDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(iso));
}

export function ReportSectionCalendar({
  days,
  title = "Calendar Heatmap",
}: CalendarSectionProps) {
  if (days.length === 0) {
    return (
      <Card variant="glass">
        <CardHeader>
          <CardTitle className="text-base">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="py-8 text-center text-sm text-muted-foreground">
            No trading days in this period.
          </p>
        </CardContent>
      </Card>
    );
  }

  const totalR = days.reduce((acc, d) => acc + d.netR, 0);
  const tradeDays = days.filter((d) => d.trades > 0).length;
  const bestDay = [...days].sort((a, b) => b.netR - a.netR)[0];
  const worstDay = [...days].sort((a, b) => a.netR - b.netR)[0];

  return (
    <Card variant="glass">
      <CardHeader className="flex flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            {tradeDays} trading days · {days.length} calendar days
          </p>
        </div>
        <div className="text-right">
          <div
            className={cn(
              "font-numeric text-lg font-semibold tabular-nums",
              totalR >= 0 ? "text-success" : "text-destructive"
            )}
          >
            {totalR >= 0 ? "+" : ""}
            {totalR.toFixed(1)}R
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-flow-col grid-rows-7 gap-1.5 overflow-x-auto pb-2">
          {days.map((day) => (
            <div
              key={day.date}
              title={`${fmtDate(day.date)} · ${day.trades} trade${
                day.trades === 1 ? "" : "s"
              } · ${day.netR >= 0 ? "+" : ""}${day.netR.toFixed(2)}R`}
              className={cn(
                "h-3.5 w-3.5 rounded-[3px] transition-transform hover:scale-125",
                cellColor(day)
              )}
            />
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-3">
            <span>Less</span>
            <div className="flex items-center gap-1">
              <div className="h-3 w-3 rounded-[3px] bg-white/[0.02]" />
              <div className="h-3 w-3 rounded-[3px] bg-success/20" />
              <div className="h-3 w-3 rounded-[3px] bg-success/40" />
              <div className="h-3 w-3 rounded-[3px] bg-success/70" />
              <div className="h-3 w-3 rounded-[3px] bg-success" />
            </div>
            <span>More</span>
          </div>
          <div className="flex items-center gap-4">
            {bestDay && bestDay.trades > 0 ? (
              <span>
                Best{" "}
                <span className="text-success">
                  {fmtDate(bestDay.date)} · +{bestDay.netR.toFixed(1)}R
                </span>
              </span>
            ) : null}
            {worstDay && worstDay.netR < 0 ? (
              <span>
                Worst{" "}
                <span className="text-destructive">
                  {fmtDate(worstDay.date)} · {worstDay.netR.toFixed(1)}R
                </span>
              </span>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
