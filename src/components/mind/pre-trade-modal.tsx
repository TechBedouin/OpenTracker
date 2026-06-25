"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FomoToggle } from "@/components/mind/fomo-toggle";
import { BreathingExercise } from "@/components/mind/breathing-exercise";
import { rotatingPrompt } from "@/lib/mind/prompts";
import {
  preTradeCheckInSchema,
  type PreTradeCheckIn,
} from "@/lib/validators/mind";

type FormValues = PreTradeCheckIn;

export interface PreTradeModalProps {
  open: boolean;
  tradeId?: string;
  onConfirm: (checkIn: FormValues, dqs: number | null) => void;
  onCancel?: () => void;
  disableCancel?: boolean;
  className?: string;
}

const BREATHING_SECONDS = 3;

export function PreTradeModal({
  open,
  tradeId,
  onConfirm,
  onCancel,
  disableCancel = false,
  className,
}: PreTradeModalProps) {
  const router = useRouter();
  const [breathing, setBreathing] = React.useState(BREATHING_SECONDS);
  const [mood, setMood] = React.useState<number | null>(null);
  const [gutFeel, setGutFeel] = React.useState<number | null>(null);
  const [confidence, setConfidence] = React.useState<number | null>(null);
  const [fomo, setFomo] = React.useState(false);
  const [hesitation, setHesitation] = React.useState(false);
  const [intention, setIntention] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [hesitationStart, setHesitationStart] = React.useState<number | null>(null);
  const [hesitationMs, setHesitationMs] = React.useState(0);
  const prompt = React.useMemo(() => rotatingPrompt("pre_trade"), []);

  React.useEffect(() => {
    if (!open) return;
    setMood(null);
    setGutFeel(null);
    setConfidence(null);
    setFomo(false);
    setHesitation(false);
    setIntention("");
    setBreathing(BREATHING_SECONDS);
    setHesitationMs(0);
    setHesitationStart(null);
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    if (breathing <= 0) return;
    const id = window.setTimeout(() => {
      setBreathing((b) => Math.max(0, b - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [open, breathing]);

  React.useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !disableCancel) {
        e.preventDefault();
        e.stopPropagation();
        onCancel?.();
      }
    }
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [open, disableCancel, onCancel]);

  React.useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  React.useEffect(() => {
    if (!open || hesitationStart === null) return;
    const id = window.setInterval(() => {
      setHesitationMs(performance.now() - hesitationStart);
    }, 100);
    return () => window.clearInterval(id);
  }, [open, hesitationStart]);

  if (!open) return null;

  const canConfirm =
    breathing <= 0 && mood !== null && gutFeel !== null && !submitting;

  function captureHesitationStart() {
    if (hesitationStart === null) setHesitationStart(performance.now());
  }

  function captureHesitationEnd() {
    if (hesitationStart !== null) {
      setHesitationMs(Math.max(hesitationMs, performance.now() - hesitationStart));
      setHesitationStart(null);
    }
  }

  async function onSubmit() {
    if (mood === null || gutFeel === null) {
      toast.error("Set your mood and gut feel before confirming.");
      return;
    }
    const values: FormValues = {
      type: "PRE_TRADE",
      tradeId,
      mood,
      gutFeel,
      confidence: confidence ?? undefined,
      fomo,
      hesitation,
      hesitationMs: Math.round(hesitationMs),
      intention: intention.trim() || undefined,
    };
    const parsed = preTradeCheckInSchema.safeParse(values);
    if (!parsed.success) {
      toast.error("Some required fields are missing.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/check-ins/pre-trade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      if (!response.ok) {
        const err = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(err?.error ?? "Could not save pre-trade check-in");
        return;
      }
      const payload = (await response.json().catch(() => ({}))) as { dqs?: number | null };
      onConfirm(parsed.data, payload.dqs ?? null);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Save failed";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pre-trade-title"
      aria-describedby="pre-trade-desc"
      data-state="open"
      className={cn(
        "fixed inset-0 z-[110] flex items-end justify-center bg-black/85 p-4 backdrop-blur-2xl sm:items-center",
        "data-[state=open]:animate-fade-in",
        className
      )}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className={cn(
          "relative w-full max-w-md overflow-hidden rounded-t-3xl border border-white/[0.08] bg-zinc-950/95 p-6 shadow-2xl shadow-black/50 backdrop-blur-2xl sm:rounded-2xl",
          "data-[state=open]:animate-scale-in"
        )}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-0 flex items-center justify-center"
        >
          {breathing > 0 ? (
            <div className="relative h-40 w-40">
              <span
                className="absolute inset-0 rounded-full border-2 border-primary/30 animate-pulse-ring"
                style={{ animationDuration: "3s" }}
              />
              <span
                className="absolute inset-4 rounded-full border-2 border-primary/40 animate-pulse-ring"
                style={{ animationDuration: "3s", animationDelay: "0.4s" }}
              />
            </div>
          ) : null}
        </div>

        <div className="relative z-10 space-y-5">
          <header className="space-y-1 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Pre-trade · required
            </p>
            <h2 id="pre-trade-title" className="text-xl font-semibold tracking-tight">
              Capture the state you&apos;re trading from
            </h2>
            <p id="pre-trade-desc" className="text-xs text-muted-foreground">
              {breathing > 0
                ? `Three breaths. Center before you act. (${breathing}s)`
                : "This check-in locks in. The trade ticket unlocks when you confirm."}
            </p>
          </header>

          {breathing > 0 ? (
            <BreathingExercise
              durationSec={BREATHING_SECONDS}
              pattern="calm"
              autoStart
              className="py-4"
              label="Centering"
            />
          ) : null}

          <div className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <Label htmlFor="pre-mood">Mood</Label>
                <span className="font-numeric text-lg font-semibold tabular-nums">
                  {mood ?? "—"} / 10
                </span>
              </div>
              <Slider
                id="pre-mood"
                min={1}
                max={10}
                step={1}
                value={[mood ?? 5]}
                onValueChange={(v) => setMood(v[0] ?? null)}
                disabled={breathing > 0}
              />
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Required
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <Label htmlFor="pre-gut">Gut feel</Label>
                <span className="font-numeric text-lg font-semibold tabular-nums">
                  {gutFeel ?? "—"} / 10
                </span>
              </div>
              <Slider
                id="pre-gut"
                min={0}
                max={10}
                step={1}
                value={[gutFeel ?? 5]}
                onValueChange={(v) => setGutFeel(v[0] ?? null)}
                disabled={breathing > 0}
              />
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                How does the trade feel in your body?
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <Label htmlFor="pre-conf">Confidence (optional)</Label>
                <span className="font-numeric text-lg font-semibold tabular-nums">
                  {confidence ?? "—"} / 10
                </span>
              </div>
              <Slider
                id="pre-conf"
                min={1}
                max={10}
                step={1}
                value={[confidence ?? 5]}
                onValueChange={(v) => setConfidence(v[0] ?? null)}
                disabled={breathing > 0}
              />
            </div>

            <div className="grid grid-cols-1 gap-2">
              <FomoToggle
                pressed={fomo}
                onPressedChange={setFomo}
                label="I feel FOMO"
                description="Flags trade for review"
                disabled={breathing > 0}
              />
              <button
                type="button"
                role="switch"
                aria-checked={hesitation}
                onClick={() => setHesitation((h) => !h)}
                onMouseEnter={captureHesitationStart}
                onMouseLeave={captureHesitationEnd}
                onFocus={captureHesitationStart}
                onBlur={captureHesitationEnd}
                disabled={breathing > 0}
                className={cn(
                  "group flex h-11 items-center justify-between gap-3 rounded-xl border px-4 text-left text-sm transition-all duration-base ease-out-quart",
                  hesitation
                    ? "border-warning/50 bg-warning/15 text-warning"
                    : "border-white/[0.08] bg-white/[0.02] text-foreground hover:border-white/15",
                  breathing > 0 && "cursor-not-allowed opacity-50"
                )}
              >
                <span>
                  <span className="font-semibold">I&apos;m hesitating</span>
                  <span className="ml-2 text-[10px] uppercase tracking-wider text-muted-foreground">
                    Capture dwell time
                  </span>
                </span>
                <span
                  className={cn(
                    "inline-flex h-6 w-11 items-center rounded-full border transition-colors",
                    hesitation
                      ? "border-warning/60 bg-warning/60"
                      : "border-white/15 bg-white/[0.04]"
                  )}
                >
                  <span
                    className={cn(
                      "inline-block h-5 w-5 transform rounded-full bg-background shadow-md transition-transform",
                      hesitation ? "translate-x-5" : "translate-x-0.5"
                    )}
                  />
                </span>
              </button>
            </div>

            <div className="space-y-2">
              <Label htmlFor="pre-intention">Note to self (optional)</Label>
              <Textarea
                id="pre-intention"
                rows={2}
                placeholder="One line about what you're trying to do."
                value={intention}
                onChange={(e) => setIntention(e.target.value)}
                disabled={breathing > 0}
              />
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {prompt.text}
              </p>
            </div>
          </div>

          <footer className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              {breathing > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-primary">
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> Centering
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3 w-3 text-primary" aria-hidden /> All fields
                  required
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!disableCancel ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={onCancel}
                  disabled={breathing > 0}
                >
                  Cancel
                </Button>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                  <Lock className="h-3 w-3" aria-hidden /> Non-dismissible
                </span>
              )}
              <Button
                type="button"
                onClick={onSubmit}
                disabled={!canConfirm}
                aria-disabled={!canConfirm}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : null}
                Confirm state
              </Button>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
