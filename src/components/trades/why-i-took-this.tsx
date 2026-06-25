"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { Textarea } from "@/components/ui/textarea";
import { MIN_WHY_LENGTH } from "@/lib/validators/trade";

interface WhyITookThisProps {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
}

const TEMPLATE_HINT = "Setup: ___ | Trigger: ___ | Confluence: ___";

export function WhyITookThis({
  value,
  onChange,
  error,
  disabled,
}: WhyITookThisProps) {
  const length = value.length;
  const passes = length >= MIN_WHY_LENGTH;
  const isEmpty = length === 0;
  const colorClass = isEmpty
    ? "text-muted-foreground"
    : passes
    ? "text-emerald-400"
    : length >= 30
    ? "text-amber-400"
    : "text-muted-foreground";

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Why I took this
        </span>
        <span
          className={cn(
            "flex items-center gap-1 text-xs font-medium tabular-nums",
            colorClass
          )}
          aria-live="polite"
        >
          {passes ? (
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
          ) : null}
          {length} / {MIN_WHY_LENGTH}+
        </span>
      </div>
      <Textarea
        rows={4}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder={TEMPLATE_HINT}
        error={Boolean(error)}
        maxLength={2000}
        className="font-mono text-sm"
        aria-describedby="why-counter why-hint"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <p id="why-hint" className="flex items-center gap-1.5">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden />
          {passes
            ? "Contract satisfied. Be honest — this is your future self's anchor."
            : `At least ${MIN_WHY_LENGTH} characters. Revenge/FOMO trades are forced to declare themselves.`}
        </p>
        <p id="why-counter" className={cn("tabular-nums", colorClass)}>
          {length} chars
        </p>
      </div>
    </div>
  );
}
