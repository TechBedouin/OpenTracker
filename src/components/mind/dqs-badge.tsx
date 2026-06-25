"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type DqsSize = "sm" | "default" | "lg" | "xl";

interface DqsBadgeProps {
  score: number | null;
  size?: DqsSize;
  showLabel?: boolean;
  className?: string;
}

const sizeMap: Record<DqsSize, { ring: number; stroke: number; label: string; number: string; sub: string }> = {
  sm: { ring: 36, stroke: 3, label: "text-[9px]", number: "text-base", sub: "text-[9px]" },
  default: { ring: 56, stroke: 4, label: "text-[10px]", number: "text-xl", sub: "text-[10px]" },
  lg: { ring: 88, stroke: 6, label: "text-[10px]", number: "text-3xl", sub: "text-[10px]" },
  xl: { ring: 120, stroke: 8, label: "text-xs", number: "text-4xl", sub: "text-xs" },
};

function colorFor(score: number | null): { stroke: string; text: string; grade: string } {
  if (score === null) {
    return { stroke: "hsl(var(--muted-foreground))", text: "text-muted-foreground", grade: "—" };
  }
  if (score >= 85) {
    return { stroke: "hsl(var(--success))", text: "text-success", grade: "Elite" };
  }
  if (score >= 70) {
    return { stroke: "hsl(160 84% 50%)", text: "text-success", grade: "Strong" };
  }
  if (score >= 50) {
    return { stroke: "hsl(var(--info))", text: "text-info", grade: "Neutral" };
  }
  if (score >= 30) {
    return { stroke: "hsl(var(--warning))", text: "text-warning", grade: "Weak" };
  }
  return { stroke: "hsl(var(--destructive))", text: "text-destructive", grade: "Critical" };
}

export function DqsBadge({ score, size = "default", showLabel = true, className }: DqsBadgeProps) {
  const dim = sizeMap[size];
  const safe = score ?? 0;
  const radius = (dim.ring - dim.stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (safe / 100) * circumference;
  const color = colorFor(score);

  return (
    <div className={cn("inline-flex flex-col items-center gap-1", className)}>
      <div
        className="relative inline-flex items-center justify-center"
        style={{ width: dim.ring, height: dim.ring }}
      >
        <svg
          width={dim.ring}
          height={dim.ring}
          viewBox={`0 0 ${dim.ring} ${dim.ring}`}
          className="-rotate-90"
        >
          <circle
            cx={dim.ring / 2}
            cy={dim.ring / 2}
            r={radius}
            stroke="hsl(var(--white) / 0.06)"
            strokeWidth={dim.stroke}
            fill="none"
          />
          <circle
            cx={dim.ring / 2}
            cy={dim.ring / 2}
            r={radius}
            stroke={color.stroke}
            strokeWidth={dim.stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: "stroke-dashoffset 600ms cubic-bezier(0.25, 1, 0.5, 1)" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={cn("font-numeric font-semibold tabular-nums", dim.number, color.text)}>
            {score === null ? "—" : score}
          </span>
          {showLabel ? (
            <span
              className={cn(
                "font-semibold uppercase tracking-wider text-muted-foreground",
                dim.sub
              )}
            >
              DQS
            </span>
          ) : null}
        </div>
      </div>
      {showLabel && size === "xl" ? (
        <span className={cn("font-medium", dim.label, color.text)}>{color.grade}</span>
      ) : null}
    </div>
  );
}
