"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface BreathingExerciseProps {
  durationSec?: number;
  onComplete?: () => void;
  className?: string;
  label?: string;
  pattern?: "box" | "calm" | "deep";
  autoStart?: boolean;
}

interface BreathPhase {
  label: string;
  duration: number;
  scale: number;
  instruction: string;
}

const PATTERNS: Record<"box" | "calm" | "deep", BreathPhase[]> = {
  box: [
    { label: "Breathe in", duration: 4, scale: 1.3, instruction: "Inhale" },
    { label: "Hold", duration: 4, scale: 1.3, instruction: "Hold" },
    { label: "Breathe out", duration: 4, scale: 0.85, instruction: "Exhale" },
    { label: "Hold", duration: 4, scale: 0.85, instruction: "Hold" },
  ],
  calm: [
    { label: "Breathe in", duration: 4, scale: 1.25, instruction: "Inhale through nose" },
    { label: "Breathe out", duration: 6, scale: 0.85, instruction: "Exhale through mouth" },
  ],
  deep: [
    { label: "Breathe in", duration: 5, scale: 1.4, instruction: "Deep inhale" },
    { label: "Hold", duration: 2, scale: 1.4, instruction: "Hold" },
    { label: "Breathe out", duration: 7, scale: 0.8, instruction: "Long exhale" },
  ],
};

export function BreathingExercise({
  durationSec = 60,
  onComplete,
  className,
  label = "Breathe with the ring",
  pattern = "calm",
  autoStart = true,
}: BreathingExerciseProps) {
  const phases = PATTERNS[pattern];
  const totalPhase = phases.reduce((sum, p) => sum + p.duration, 0);
  const cycles = Math.max(1, Math.floor(durationSec / totalPhase));
  const [running, setRunning] = React.useState(autoStart);
  const [phaseIndex, setPhaseIndex] = React.useState(0);
  const [remaining, setRemaining] = React.useState(durationSec);

  React.useEffect(() => {
    if (!running) return;
    if (remaining <= 0) {
      setRunning(false);
      onComplete?.();
      return;
    }
    const id = window.setTimeout(() => {
      setRemaining((r) => r - 1);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [running, remaining, onComplete]);

  React.useEffect(() => {
    if (!running) return;
    const phase = phases[phaseIndex];
    if (!phase) return;
    const id = window.setTimeout(() => {
      setPhaseIndex((idx) => (idx + 1) % phases.length);
    }, phase.duration * 1000);
    return () => window.clearTimeout(id);
  }, [phaseIndex, running, phases]);

  const currentPhase = phases[phaseIndex] ?? phases[0]!;
  const progress = 1 - remaining / durationSec;

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-6 text-center",
        className
      )}
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <div className="relative flex h-48 w-48 items-center justify-center sm:h-56 sm:w-56">
        <div
          aria-hidden
          className="absolute inset-0 rounded-full border border-white/[0.06] bg-white/[0.02]"
        />
        <div
          aria-hidden
          className="absolute inset-0 rounded-full border-2 border-primary/30 transition-transform duration-[4000ms] ease-in-out"
          style={{
            transform: `scale(${currentPhase.scale})`,
            transitionDuration: `${currentPhase.duration * 1000}ms`,
          }}
        />
        <div
          aria-hidden
          className="absolute inset-6 rounded-full bg-primary/5 transition-transform duration-[4000ms] ease-in-out"
          style={{
            transform: `scale(${currentPhase.scale})`,
            transitionDuration: `${currentPhase.duration * 1000}ms`,
          }}
        />
        <div className="relative z-10 flex flex-col items-center gap-1">
          <span className="font-numeric text-3xl font-semibold tabular-nums text-foreground">
            {remaining}s
          </span>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            {currentPhase.instruction}
          </span>
        </div>
        <span className="sr-only" aria-live="polite">
          {currentPhase.instruction} {remaining} seconds remaining
        </span>
      </div>
      <div className="flex w-full max-w-xs flex-col gap-2">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.04]">
          <div
            className="h-full bg-primary transition-all duration-base ease-out-quart"
            style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
          />
        </div>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
          {cycles} cycles · {pattern} pattern
        </p>
      </div>
    </div>
  );
}
