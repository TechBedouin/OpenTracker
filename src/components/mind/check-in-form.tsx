"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import type { z } from "zod";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { updateCheckInSchema } from "@/lib/validators/mind";

type FormValues = z.infer<typeof updateCheckInSchema>;

interface CheckInFormProps {
  checkInId: string;
  defaults: Partial<FormValues>;
  onSaved?: (values: FormValues) => void;
  className?: string;
}

const SCORE_FIELDS: Array<{
  key: keyof FormValues;
  label: string;
  hint?: string;
  range: [number, number];
}> = [
  { key: "mood", label: "Mood", range: [1, 10] },
  { key: "energy", label: "Energy", range: [1, 10] },
  { key: "confidence", label: "Confidence", range: [1, 10] },
  { key: "satisfaction", label: "Satisfaction", range: [0, 10] },
  { key: "regret", label: "Regret", range: [0, 10] },
  { key: "relief", label: "Relief", range: [0, 10] },
  { key: "frustration", label: "Frustration", range: [0, 10] },
];

export function CheckInForm({ checkInId, defaults, onSaved, className }: CheckInFormProps) {
  const form = useForm<FormValues>({
    resolver: zodResolver(updateCheckInSchema),
    defaultValues: defaults,
  });
  const [submitting, setSubmitting] = React.useState(false);

  async function onSubmit(values: FormValues) {
    setSubmitting(true);
    try {
      const response = await fetch(`/api/check-ins/${checkInId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(stripUndefined(values)),
      });
      if (!response.ok) {
        const err = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(err?.error ?? "Could not save check-in");
        return;
      }
      toast.success("Check-in saved");
      onSaved?.(values);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Save failed";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className={cn("space-y-4", className)}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {SCORE_FIELDS.filter((f) => defaults[f.key] !== undefined || hasValue(defaults, f.key)).map(
          (field) => (
            <div key={field.key} className="space-y-1.5">
              <div className="flex items-baseline justify-between">
                <Label htmlFor={`field-${field.key}`}>{field.label}</Label>
                <span className="font-numeric text-sm font-semibold tabular-nums text-foreground">
                  {form.watch(field.key) ?? "—"} / {field.range[1]}
                </span>
              </div>
              <Slider
                id={`field-${field.key}`}
                min={field.range[0]}
                max={field.range[1]}
                step={1}
                value={[Number(form.watch(field.key) ?? field.range[0])]}
                onValueChange={(v) =>
                  form.setValue(field.key, v[0] ?? field.range[0], { shouldDirty: true })
                }
              />
            </div>
          )
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="lesson">Lesson / Reflection</Label>
        <Textarea
          id="lesson"
          rows={3}
          placeholder="What did you learn? What would future-you want to remember?"
          value={form.watch("lesson") ?? ""}
          onChange={(e) => form.setValue("lesson", e.target.value, { shouldDirty: true })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="intention">Intention</Label>
        <Textarea
          id="intention"
          rows={2}
          placeholder="Set an intention or note something for later."
          value={form.watch("intention") ?? ""}
          onChange={(e) => form.setValue("intention", e.target.value, { shouldDirty: true })}
        />
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={submitting}>
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Save className="h-4 w-4" aria-hidden />
          )}
          Save check-in
        </Button>
      </div>
    </form>
  );
}

function hasValue(values: Partial<FormValues>, key: keyof FormValues): boolean {
  return values[key] !== undefined && values[key] !== null;
}

function stripUndefined(values: FormValues): Partial<FormValues> {
  const out: Partial<FormValues> = {};
  for (const [k, v] of Object.entries(values)) {
    if (v !== undefined && v !== null && v !== "") {
      (out as Record<string, unknown>)[k] = v;
    }
  }
  return out;
}
