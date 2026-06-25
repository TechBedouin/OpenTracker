"use client";

import * as React from "react";
import { Lock, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { BreathingExercise } from "@/components/mind/breathing-exercise";

export interface TiltAlertData {
  tier: 0 | 1 | 2 | 3;
  score: number;
  message: string;
  cooldownSec: number;
  tradeLockout: boolean;
  sizeMultiplier: number;
  cta: string;
}

interface TiltAlertProps {
  open: boolean;
  data: TiltAlertData | null;
  onAcknowledge: (data: TiltAlertData) => void;
  onResume?: (data: TiltAlertData) => void;
  className?: string;
}

const tierStyles: Record<TiltAlertData["tier"], { ring: string; label: string; iconBg: string }> = {
  0: {
    ring: "border-success/40",
    label: "All clear",
    iconBg: "bg-success/15 text-success",
  },
  1: {
    ring: "border-warning/40",
    label: "Soft warning",
    iconBg: "bg-warning/15 text-warning",
  },
  2: {
    ring: "border-destructive/50",
    label: "Firm intervention",
    iconBg: "bg-destructive/15 text-destructive",
  },
  3: {
    ring: "border-destructive/60",
    label: "Session lockout",
    iconBg: "bg-destructive/20 text-destructive",
  },
};

export function TiltAlert({ open, data, onAcknowledge, onResume, className }: TiltAlertProps) {
  const [secondsRemaining, setSecondsRemaining] = React.useState(0);
  const [bypassAllowed, setBypassAllowed] = React.useState(false);
  const [phase, setPhase] = React.useState<"breathing" | "review">("breathing");

  React.useEffect(() => {
    if (!open || !data) {
      setSecondsRemaining(0);
      setBypassAllowed(false);
      setPhase("breathing");
      return;
    }
    setSecondsRemaining(data.cooldownSec);
    setBypassAllowed(data.tier === 0 || data.tier === 1);
    setPhase(data.tier === 2 ? "breathing" : "review");
  }, [open, data]);

  React.useEffect(() => {
    if (!open || !data || data.tier < 2) return;
    if (secondsRemaining <= 0) {
      setBypassAllowed(true);
      setPhase("review");
      return;
    }
    const id = window.setInterval(() => {
      setSecondsRemaining((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, data, secondsRemaining]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (!bypassAllowed) return;
      if (e.key === "Enter" && data) {
        if (data.tier === 3) {
          onAcknowledge(data);
        } else {
          onAcknowledge(data);
          onResume?.(data);
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, bypassAllowed, data, onAcknowledge, onResume]);

  if (!open || !data) return null;
  const styles = tierStyles[data.tier];
  const showBypass = bypassAllowed;

  return (
    <div
      className={cn(
        "fixed inset-0 z-[120] flex items-center justify-center bg-black/85 p-4 backdrop-blur-2xl",
        "data-[state=open]:animate-fade-in",
        className
      )}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="tilt-alert-title"
      aria-describedby="tilt-alert-desc"
      data-state="open"
    >
      <div
        className={cn(
          "relative w-full max-w-md overflow-hidden rounded-2xl border bg-zinc-950/95 p-8 text-center shadow-2xl",
          styles.ring
        )}
      >
        <div className="mb-5 flex justify-center">
          <span
            className={cn(
              "inline-flex h-14 w-14 items-center justify-center rounded-2xl",
              styles.iconBg
            )}
          >
            {data.tier === 3 ? <Lock className="h-7 w-7" /> : <ShieldAlert className="h-7 w-7" />}
          </span>
        </div>
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Tilt detector · {styles.label}
        </p>
        <h2 id="tilt-alert-title" className="mt-1 text-2xl font-semibold tracking-tight">
          {data.tier === 3 ? "Session paused" : "Time to breathe"}
        </h2>
        <p id="tilt-alert-desc" className="mt-2 text-sm text-muted-foreground">
          {data.message}
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
          <div className="rounded-md border border-white/[0.06] bg-white/[0.02] p-2">
            <p>Score</p>
            <p className="mt-0.5 font-numeric text-base font-semibold text-foreground">
              {data.score}
            </p>
          </div>
          <div className="rounded-md border border-white/[0.06] bg-white/[0.02] p-2">
            <p>Size</p>
            <p className="mt-0.5 font-numeric text-base font-semibold text-foreground">
              {data.sizeMultiplier === 0 ? "—" : `${Math.round(data.sizeMultiplier * 100)}%`}
            </p>
          </div>
          <div className="rounded-md border border-white/[0.06] bg-white/[0.02] p-2">
            <p>Cooldown</p>
            <p className="mt-0.5 font-numeric text-base font-semibold text-foreground">
              {data.cooldownSec === 0 ? "0s" : `${secondsRemaining}s`}
            </p>
          </div>
        </div>

        {phase === "breathing" && data.tier === 2 ? (
          <div className="mt-6">
            <BreathingExercise
              durationSec={data.cooldownSec}
              autoStart
              onComplete={() => {
                setBypassAllowed(true);
                setPhase("review");
              }}
              label="60-second reset"
              pattern="calm"
            />
          </div>
        ) : null}

        {phase === "review" ? (
          <div className="mt-6 flex flex-col gap-2">
            <button
              type="button"
              disabled={!showBypass}
              onClick={() => {
                onAcknowledge(data);
                if (data.tier !== 3) onResume?.(data);
              }}
              className={cn(
                "inline-flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all duration-base ease-out-quart",
                showBypass
                  ? "bg-primary text-primary-foreground shadow-md shadow-primary/30 hover:bg-primary/90"
                  : "cursor-not-allowed bg-white/[0.04] text-muted-foreground"
              )}
            >
              {data.tier === 3 ? "Begin journal unlock" : data.cta}
            </button>
            {data.tier === 3 ? (
              <p className="text-[10px] text-muted-foreground">
                Write a journal entry to unlock trading for the remainder of this session.
              </p>
            ) : null}
          </div>
        ) : null}

        {!showBypass ? (
          <p className="mt-4 text-[10px] uppercase tracking-wider text-muted-foreground">
            This alert cannot be dismissed yet — finish the reset first.
          </p>
        ) : null}
      </div>
    </div>
  );
}
