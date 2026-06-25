"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ArrowRight, Check, Loader2, Moon, Sun, Sparkles, Coffee } from "lucide-react";
import type { z } from "zod";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  morningCheckInSchema,
  type MorningCheckIn,
} from "@/lib/validators/mind";
import { rotatingPrompt } from "@/lib/mind/prompts";

type FormValues = z.infer<typeof morningCheckInSchema>;

interface MorningRitualProps {
  initialValues?: Partial<MorningCheckIn>;
  initialSleep?: { hours?: number; quality?: number };
  checkInId?: string;
  className?: string;
}

const STEPS = [
  { key: "sleep", title: "Sleep", icon: Moon },
  { key: "mood", title: "Mood", icon: Sparkles },
  { key: "energy", title: "Energy", icon: Coffee },
  { key: "confidence", title: "Confidence", icon: Sun },
  { key: "intention", title: "Intention", icon: ArrowRight },
] as const;

export function MorningRitual({
  initialValues,
  initialSleep,
  checkInId,
  className,
}: MorningRitualProps) {
  const router = useRouter();
  const [step, setStep] = React.useState(0);
  const [submitting, setSubmitting] = React.useState(false);
  const prompt = React.useMemo(() => rotatingPrompt("morning"), []);

  const form = useForm<FormValues>({
    resolver: zodResolver(morningCheckInSchema),
    defaultValues: {
      type: "MORNING",
      sleepHours: initialValues?.sleepHours ?? initialSleep?.hours,
      sleepQuality: initialValues?.sleepQuality ?? initialSleep?.quality,
      mood: initialValues?.mood,
      energy: initialValues?.energy,
      confidence: initialValues?.confidence,
      intention: initialValues?.intention ?? "",
    },
  });

  const sleepValue = form.watch("sleepHours") ?? initialSleep?.hours ?? 7;
  const sleepQualityValue = form.watch("sleepQuality") ?? initialSleep?.quality ?? 3;
  const moodValue = form.watch("mood") ?? 6;
  const energyValue = form.watch("energy") ?? 6;
  const confidenceValue = form.watch("confidence") ?? 6;

  const stepKeys = STEPS.map((s) => s.key);
  const isLast = step === STEPS.length - 1;
  const isFirst = step === 0;

  function next() {
    if (isLast) {
      void onSubmit();
      return;
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  }

  function prev() {
    setStep((s) => Math.max(0, s - 1));
  }

  async function onSubmit() {
    const result = form.handleSubmit(async (values) => {
      setSubmitting(true);
      try {
        const url = checkInId ? `/api/check-ins/${checkInId}` : "/api/check-ins";
        const method = checkInId ? "PATCH" : "POST";
        const response = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });
        if (!response.ok) {
          const err = (await response.json().catch(() => null)) as { error?: string } | null;
          toast.error(err?.error ?? "Could not save morning ritual");
          return;
        }
        toast.success("Morning ritual saved");
        router.refresh();
      } catch (err) {
        const message = err instanceof Error ? err.message : "Save failed";
        toast.error(message);
      } finally {
        setSubmitting(false);
      }
    });
    void result();
  }

  return (
    <Card className={cn("overflow-hidden", className)}>
      <div
        aria-hidden
        className="h-2 w-full"
        style={{
          background:
            "linear-gradient(90deg, hsl(217 91% 60%) 0%, hsl(199 89% 48%) 50%, hsl(38 92% 50%) 100%)",
        }}
      />
      <CardContent className="space-y-6 p-6 sm:p-8">
        <header className="space-y-2 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Morning ritual · 90 seconds
          </p>
          <h2 className="text-2xl font-semibold tracking-tight">Anchor the day</h2>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            Five quick steps. Set the temperature for the session.
          </p>
        </header>
        <ol className="flex items-center justify-center gap-2">
          {STEPS.map((s, idx) => {
            const Icon = s.icon;
            const isActive = idx === step;
            const isComplete = idx < step;
            return (
              <li key={s.key} className="flex items-center gap-2">
                <span
                  className={cn(
                    "inline-flex h-7 w-7 items-center justify-center rounded-full border text-[10px] font-semibold uppercase tracking-wider transition-all duration-base ease-out-quart",
                    isComplete && "border-success/40 bg-success/15 text-success",
                    isActive && "border-primary/50 bg-primary/15 text-primary",
                    !isActive && !isComplete && "border-white/[0.06] text-muted-foreground"
                  )}
                >
                  {isComplete ? <Check className="h-3 w-3" aria-hidden /> : <Icon className="h-3 w-3" aria-hidden />}
                </span>
                <span
                  className={cn(
                    "text-[10px] font-semibold uppercase tracking-wider",
                    isActive ? "text-foreground" : "text-muted-foreground"
                  )}
                >
                  {s.title}
                </span>
                {idx < STEPS.length - 1 ? (
                  <span
                    aria-hidden
                    className="mx-1 h-px w-4 bg-white/[0.08]"
                  />
                ) : null}
              </li>
            );
          })}
        </ol>

        <div className="min-h-[180px] rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6">
          {stepKeys[step] === "sleep" ? (
            <SleepStep
              sleepHours={sleepValue}
              sleepQuality={sleepQualityValue}
              onSleepHoursChange={(v) => form.setValue("sleepHours", v, { shouldDirty: true })}
              onSleepQualityChange={(v) => form.setValue("sleepQuality", v, { shouldDirty: true })}
            />
          ) : null}
          {stepKeys[step] === "mood" ? (
            <ScaleStep
              label="How is your mood right now?"
              value={moodValue}
              onChange={(v) => form.setValue("mood", v, { shouldDirty: true })}
              low="Heavy"
              high="Bright"
            />
          ) : null}
          {stepKeys[step] === "energy" ? (
            <ScaleStep
              label="Energy level?"
              value={energyValue}
              onChange={(v) => form.setValue("energy", v, { shouldDirty: true })}
              low="Drained"
              high="Electric"
            />
          ) : null}
          {stepKeys[step] === "confidence" ? (
            <ScaleStep
              label="Confidence in your edge today?"
              value={confidenceValue}
              onChange={(v) => form.setValue("confidence", v, { shouldDirty: true })}
              low="Doubting"
              high="Locked in"
            />
          ) : null}
          {stepKeys[step] === "intention" ? (
            <div className="space-y-3">
              <Label htmlFor="intention">Set one intention</Label>
              <Textarea
                id="intention"
                rows={3}
                placeholder="One sentence to return to when the day gets noisy."
                value={form.watch("intention") ?? ""}
                onChange={(e) => form.setValue("intention", e.target.value, { shouldDirty: true })}
              />
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Today's prompt
              </p>
              <p className="text-sm text-foreground/80">{prompt.text}</p>
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-between">
          <Button type="button" variant="ghost" onClick={prev} disabled={isFirst}>
            Back
          </Button>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Step {step + 1} of {STEPS.length}
          </p>
          <Button type="button" onClick={next} disabled={submitting}>
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : isLast ? (
              <Check className="h-4 w-4" aria-hidden />
            ) : (
              <ArrowRight className="h-4 w-4" aria-hidden />
            )}
            {isLast ? "Complete" : "Next"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function SleepStep({
  sleepHours,
  sleepQuality,
  onSleepHoursChange,
  onSleepQualityChange,
}: {
  sleepHours: number;
  sleepQuality: number;
  onSleepHoursChange: (v: number) => void;
  onSleepQualityChange: (v: number) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <Label>Hours slept</Label>
          <span className="font-numeric text-2xl font-semibold tabular-nums">
            {sleepHours.toFixed(1)}h
          </span>
        </div>
        <Slider
          min={0}
          max={12}
          step={0.5}
          value={[sleepHours]}
          onValueChange={(v) => onSleepHoursChange(v[0] ?? 0)}
        />
        <div className="flex justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
          <span>0h</span>
          <span>12h</span>
        </div>
      </div>
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <Label>Sleep quality</Label>
          <span className="font-numeric text-2xl font-semibold tabular-nums">
            {sleepQuality}/5
          </span>
        </div>
        <Slider
          min={1}
          max={5}
          step={1}
          value={[sleepQuality]}
          onValueChange={(v) => onSleepQualityChange(v[0] ?? 1)}
        />
        <div className="flex justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
          <span>Restless</span>
          <span>Restorative</span>
        </div>
      </div>
    </div>
  );
}

function ScaleStep({
  label,
  value,
  onChange,
  low,
  high,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  low: string;
  high: string;
}) {
  return (
    <div className="space-y-4">
      <p className="text-sm font-medium">{label}</p>
      <div className="flex items-baseline justify-between">
        <span className="text-xs uppercase tracking-wider text-muted-foreground">{low}</span>
        <span className="font-numeric text-3xl font-semibold tabular-nums">{value}</span>
        <span className="text-xs uppercase tracking-wider text-muted-foreground">{high}</span>
      </div>
      <Slider min={1} max={10} step={1} value={[value]} onValueChange={(v) => onChange(v[0] ?? 1)} />
    </div>
  );
}
