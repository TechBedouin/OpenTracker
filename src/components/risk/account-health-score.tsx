"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Activity, ShieldCheck, ShieldAlert } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface AccountHealthScoreProps {
  score: number;
  riskDiscipline?: number;
  ddControl?: number;
  rrConsistency?: number;
  className?: string;
}

export function AccountHealthScore({
  score,
  riskDiscipline = 0,
  ddControl = 0,
  rrConsistency = 0,
  className,
}: AccountHealthScoreProps) {
  const safe = clampScore(score);
  const tone = severityFor(safe);
  const Icon = safe >= 70 ? ShieldCheck : ShieldAlert;

  const ringStyle = React.useMemo(() => {
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference * (1 - safe / 100);
    return { circumference, offset, radius };
  }, [safe]);

  return (
    <Card variant="glass" className={cn("overflow-hidden", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-primary" aria-hidden />
              Account Health
            </CardTitle>
            <CardDescription>
              Composite of risk discipline, DD control, and R:R consistency.
            </CardDescription>
          </div>
          <span
            className={cn(
              "rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
              tone.tagClass,
            )}
          >
            {tone.label}
          </span>
        </div>
      </CardHeader>
      <CardContent className="flex items-center gap-6">
        <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
          <svg
            viewBox="0 0 140 140"
            className="absolute inset-0 h-full w-full -rotate-90"
            aria-hidden
          >
            <circle
              cx="70"
              cy="70"
              r={ringStyle.radius}
              fill="none"
              stroke="hsl(var(--border))"
              strokeWidth="10"
              opacity="0.4"
            />
            <motion.circle
              cx="70"
              cy="70"
              r={ringStyle.radius}
              fill="none"
              stroke={tone.stroke}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={ringStyle.circumference}
              initial={{ strokeDashoffset: ringStyle.circumference }}
              animate={{ strokeDashoffset: ringStyle.offset }}
              transition={{ duration: 1.1, ease: [0.25, 1, 0.5, 1] }}
            />
          </svg>
          <div className="flex flex-col items-center">
            <motion.span
              key={safe}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="font-numeric text-4xl font-semibold tabular-nums text-foreground"
            >
              {safe}
            </motion.span>
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
              / 100
            </span>
          </div>
        </div>
        <div className="flex-1 space-y-3">
          <ComponentRow label="Risk discipline" value={riskDiscipline} weight={40} />
          <ComponentRow label="DD control" value={ddControl} weight={30} />
          <ComponentRow label="R:R consistency" value={rrConsistency} weight={30} />
          <div className="flex items-center gap-2 pt-1 text-xs text-muted-foreground">
            <Icon className="h-3.5 w-3.5" aria-hidden />
            <span>{tone.helper}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface ComponentRowProps {
  label: string;
  value: number;
  weight: number;
}

function ComponentRow({ label, value, weight }: ComponentRowProps) {
  const pct = clampScore(value);
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-numeric tabular-nums text-foreground">
          {pct} <span className="text-muted-foreground/70">· {weight}%</span>
        </span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800/60">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400"
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.7, ease: [0.25, 1, 0.5, 1] }}
        />
      </div>
    </div>
  );
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(Math.round(value), 0), 100);
}

function severityFor(score: number) {
  if (score >= 85) {
    return {
      label: "Excellent",
      helper: "Trade the plan.",
      tagClass: "bg-success/15 text-success",
      stroke: "hsl(var(--success))",
    };
  }
  if (score >= 70) {
    return {
      label: "Healthy",
      helper: "Stay the course.",
      tagClass: "bg-info/15 text-info",
      stroke: "hsl(var(--info))",
    };
  }
  if (score >= 50) {
    return {
      label: "Caution",
      helper: "Review deviation pattern.",
      tagClass: "bg-warning/15 text-warning",
      stroke: "hsl(var(--warning))",
    };
  }
  if (score >= 30) {
    return {
      label: "Stressed",
      helper: "Reduce size, increase discipline.",
      tagClass: "bg-destructive/15 text-destructive",
      stroke: "hsl(var(--destructive))",
    };
  }
  return {
    label: "Critical",
    helper: "Step back. Reset.",
    tagClass: "bg-destructive/30 text-destructive",
    stroke: "hsl(var(--destructive))",
  };
}
