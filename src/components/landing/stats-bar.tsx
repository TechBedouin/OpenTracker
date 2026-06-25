"use client";

import { AnimatedNumber } from "@/components/motion/counter";
import { STATS, type StatItem } from "@/lib/landing/content";
import { cn } from "@/lib/utils";

function StatItemView({ stat }: { stat: StatItem }) {
  if (stat.value !== undefined) {
    return (
      <span className="inline-flex items-baseline gap-1.5">
        <AnimatedNumber
          value={stat.value}
          compact={stat.compact}
          className="text-base font-semibold text-foreground sm:text-lg"
        />
        {stat.suffix ? (
          <span className="font-numeric text-base font-semibold text-foreground sm:text-lg">
            {stat.suffix}
          </span>
        ) : null}
        {stat.prefix ? (
          <span className="font-numeric text-base font-semibold text-foreground sm:text-lg">
            {stat.prefix}
          </span>
        ) : null}
        <span className="text-xs text-muted-foreground sm:text-sm">
          {stat.label}
        </span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span className="font-numeric text-base font-semibold text-foreground sm:text-lg">
        {stat.text}
      </span>
      <span className="text-xs text-muted-foreground sm:text-sm">
        {stat.label}
      </span>
    </span>
  );
}

export function StatsBar({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-center gap-x-6 gap-y-3 rounded-2xl",
        "border border-white/[0.06] bg-zinc-950/50 px-6 py-4 backdrop-blur-xl",
        className
      )}
    >
      {STATS.map((stat, index) => (
        <div key={stat.label} className="flex items-center gap-6">
          <StatItemView stat={stat} />
          {index < STATS.length - 1 ? (
            <span
              aria-hidden
              className="hidden h-4 w-px bg-white/10 sm:inline-block"
            />
          ) : null}
        </div>
      ))}
    </div>
  );
}
