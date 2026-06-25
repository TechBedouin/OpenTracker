"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AnimatedNumber } from "@/components/motion/counter";
import { cn } from "@/lib/utils";
import type { AsymmetryScoreComponents } from "@/lib/analytics/asymmetry";

interface AsymmetryScoreCardProps {
  score: AsymmetryScoreComponents;
  isLoading?: boolean;
}

function gradeTone(grade: AsymmetryScoreComponents["grade"]): {
  bg: string;
  text: string;
  ring: string;
} {
  switch (grade) {
    case "ELITE":
      return {
        bg: "from-emerald-500/30 via-emerald-400/20 to-emerald-500/10",
        text: "text-emerald-200",
        ring: "ring-emerald-400/30",
      };
    case "STRONG":
      return {
        bg: "from-cyan-500/30 via-cyan-400/20 to-cyan-500/10",
        text: "text-cyan-200",
        ring: "ring-cyan-400/30",
      };
    case "FAIR":
      return {
        bg: "from-amber-500/30 via-amber-400/20 to-amber-500/10",
        text: "text-amber-200",
        ring: "ring-amber-400/30",
      };
    case "WEAK":
      return {
        bg: "from-orange-500/30 via-orange-400/20 to-orange-500/10",
        text: "text-orange-200",
        ring: "ring-orange-400/30",
      };
    case "BROKEN":
    default:
      return {
        bg: "from-rose-500/30 via-rose-400/20 to-rose-500/10",
        text: "text-rose-200",
        ring: "ring-rose-400/30",
      };
  }
}

export function AsymmetryScoreCard({ score, isLoading }: AsymmetryScoreCardProps) {
  if (isLoading) {
    return (
      <Card variant="glass" className="overflow-hidden">
        <CardContent className="p-6">
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    );
  }

  const tone = gradeTone(score.grade);
  const components = [
    { label: "Expectancy", value: score.expectancyScore, max: 30 },
    { label: "Win × RR", value: score.winRRScore, max: 25 },
    { label: "Sharpe", value: score.sharpeScore, max: 20 },
    { label: "Adherence", value: score.adherenceScore, max: 15 },
    { label: "Decay", value: score.decayScore, max: 10 },
  ];

  return (
    <Card variant="glass" className="relative overflow-hidden">
      <div
        className={cn("pointer-events-none absolute inset-0 bg-gradient-to-br", tone.bg)}
        aria-hidden
      />
      <CardContent className="relative grid grid-cols-1 gap-4 p-6 lg:grid-cols-[auto_1fr]">
        <div className="flex flex-col items-center justify-center gap-2 lg:border-r lg:border-white/[0.06] lg:pr-6">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden />
            Asymmetry Score
          </div>
          <div
            className={cn(
              "flex h-32 w-32 items-center justify-center rounded-full ring-2",
              tone.ring,
              "bg-zinc-950/60 backdrop-blur-md"
            )}
          >
            <div className="text-center">
              <AnimatedNumber
                value={score.total}
                format="number"
                className={cn("text-5xl font-bold tracking-tight", tone.text)}
              />
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                of 100
              </p>
            </div>
          </div>
          <Badge
            variant={
              score.grade === "ELITE" || score.grade === "STRONG"
                ? "success"
                : score.grade === "FAIR"
                  ? "warning"
                  : "destructive"
            }
            size="lg"
          >
            {score.grade}
          </Badge>
        </div>
        <div className="space-y-3">
          {components.map((c) => {
            const pct = c.max > 0 ? (c.value / c.max) * 100 : 0;
            return (
              <div key={c.label}>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{c.label}</span>
                  <span className="font-numeric font-semibold tabular-nums text-foreground">
                    {c.value.toFixed(1)} / {c.max}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800/60">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-slow",
                      pct >= 70
                        ? "bg-emerald-500"
                        : pct >= 40
                          ? "bg-amber-500"
                          : "bg-rose-500"
                    )}
                    style={{ width: `${Math.max(2, Math.min(100, pct))}%` }}
                  />
                </div>
              </div>
            );
          })}
          {score.notes.length > 0 ? (
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              {score.notes.map((note, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="mt-1 inline-block h-1 w-1 shrink-0 rounded-full bg-primary" />
                  {note}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
