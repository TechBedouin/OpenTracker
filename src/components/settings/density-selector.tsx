"use client";

import { cn } from "@/lib/utils";
import { Density } from "@prisma/client";

interface DensitySelectorProps {
  value: Density;
  onSelect: (density: Density) => void;
  disabled?: boolean;
}

const OPTIONS: Array<{ value: Density; label: string; hint: string }> = [
  { value: Density.COMPACT, label: "Compact", hint: "Tighter spacing, smaller radii" },
  { value: Density.DEFAULT, label: "Default", hint: "Balanced for most screens" },
  { value: Density.COMFORTABLE, label: "Comfortable", hint: "More breathing room" },
];

export function DensitySelector({ value, onSelect, disabled }: DensitySelectorProps) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {OPTIONS.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(option.value)}
            aria-pressed={active}
            className={cn(
              "flex flex-col items-start gap-0.5 rounded-md border p-3 text-left transition-all",
              active
                ? "border-primary/50 bg-primary/10 text-foreground"
                : "border-white/[0.06] hover:border-white/15 hover:bg-muted/30",
              disabled && "cursor-not-allowed opacity-60",
            )}
          >
            <span className="text-sm font-medium">{option.label}</span>
            <span className="text-xs text-muted-foreground">{option.hint}</span>
          </button>
        );
      })}
    </div>
  );
}
