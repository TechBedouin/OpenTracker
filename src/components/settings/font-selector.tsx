"use client";

import { cn } from "@/lib/utils";
import { Font } from "@prisma/client";
import { FONT_STACKS } from "@/lib/settings/theme";

interface FontSelectorProps {
  value: Font;
  onSelect: (font: Font) => void;
  disabled?: boolean;
}

const OPTIONS: Array<{ value: Font; label: string; sample: string }> = [
  { value: Font.INTER, label: "Inter", sample: "Aa 1234.56" },
  { value: Font.IBM_PLEX_SANS, label: "IBM Plex Sans", sample: "Aa 1234.56" },
  { value: Font.JETBRAINS_MONO, label: "JetBrains Mono", sample: "Aa 1234.56" },
];

export function FontSelector({ value, onSelect, disabled }: FontSelectorProps) {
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
              "flex flex-col items-start gap-1 rounded-md border p-3 text-left transition-all",
              active
                ? "border-primary/50 bg-primary/10"
                : "border-white/[0.06] hover:border-white/15 hover:bg-muted/30",
              disabled && "cursor-not-allowed opacity-60",
            )}
          >
            <span className="text-sm font-medium text-foreground">{option.label}</span>
            <span
              className="text-base text-muted-foreground"
              style={{ fontFamily: FONT_STACKS[option.value] }}
            >
              {option.sample}
            </span>
          </button>
        );
      })}
    </div>
  );
}
