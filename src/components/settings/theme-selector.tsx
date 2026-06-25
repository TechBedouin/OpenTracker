"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AccentPicker } from "@/components/settings/accent-picker";
import { DensitySelector } from "@/components/settings/density-selector";
import { FontSelector } from "@/components/settings/font-selector";
import { dispatchThemeChange } from "@/components/settings/theme-applier";
import { type ThemeTokens } from "@/lib/settings/theme";
import { ThemeMode, Motion } from "@prisma/client";
import type { Density, Font } from "@prisma/client";

interface ThemeSelectorProps {
  initial: ThemeTokens;
}

type Patch = Partial<ThemeTokens>;

export function ThemeSelector({ initial }: ThemeSelectorProps) {
  const [tokens, setTokens] = useState<ThemeTokens>(initial);
  const [isPending, startTransition] = useTransition();

  const patch = (partial: Patch) => {
    startTransition(async () => {
      const body: Record<string, string> = {};
      if (partial.mode) body.mode = partial.mode;
      if (partial.accent) body.accent = partial.accent;
      if (partial.density) body.density = partial.density;
      if (partial.font) body.font = partial.font;
      if (partial.motion) body.motion = partial.motion;
      const optimistic: ThemeTokens = { ...tokens, ...partial };
      setTokens(optimistic);
      dispatchThemeChange(optimistic);
      const response = await fetch("/api/settings/theme", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? "Could not save theme.");
        setTokens(initial);
        dispatchThemeChange(initial);
        return;
      }
      const next = (await response.json()) as ThemeTokens;
      setTokens(next);
      dispatchThemeChange(next);
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Theme mode</CardTitle>
          <CardDescription>
            Choose how OpenTracker looks. System follows your operating system setting.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Segmented
            value={tokens.mode}
            disabled={isPending}
            onSelect={(v) => patch({ mode: v as ThemeMode })}
            options={[
              { value: ThemeMode.DARK, label: "Dark" },
              { value: ThemeMode.LIGHT, label: "Light" },
              { value: ThemeMode.SYSTEM, label: "System" },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Accent color</CardTitle>
          <CardDescription>
            Used for primary actions, links, focus rings, and chart highlights.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AccentPicker
            value={tokens.accent}
            disabled={isPending}
            onSelect={(hex) => patch({ accent: hex })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Density</CardTitle>
          <CardDescription>
            Adjusts spacing and corner radii across the app.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DensitySelector
            value={tokens.density as Density}
            disabled={isPending}
            onSelect={(d) => patch({ density: d })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Font</CardTitle>
          <CardDescription>
            Inter is the default. IBM Plex Sans and JetBrains Mono load from Google Fonts on demand.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FontSelector
            value={tokens.font as Font}
            disabled={isPending}
            onSelect={(f) => patch({ font: f })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Motion</CardTitle>
          <CardDescription>
            Reduce or disable animations and transitions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Segmented
            value={tokens.motion}
            disabled={isPending}
            onSelect={(v) => patch({ motion: v as Motion })}
            options={[
              { value: Motion.FULL, label: "Full" },
              { value: Motion.REDUCED, label: "Reduced" },
              { value: Motion.OFF, label: "Off" },
            ]}
          />
        </CardContent>
      </Card>

      {isPending ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          Saving…
        </p>
      ) : null}
    </div>
  );
}

interface SegmentedProps {
  value: string;
  options: Array<{ value: string; label: string }>;
  onSelect: (value: string) => void;
  disabled?: boolean;
}

function Segmented({ value, options, onSelect, disabled }: SegmentedProps) {
  return (
    <div className="inline-flex rounded-md border border-white/[0.06] bg-muted/30 p-1" role="radiogroup">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onSelect(option.value)}
            className={cn(
              "rounded-sm px-4 py-1.5 text-sm font-medium transition-all",
              active
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
              disabled && "cursor-not-allowed opacity-60",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
