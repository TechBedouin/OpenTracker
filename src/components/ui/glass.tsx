import * as React from "react";
import { cn } from "@/lib/utils";

interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  intensity?: "low" | "medium" | "high";
  bordered?: boolean;
}

const intensityClasses = {
  low: "bg-zinc-950/40 backdrop-blur-md",
  medium: "bg-zinc-950/60 backdrop-blur-xl",
  high: "bg-zinc-950/80 backdrop-blur-2xl",
};

const GlassPanel = React.forwardRef<HTMLDivElement, GlassPanelProps>(
  ({ className, intensity = "medium", bordered = true, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        intensityClasses[intensity],
        bordered && "border border-white/[0.06]",
        "rounded-2xl",
        className
      )}
      {...props}
    />
  )
);
GlassPanel.displayName = "GlassPanel";

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  intensity?: "low" | "medium" | "high";
  interactive?: boolean;
  glow?: "none" | "blue" | "emerald" | "crimson";
}

const glowClasses = {
  none: "",
  blue: "hover:shadow-glow-blue",
  emerald: "hover:shadow-glow-emerald",
  crimson: "hover:shadow-glow-crimson",
};

const GlassCard = React.forwardRef<HTMLDivElement, GlassCardProps>(
  (
    {
      className,
      intensity = "medium",
      interactive = false,
      glow = "blue",
      ...props
    },
    ref
  ) => (
    <div
      ref={ref}
      className={cn(
        intensityClasses[intensity],
        "border border-white/[0.06]",
        "rounded-2xl shadow-2xl shadow-black/20",
        "transition-all duration-base ease-out-quart",
        interactive && [
          "hover:border-white/15 hover:-translate-y-0.5",
          glow !== "none" && glowClasses[glow],
        ],
        className
      )}
      {...props}
    />
  )
);
GlassCard.displayName = "GlassCard";

export { GlassPanel, GlassCard };
