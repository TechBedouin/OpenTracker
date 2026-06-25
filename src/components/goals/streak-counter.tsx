'use client';

import * as React from 'react';
import { animate, motion } from 'framer-motion';
import { Flame, Snowflake, Trophy } from 'lucide-react';
import confetti from 'canvas-confetti';

import { cn } from '@/lib/utils';
import { GlassCard } from '@/components/ui/glass';
import { Badge } from '@/components/ui/badge';
import {
  STREAK_MILESTONES,
  isStreakMilestoneHit,
  nextStreakMilestone,
  type StreakResult,
} from '@/lib/goals/streaks';

interface StreakCounterProps {
  streak: StreakResult;
  title?: string;
  className?: string;
  variant?: 'default' | 'compact';
}

function useCountUp(target: number, duration = 0.9): number {
  const [value, setValue] = React.useState(0);
  React.useEffect(() => {
    const controls = animate(0, target, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setValue(Math.round(v)),
    });
    return () => controls.stop();
  }, [target, duration]);
  return value;
}

function fireStreakConfetti() {
  if (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }
  confetti({
    particleCount: 80,
    spread: 70,
    origin: { y: 0.4 },
    colors: ['#38BDF8', '#0EA5E9', '#818CF8'],
    scalar: 0.8,
    disableForReducedMotion: true,
  });
}

export function StreakCounter({
  streak,
  title = 'Process streak',
  className,
  variant = 'default',
}: StreakCounterProps) {
  const current = useCountUp(streak.current);
  const streakCurrent = streak.current;
  const prevRef = React.useRef(streakCurrent);

  React.useEffect(() => {
    const hit = isStreakMilestoneHit(prevRef.current, streakCurrent);
    prevRef.current = streakCurrent;
    if (hit && streakCurrent > 0) {
      fireStreakConfetti();
    }
  }, [streakCurrent]);

  const next = nextStreakMilestone(streakCurrent);

  if (variant === 'compact') {
    return (
      <div
        className={cn(
          'flex items-center gap-2 rounded-lg border border-white/[0.06] bg-zinc-950/40 px-3 py-2',
          className,
        )}
      >
        <Flame className="h-4 w-4 text-orange-400" />
        <span className="font-numeric text-lg font-bold tabular-nums text-foreground">
          {current}
        </span>
        <span className="text-xs text-muted-foreground">day{current === 1 ? '' : 's'}</span>
        {streak.frozen ? <Snowflake className="h-3.5 w-3.5 text-sky-400" /> : null}
      </div>
    );
  }

  return (
    <GlassCard glow="blue" className={cn('p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <Flame className="h-3.5 w-3.5 text-orange-400" />
            {title}
          </p>
          <p className="mt-2 flex items-baseline gap-1.5">
            <motion.span
              key={streak.current}
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 200, damping: 14 }}
              className="font-numeric text-4xl font-bold tabular-nums text-foreground"
            >
              {current}
            </motion.span>
            <span className="text-sm text-muted-foreground">day{current === 1 ? '' : 's'}</span>
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge variant="glass" size="sm">
            <Trophy className="h-3 w-3" />
            Best {streak.longest}
          </Badge>
          {streak.frozen ? (
            <Badge variant="info" size="sm">
              <Snowflake className="h-3 w-3" />
              Freeze used
            </Badge>
          ) : null}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <div className="flex gap-1">
          {STREAK_MILESTONES.map((m) => {
            const reached = streak.current >= m.days;
            return (
              <div
                key={m.days}
                title={`${m.label} (${m.days} days)`}
                className={cn(
                  'h-1.5 w-6 rounded-full transition-colors',
                  reached ? 'bg-orange-400' : 'bg-white/[0.08]',
                )}
              />
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <Snowflake className="h-3 w-3 text-sky-400" />
          {streak.freezesRemaining} freeze{streak.freezesRemaining === 1 ? '' : 's'} left
        </span>
        {next ? (
          <span>
            {next.days - streak.current} to {next.label}
          </span>
        ) : (
          <span className="text-orange-400">Centurion</span>
        )}
      </div>
    </GlassCard>
  );
}
