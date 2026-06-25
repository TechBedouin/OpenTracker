import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import type { FeatureAccent } from "@/lib/landing/content";

const accentStyles: Record<
  FeatureAccent,
  { chip: string; hoverBorder: string; glow: string }
> = {
  blue: {
    chip: "bg-primary/15 text-primary",
    hoverBorder: "group-hover:border-primary/30",
    glow: "group-hover:shadow-glow-blue",
  },
  emerald: {
    chip: "bg-success/15 text-success",
    hoverBorder: "group-hover:border-success/30",
    glow: "group-hover:shadow-glow-emerald",
  },
  crimson: {
    chip: "bg-destructive/15 text-destructive",
    hoverBorder: "group-hover:border-destructive/30",
    glow: "group-hover:shadow-glow-crimson",
  },
  amber: {
    chip: "bg-warning/15 text-warning",
    hoverBorder: "group-hover:border-warning/30",
    glow: "group-hover:shadow-glow-blue",
  },
  violet: {
    chip: "bg-violet-500/15 text-violet-300",
    hoverBorder: "group-hover:border-violet-400/30",
    glow: "group-hover:shadow-glow-blue",
  },
};

interface FeatureCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  accent: FeatureAccent;
  tag?: string;
}

export function FeatureCard({
  icon: Icon,
  title,
  description,
  accent,
  tag,
}: FeatureCardProps) {
  const styles = accentStyles[accent];

  return (
    <div
      className={cn(
        "group relative flex h-full flex-col gap-4 rounded-2xl border border-white/[0.06]",
        "bg-zinc-950/60 p-6 backdrop-blur-xl shadow-2xl shadow-black/20",
        "transition-all duration-base ease-out-quart",
        "hover:-translate-y-1",
        styles.hoverBorder,
        styles.glow
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-base group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(420px circle at var(--x, 50%) 0%, hsl(var(--primary) / 0.06), transparent 60%)",
        }}
      />
      <div className="flex items-center justify-between">
        <span
          className={cn(
            "inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.06]",
            styles.chip
          )}
          aria-hidden
        >
          <Icon className="h-5 w-5" />
        </span>
        {tag ? (
          <Badge variant="glass" size="sm" className="uppercase tracking-wider">
            {tag}
          </Badge>
        ) : null}
      </div>
      <div className="space-y-2">
        <h3 className="text-lg font-semibold tracking-tight text-foreground">
          {title}
        </h3>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
    </div>
  );
}
