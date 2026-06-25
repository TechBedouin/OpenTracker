"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface ConfidenceSelectorProps {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

const LEVELS: { value: number; emoji: string; label: string; color: string }[] = [
  { value: 1, emoji: "😰", label: "Panic", color: "text-red-400" },
  { value: 2, emoji: "😟", label: "Fear", color: "text-red-400" },
  { value: 3, emoji: "😕", label: "Unsure", color: "text-red-300" },
  { value: 4, emoji: "😐", label: "Hesitant", color: "text-orange-300" },
  { value: 5, emoji: "🙂", label: "Neutral", color: "text-orange-300" },
  { value: 6, emoji: "🙂", label: "Leaning in", color: "text-amber-300" },
  { value: 7, emoji: "😎", label: "Confident", color: "text-emerald-300" },
  { value: 8, emoji: "😎", label: "Strong", color: "text-emerald-400" },
  { value: 9, emoji: "🔥", label: "On fire", color: "text-emerald-400" },
  { value: 10, emoji: "🚀", label: "Lock in", color: "text-emerald-500" },
];

function bandFor(value: number): "low" | "mid" | "high" {
  if (value <= 3) return "low";
  if (value <= 6) return "mid";
  return "high";
}

export function ConfidenceSelector({
  value,
  onChange,
  disabled,
}: ConfidenceSelectorProps) {
  const active = LEVELS.find((l) => l.value === value) ?? LEVELS[4]!;
  const band = bandFor(value);
  const trackColor =
    band === "low"
      ? "bg-red-500/30"
      : band === "mid"
      ? "bg-amber-500/30"
      : "bg-emerald-500/30";
  const fillColor =
    band === "low"
      ? "bg-red-500"
      : band === "mid"
      ? "bg-amber-400"
      : "bg-emerald-500";

  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between">
        <div className="flex items-baseline gap-2">
          <span className="font-numeric text-3xl font-semibold tabular-nums text-foreground">
            {value}
          </span>
          <span className="text-xs uppercase tracking-wider text-muted-foreground">
            / 10
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-2xl" aria-hidden>
            {active.emoji}
          </span>
          <span className={cn("text-sm font-medium", active.color)}>
            {active.label}
          </span>
        </div>
      </div>
      <div className="relative">
        <div
          className={cn(
            "h-2 w-full overflow-hidden rounded-full",
            trackColor,
            disabled && "opacity-50"
          )}
        >
          <div
            className={cn("h-full transition-all", fillColor)}
            style={{ width: `${(value / 10) * 100}%` }}
            aria-hidden
          />
        </div>
        <input
          type="range"
          min={1}
          max={10}
          step={1}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          className="absolute inset-0 h-2 w-full cursor-pointer appearance-none bg-transparent [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-foreground [&::-webkit-slider-thumb]:bg-background [&::-webkit-slider-thumb]:shadow-md [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-foreground [&::-moz-range-thumb]:bg-background"
          aria-label="Confidence at entry"
        />
      </div>
      <div className="grid grid-cols-10 gap-1">
        {LEVELS.map((level) => (
          <button
            key={level.value}
            type="button"
            onClick={() => onChange(level.value)}
            disabled={disabled}
            className={cn(
              "h-7 rounded-md text-[10px] font-medium transition-colors",
              value === level.value
                ? "bg-white/10 text-foreground"
                : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground",
              disabled && "cursor-not-allowed opacity-50"
            )}
            aria-label={`Set confidence to ${level.value} (${level.label})`}
            aria-pressed={value === level.value}
          >
            {level.value}
          </button>
        ))}
      </div>
    </div>
  );
}
