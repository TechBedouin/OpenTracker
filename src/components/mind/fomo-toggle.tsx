"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type FomoSize = "sm" | "default" | "lg";

interface FomoToggleProps {
  pressed: boolean;
  onPressedChange: (value: boolean) => void;
  label?: string;
  description?: string;
  size?: FomoSize;
  disabled?: boolean;
  className?: string;
}

const sizeClasses: Record<FomoSize, string> = {
  sm: "h-9 px-3 text-xs",
  default: "h-11 px-4 text-sm",
  lg: "h-14 px-6 text-base",
};

export function FomoToggle({
  pressed,
  onPressedChange,
  label = "I feel FOMO",
  description,
  size = "default",
  disabled,
  className,
}: FomoToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={pressed}
      aria-label={label}
      disabled={disabled}
      onClick={() => onPressedChange(!pressed)}
      className={cn(
        "group relative inline-flex w-full items-center justify-between overflow-hidden rounded-xl border transition-all duration-base ease-out-quart focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        sizeClasses[size],
        pressed
          ? "border-destructive/50 bg-destructive/15 text-destructive shadow-glow-crimson"
          : "border-white/[0.08] bg-white/[0.02] text-foreground hover:border-white/15 hover:bg-white/[0.04]",
        disabled && "cursor-not-allowed opacity-50",
        className
      )}
    >
      {pressed ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-0 animate-pulse-ring rounded-xl bg-destructive/20"
        />
      ) : null}
      <span className="relative z-10 flex flex-col items-start">
        <span className="font-semibold">{label}</span>
        {description ? (
          <span className="text-[10px] font-normal uppercase tracking-wider opacity-80">
            {description}
          </span>
        ) : null}
      </span>
      <span
        className={cn(
          "relative z-10 inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors",
          pressed
            ? "border-destructive/60 bg-destructive/60"
            : "border-white/15 bg-white/[0.04]"
        )}
      >
        <span
          className={cn(
            "inline-block h-5 w-5 transform rounded-full bg-background shadow-md transition-transform",
            pressed ? "translate-x-5" : "translate-x-0.5"
          )}
        />
      </span>
    </button>
  );
}
