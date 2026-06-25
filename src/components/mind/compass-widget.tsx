"use client";

import * as React from "react";
import { Compass } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EmotionalBaselineSummary, DriftSignal } from "@/lib/mind/mood";

interface CompassWidgetProps {
  current: { mood: number; energy: number } | null;
  baseline: EmotionalBaselineSummary | null;
  drift: DriftSignal | null;
  size?: number;
  className?: string;
}

const RING_LABELS = [
  { angle: 0, label: "Peak" },
  { angle: 45, label: "Strong" },
  { angle: 90, label: "Neutral" },
  { angle: 135, label: "Wavering" },
  { angle: 180, label: "Low" },
  { angle: 225, label: "Drained" },
  { angle: 270, label: "Rough" },
  { angle: 315, label: "Recovering" },
];

export function CompassWidget({
  current,
  baseline,
  drift,
  size = 168,
  className,
}: CompassWidgetProps) {
  const score = current ? (current.mood + current.energy) / 2 : null;
  const baselineScore = baseline ? (baseline.moodMean + baseline.energyMean) / 2 : null;
  const needleAngle = score === null ? 0 : ((score - 1) / 9) * 180 - 90;
  const baselineAngle =
    baselineScore === null ? 0 : ((baselineScore - 1) / 9) * 180 - 90;

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4",
        className
      )}
    >
      <div className="flex w-full items-center justify-between">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Compass
        </p>
        <Compass className="h-4 w-4 text-primary" aria-hidden />
      </div>
      <div
        className="relative"
        style={{ width: size, height: size / 2 + 16 }}
      >
        <svg width={size} height={size / 2 + 16} viewBox={`0 0 ${size} ${size / 2 + 16}`}>
          <defs>
            <linearGradient id="compassGrad" x1="0%" x2="100%" y1="0%" y2="0%">
              <stop offset="0%" stopColor="hsl(var(--destructive))" stopOpacity="0.6" />
              <stop offset="50%" stopColor="hsl(var(--warning))" stopOpacity="0.6" />
              <stop offset="100%" stopColor="hsl(var(--success))" stopOpacity="0.6" />
            </linearGradient>
          </defs>
          <path
            d={describeArc(size / 2, size / 2, size / 2 - 4, 0, 180)}
            fill="url(#compassGrad)"
            opacity={0.35}
          />
          <path
            d={describeArc(size / 2, size / 2, size / 2 - 4, 0, 180)}
            fill="none"
            stroke="hsl(var(--white) / 0.1)"
            strokeWidth={1}
          />
          {RING_LABELS.map((label) => {
            const rad = ((label.angle - 90) * Math.PI) / 180;
            const r = size / 2 - 16;
            const x = size / 2 + r * Math.cos(rad);
            const y = size / 2 + r * Math.sin(rad);
            return (
              <text
                key={label.angle}
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={8}
                fill="hsl(var(--muted-foreground))"
              >
                {label.label}
              </text>
            );
          })}
          {baselineScore !== null ? (
            <line
              x1={size / 2}
              y1={size / 2}
              x2={size / 2 + Math.cos(((baselineAngle - 90) * Math.PI) / 180) * (size / 2 - 10)}
              y2={size / 2 + Math.sin(((baselineAngle - 90) * Math.PI) / 180) * (size / 2 - 10)}
              stroke="hsl(var(--white) / 0.4)"
              strokeWidth={1.5}
              strokeDasharray="3 3"
            />
          ) : null}
          {score !== null ? (
            <g style={{ transition: "transform 600ms cubic-bezier(0.25, 1, 0.5, 1)" }}>
              <line
                x1={size / 2}
                y1={size / 2}
                x2={size / 2 + Math.cos(((needleAngle - 90) * Math.PI) / 180) * (size / 2 - 10)}
                y2={size / 2 + Math.sin(((needleAngle - 90) * Math.PI) / 180) * (size / 2 - 10)}
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                strokeLinecap="round"
              />
              <circle cx={size / 2} cy={size / 2} r={4} fill="hsl(var(--primary))" />
            </g>
          ) : null}
        </svg>
      </div>
      <div className="text-center">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
          Current vs 30d baseline
        </p>
        <p
          className={cn(
            "mt-0.5 text-sm font-semibold",
            drift?.level === "significant" && "text-destructive",
            drift?.level === "elevated" && "text-warning",
            drift?.level === "calm" && "text-foreground"
          )}
        >
          {drift?.message ?? "Log a check-in to anchor the compass."}
        </p>
        {score !== null ? (
          <p className="mt-1 font-numeric text-2xl font-semibold tabular-nums">
            {score.toFixed(1)}
            <span className="text-xs text-muted-foreground"> /10</span>
          </p>
        ) : null}
      </div>
    </div>
  );
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 180) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}
