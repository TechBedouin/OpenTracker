"use client";

import * as React from "react";
import { Flame, Heart, MessageCircle, Shield } from "lucide-react";

import { cn } from "@/lib/utils";
import { COACH_TONE_LABELS, COACH_TONE_DESCRIPTIONS } from "@/lib/coach/system-prompts";
import type { Tone } from "@/lib/validators/coach";

interface ToneSwitcherProps {
  value: Tone;
  onChange: (tone: Tone) => void;
  className?: string;
  size?: "sm" | "default";
}

const TONE_ICON: Record<Tone, React.ComponentType<{ className?: string }>> = {
  MENTOR: MessageCircle,
  DRILL_SERGEANT: Shield,
  THERAPIST: Heart,
  PEER: Flame,
};

const TONE_ORDER: Tone[] = ["MENTOR", "DRILL_SERGEANT", "THERAPIST", "PEER"];

export function ToneSwitcher({ value, onChange, className, size = "default" }: ToneSwitcherProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Coach tone"
      className={cn(
        "inline-flex items-center gap-1 rounded-xl border border-white/[0.06] bg-zinc-950/60 p-1",
        className,
      )}
    >
      {TONE_ORDER.map((tone) => {
        const Icon = TONE_ICON[tone];
        const active = value === tone;
        return (
          <button
            key={tone}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(tone)}
            title={COACH_TONE_DESCRIPTIONS[tone]}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg font-medium uppercase tracking-wider transition-all duration-base",
              size === "sm" ? "h-7 px-2 text-[10px]" : "h-9 px-3 text-xs",
              active
                ? "bg-primary/15 text-primary shadow-inner-glow"
                : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground",
            )}
          >
            <Icon className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} aria-hidden />
            {COACH_TONE_LABELS[tone]}
          </button>
        );
      })}
    </div>
  );
}
