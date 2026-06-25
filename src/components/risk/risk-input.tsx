"use client";

import * as React from "react";
import { AlertCircle } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface RiskInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> {
  label: string;
  hint?: string;
  unit?: string;
  error?: string;
  value: number | string;
  onValueChange: (value: number) => void;
  allowDecimals?: boolean;
  startIcon?: React.ReactNode;
}

export const RiskInput = React.forwardRef<HTMLInputElement, RiskInputProps>(
  (
    {
      label,
      hint,
      unit,
      error,
      value,
      onValueChange,
      allowDecimals = true,
      startIcon,
      className,
      id,
      ...props
    },
    ref,
  ) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const [localValue, setLocalValue] = React.useState<string>(() =>
      formatForInput(value, allowDecimals),
    );

    React.useEffect(() => {
      const next = formatForInput(value, allowDecimals);
      setLocalValue((prev) => (prev === next ? prev : next));
    }, [value, allowDecimals]);

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      const raw = event.target.value;
      if (allowDecimals) {
        if (raw === "" || /^\d*\.?\d*$/.test(raw)) {
          setLocalValue(raw);
        }
      } else if (raw === "" || /^\d*$/.test(raw)) {
        setLocalValue(raw);
      }
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        onValueChange(parsed);
      } else if (raw === "") {
        onValueChange(0);
      }
    };

    const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
      const parsed = Number(event.target.value);
      if (Number.isFinite(parsed)) {
        setLocalValue(formatForInput(parsed, allowDecimals));
      } else {
        setLocalValue(formatForInput(value, allowDecimals));
      }
      props.onBlur?.(event);
    };

    return (
      <div className={cn("space-y-1.5", className)}>
        <div className="flex items-center justify-between">
          <Label
            htmlFor={inputId}
            className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
          >
            {label}
          </Label>
          {unit ? (
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground/80">
              {unit}
            </span>
          ) : null}
        </div>
        <Input
          ref={ref}
          id={inputId}
          type="text"
          inputMode="decimal"
          value={localValue}
          onChange={handleChange}
          onBlur={handleBlur}
          error={Boolean(error)}
          startIcon={startIcon}
          {...props}
        />
        {error ? (
          <p className="flex items-center gap-1 text-xs text-destructive">
            <AlertCircle className="h-3 w-3" aria-hidden />
            {error}
          </p>
        ) : hint ? (
          <p className="text-xs text-muted-foreground">{hint}</p>
        ) : null}
      </div>
    );
  },
);
RiskInput.displayName = "RiskInput";

function formatForInput(value: number | string, allowDecimals: boolean): string {
  if (value === "" || value === null || value === undefined) return "";
  const num = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(num)) return "";
  if (!allowDecimals) return Math.trunc(num).toString();
  if (Number.isInteger(num)) return num.toString();
  return num.toString();
}
