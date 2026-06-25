"use client";

import { useState } from "react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { ACCENT_PRESETS, isValidHex } from "@/lib/settings/theme";

interface AccentPickerProps {
  value: string;
  onSelect: (hex: string) => void;
  disabled?: boolean;
}

export function AccentPicker({ value, onSelect, disabled }: AccentPickerProps) {
  const [custom, setCustom] = useState(value);
  const normalized = value.toLowerCase();

  const commitCustom = (raw: string) => {
    const trimmed = raw.trim();
    if (isValidHex(trimmed)) {
      onSelect(trimmed);
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {ACCENT_PRESETS.map((preset) => {
          const active = preset.hex.toLowerCase() === normalized;
          return (
            <button
              key={preset.hex}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(preset.hex)}
              aria-label={preset.name}
              aria-pressed={active}
              title={preset.name}
              className={cn(
                "relative flex h-10 items-center justify-center rounded-md border transition-all",
                active
                  ? "border-white/30 ring-2 ring-ring/40"
                  : "border-white/[0.06] hover:border-white/20",
                disabled && "cursor-not-allowed opacity-60",
              )}
              style={{ backgroundColor: preset.hex }}
            >
              {active ? (
                <Check
                  className="h-4 w-4 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]"
                  aria-hidden
                />
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor="accent-custom" className="text-xs text-muted-foreground">
          Custom
        </label>
        <div
          className="h-6 w-6 shrink-0 rounded border border-white/10"
          style={{ backgroundColor: isValidHex(custom) ? custom : "transparent" }}
          aria-hidden
        />
        <Input
          id="accent-custom"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onBlur={() => commitCustom(custom)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitCustom(custom);
            }
          }}
          placeholder="#3B82F6"
          className="h-8 w-32 font-mono text-xs"
          disabled={disabled}
          aria-label="Custom accent hex color"
        />
      </div>
    </div>
  );
}
