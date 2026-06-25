import * as React from "react";

import { cn } from "@/lib/utils";

type DotVariant = "primary" | "success" | "warning" | "destructive" | "info" | "neutral";

interface BreathingDotProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: DotVariant;
  size?: "sm" | "default" | "lg";
  pulseRing?: boolean;
  speed?: "slow" | "default" | "fast";
  label?: string;
}

const variantClasses: Record<DotVariant, string> = {
  primary: "bg-primary shadow-glow-blue",
  success: "bg-success shadow-glow-emerald",
  warning: "bg-warning",
  destructive: "bg-destructive shadow-glow-crimson",
  info: "bg-info",
  neutral: "bg-muted-foreground",
};

const sizeClasses = {
  sm: { dot: "h-1.5 w-1.5", ring: "h-3 w-3", text: "text-[10px]" },
  default: { dot: "h-2 w-2", ring: "h-4 w-4", text: "text-xs" },
  lg: { dot: "h-2.5 w-2.5", ring: "h-5 w-5", text: "text-sm" },
};

const speedClasses = {
  slow: "[animation-duration:3.2s]",
  default: "[animation-duration:2.4s]",
  fast: "[animation-duration:1.6s]",
};

const BreathingDot = React.forwardRef<HTMLSpanElement, BreathingDotProps>(
  (
    {
      className,
      variant = "primary",
      size = "default",
      pulseRing = true,
      speed = "default",
      label,
      ...props
    },
    ref
  ) => {
    return (
      <span
        ref={ref}
        className={cn("relative inline-flex items-center gap-2", className)}
        {...props}
      >
        <span className="relative flex items-center justify-center">
          {pulseRing && (
            <span
              className={cn(
                "absolute rounded-full opacity-50 animate-pulse-ring",
                variantClasses[variant],
                sizeClasses[size].ring
              )}
              aria-hidden="true"
            />
          )}
          <span
            className={cn(
              "relative inline-block rounded-full",
              variantClasses[variant],
              sizeClasses[size].dot,
              "animate-breathe",
              speedClasses[speed]
            )}
            aria-hidden="true"
          />
        </span>
        {label && (
          <span
            className={cn(
              "font-medium uppercase tracking-wider text-muted-foreground",
              sizeClasses[size].text
            )}
          >
            {label}
          </span>
        )}
        <span className="sr-only">
          {variant === "success"
            ? "Live"
            : variant === "warning"
            ? "Warning"
            : variant === "destructive"
            ? "Error"
            : "Status"}
          {label ? `: ${label}` : ""}
        </span>
      </span>
    );
  }
);
BreathingDot.displayName = "BreathingDot";

export { BreathingDot };
