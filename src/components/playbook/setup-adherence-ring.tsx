"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { adherenceColor } from "@/lib/playbook/adherence";

interface SetupAdherenceRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  className?: string;
  showValue?: boolean;
}

const COLOR_MAP: Record<
  "success" | "warning" | "destructive" | "muted",
  { stroke: string; glow: string }
> = {
  success: {
    stroke: "stroke-success",
    glow: "drop-shadow-[0_0_6px_rgba(16,185,129,0.4)]",
  },
  warning: {
    stroke: "stroke-warning",
    glow: "drop-shadow-[0_0_6px_rgba(245,158,11,0.4)]",
  },
  destructive: {
    stroke: "stroke-destructive",
    glow: "drop-shadow-[0_0_6px_rgba(239,68,68,0.4)]",
  },
  muted: {
    stroke: "stroke-zinc-700",
    glow: "",
  },
};

export function SetupAdherenceRing({
  score,
  size = 56,
  strokeWidth = 5,
  label,
  className,
  showValue = true,
}: SetupAdherenceRingProps) {
  const variant = adherenceColor(score);
  const safe = Math.max(0, Math.min(100, score));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - safe / 100);
  const colorInfo = COLOR_MAP[variant];

  return (
    <div
      className={cn(
        "relative inline-flex items-center justify-center",
        className
      )}
      role="img"
      aria-label={`Adherence ${safe}%`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className={cn("-rotate-90 transition-transform duration-base", colorInfo.glow)}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-zinc-800/80"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={cn(
            "transition-all duration-slow ease-spring",
            colorInfo.stroke
          )}
        />
      </svg>
      {showValue ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={cn(
              "font-numeric font-semibold tabular-nums leading-none",
              size >= 64 ? "text-base" : "text-sm"
            )}
          >
            {safe}%
          </span>
          {label ? (
            <span className="mt-0.5 text-[9px] font-medium uppercase tracking-wider text-muted-foreground">
              {label}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
