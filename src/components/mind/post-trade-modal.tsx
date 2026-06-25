"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ArrowRight, CheckCircle2, Loader2, Mic, X } from "lucide-react";
import type { z } from "zod";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { VoiceRecorder } from "@/components/mind/voice-recorder";
import { DqsBadge } from "@/components/mind/dqs-badge";
import {
  postTradeCheckInSchema,
  type PostTradeCheckIn,
} from "@/lib/validators/mind";
import { rotatingPrompt } from "@/lib/mind/prompts";
import type { VoiceToneMetrics } from "@/lib/mind/voice-tone";

type FormValues = z.infer<typeof postTradeCheckInSchema>;

interface PostTradeModalProps {
  open: boolean;
  tradeId: string;
  initialValues?: Partial<PostTradeCheckIn>;
  onComplete?: (values: FormValues) => void;
  onClose?: () => void;
  className?: string;
}

const QUADRANTS: Array<{
  key: keyof FormValues;
  label: string;
  description: string;
  range: [number, number];
  color: string;
}> = [
  {
    key: "satisfaction",
    label: "Satisfaction",
    description: "Process satisfaction, not just outcome",
    range: [0, 10],
    color: "text-success",
  },
  {
    key: "regret",
    label: "Regret",
    description: "Regret, if any",
    range: [0, 10],
    color: "text-destructive",
  },
  {
    key: "relief",
    label: "Relief",
    description: "Relief (often = exit anxiety)",
    range: [0, 10],
    color: "text-info",
  },
  {
    key: "frustration",
    label: "Frustration",
    description: "Frustration",
    range: [0, 10],
    color: "text-warning",
  },
];

export function PostTradeModal({
  open,
  tradeId,
  initialValues,
  onComplete,
  onClose,
  className,
}: PostTradeModalProps) {
  const router = useRouter();
  const [step, setStep] = React.useState<"emotion" | "lesson" | "voice">("emotion");
  const [voiceNoteId, setVoiceNoteId] = React.useState<string | null>(initialValues?.voiceNoteId ?? null);
  const [voiceMetrics, setVoiceMetrics] = React.useState<VoiceToneMetrics | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const prompt = React.useMemo(() => rotatingPrompt("post_trade"), []);

  const form = useForm<FormValues>({
    resolver: zodResolver(postTradeCheckInSchema),
    defaultValues: {
      type: "POST_TRADE",
      tradeId,
      satisfaction: initialValues?.satisfaction ?? 5,
      regret: initialValues?.regret ?? 0,
      relief: initialValues?.relief ?? 0,
      frustration: initialValues?.frustration ?? 0,
      lesson: initialValues?.lesson ?? "",
      voiceNoteId: initialValues?.voiceNoteId,
    },
  });

  React.useEffect(() => {
    if (!open) {
      setStep("emotion");
      return;
    }
    setStep("emotion");
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose?.();
      }
    }
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, onClose]);

  if (!open) return null;

  async function handleSubmit() {
    const result = form.handleSubmit(async (values) => {
      setSubmitting(true);
      try {
        const body: PostTradeCheckIn = {
          ...values,
          voiceNoteId: voiceNoteId ?? undefined,
        };
        const response = await fetch("/api/check-ins/post-trade", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!response.ok) {
          const err = (await response.json().catch(() => null)) as { error?: string } | null;
          toast.error(err?.error ?? "Could not save reflection");
          return;
        }
        toast.success("Reflection saved");
        router.refresh();
        onComplete?.(body);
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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-trade-title"
      className={cn(
        "fixed inset-0 z-[105] flex items-end justify-center bg-black/80 p-4 backdrop-blur-xl sm:items-center",
        "data-[state=open]:animate-fade-in",
        className
      )}
      onClick={(e) => e.stopPropagation()}
    >
      <Card
        className="relative w-full max-w-xl border-white/[0.08] bg-zinc-950/95"
        onClick={(e) => e.stopPropagation()}
      >
        <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Post-trade reflection
            </p>
            <CardTitle id="post-trade-title" className="text-lg">
              {step === "emotion" && "How did the trade feel?"}
              {step === "lesson" && "One sentence you want to remember"}
              {step === "voice" && "Optional voice note"}
            </CardTitle>
          </div>
          {voiceMetrics ? (
            <DqsBadge
              score={Math.round(voiceMetrics.toneScore * 100)}
              size="sm"
              showLabel={false}
            />
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
            aria-label="Close"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </CardHeader>
        <CardContent className="space-y-5">
          {step === "emotion" ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {QUADRANTS.map((q) => {
                const value = Number(form.watch(q.key) ?? 0);
                return (
                  <div
                    key={q.key}
                    className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
                  >
                    <div className="flex items-baseline justify-between">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {q.label}
                      </p>
                      <span className={cn("font-numeric text-lg font-semibold tabular-nums", q.color)}>
                        {value}
                      </span>
                    </div>
                    <Slider
                      min={q.range[0]}
                      max={q.range[1]}
                      step={1}
                      value={[value]}
                      onValueChange={(v) =>
                        form.setValue(q.key, v[0] ?? 0, { shouldDirty: true })
                      }
                      className="mt-2"
                    />
                    <p className="mt-2 text-[10px] text-muted-foreground">{q.description}</p>
                  </div>
                );
              })}
            </div>
          ) : null}
          {step === "lesson" ? (
            <div className="space-y-3">
              <Label htmlFor="lesson">Lesson</Label>
              <Textarea
                id="lesson"
                rows={4}
                placeholder="What did the chart and your body teach you?"
                value={form.watch("lesson") ?? ""}
                onChange={(e) => form.setValue("lesson", e.target.value, { shouldDirty: true })}
              />
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {prompt.text}
              </p>
            </div>
          ) : null}
          {step === "voice" ? (
            <div className="space-y-3">
              <VoiceRecorder
                onComplete={async (result) => {
                  if (!result.audioBlob) {
                    toast.warning("No audio captured");
                    return;
                  }
                  try {
                    const formData = new FormData();
                    formData.append("audio", result.audioBlob, "post-trade.webm");
                    formData.append("durationSec", result.durationSec.toString());
                    formData.append("transcript", result.transcript);
                    formData.append("toneScore", result.metrics.toneScore.toString());
                    formData.append("pitchVar", result.metrics.pitchVar.toString());
                    formData.append("rateWPM", result.metrics.rateWPM.toString());
                    formData.append("sentiment", result.metrics.sentiment);
                    const res = await fetch("/api/voice-notes", {
                      method: "POST",
                      body: formData,
                    });
                    if (!res.ok) {
                      const err = (await res.json().catch(() => null)) as { error?: string } | null;
                      toast.error(err?.error ?? "Could not save voice note");
                      return;
                    }
                    const payload = (await res.json()) as { voiceNote: { id: string } };
                    setVoiceNoteId(payload.voiceNote.id);
                    setVoiceMetrics(result.metrics);
                    form.setValue("voiceNoteId", payload.voiceNote.id, { shouldDirty: true });
                    toast.success("Voice note attached");
                  } catch (err) {
                    const message = err instanceof Error ? err.message : "Upload failed";
                    toast.error(message);
                  }
                }}
              />
              {voiceNoteId ? (
                <div className="rounded-md border border-success/30 bg-success/10 p-3 text-xs text-success">
                  <CheckCircle2 className="mr-1.5 inline-block h-4 w-4" /> Voice note attached
                </div>
              ) : null}
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={submitting}
            >
              Skip
            </Button>
            <div className="flex items-center gap-2">
              {step !== "emotion" ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setStep((s) => (s === "voice" ? "lesson" : "emotion"))
                  }
                >
                  Back
                </Button>
              ) : null}
              {step === "emotion" ? (
                <Button
                  type="button"
                  onClick={() => setStep("lesson")}
                >
                  Next <ArrowRight className="h-4 w-4" aria-hidden />
                </Button>
              ) : step === "lesson" ? (
                <Button type="button" onClick={() => setStep("voice")}>
                  <Mic className="h-4 w-4" aria-hidden /> Voice note
                </Button>
              ) : (
                <Button type="button" onClick={handleSubmit} disabled={submitting}>
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" aria-hidden />
                  )}
                  Save reflection
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
