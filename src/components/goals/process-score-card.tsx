'use client';

import * as React from 'react';
import { animate, motion } from 'framer-motion';
import { Activity, AlertTriangle, CheckCircle2, Sparkles } from 'lucide-react';

import { cn } from '@/lib/utils';
import { GlassCard } from '@/components/ui/glass';
import { Progress } from '@/components/ui/progress';
import { bandColor, bandLabel, type ProcessScoreBand } from '@/lib/goals/process-score';

export interface ProcessScoreCardData {
  score: number;
  ritual: number;
  adherence: number;
  noTrade: number;
  weeklyReview: number;
  band: ProcessScoreBand;
  inputs: {
    ritualCompleted: number;
    ruleAdherence: number;
    noTradeDaysRespected: number;
    weeklyReviewDone: number;
  };
}

interface ProcessScoreCardProps {
  data: ProcessScoreCardData;
  className?: string;
  compact?: boolean;
}

function useCountUp(target: number, duration = 1.2): number {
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

const SUB_BARS = [
  {
    key: 'ritual' as const,
    label: 'Daily ritual',
    weight: 40,
    icon: Sparkles,
  },
  {
    key: 'adherence' as const,
    label: 'Rule adherence',
    weight: 30,
    icon: CheckCircle2,
  },
  {
    key: 'noTrade' as const,
    label: 'No-trade respect',
    weight: 15,
    icon: Activity,
  },
  {
    key: 'weeklyReview' as const,
    label: 'Weekly review',
    weight: 15,
    icon: CheckCircle2,
  },
];

export function ProcessScoreCard({ data, className, compact = false }: ProcessScoreCardProps) {
  const displayScore = useCountUp(data.score);
  const color = bandColor(data.band);
  const isLow = data.band === 'critical' || data.band === 'warning';

  return (
    <GlassCard
      glow={isLow ? 'crimson' : 'emerald'}
      className={cn('relative overflow-hidden p-6', className)}
    >
      <div
        className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full opacity-20 blur-3xl"
        style={{ backgroundColor: color }}
        aria-hidden
      />
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <Activity className="h-3.5 w-3.5" />
            Process Score
          </p>
          <p className="mt-3 font-numeric text-6xl font-bold tracking-tight tabular-nums">
            <span style={{ color }}>{displayScore}</span>
            <span className="ml-1 text-2xl font-medium text-muted-foreground">/100</span>
          </p>
          <p className="mt-1 text-sm font-medium" style={{ color }}>
            {bandLabel(data.band)}
          </p>
        </div>
        <div
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border"
          style={{
            borderColor: `${color}40`,
            backgroundColor: `${color}14`,
          }}
        >
          {isLow ? (
            <AlertTriangle className="h-7 w-7" style={{ color }} />
          ) : (
            <CheckCircle2 className="h-7 w-7" style={{ color }} />
          )}
        </div>
      </div>

      {!compact ? (
        <div className="relative mt-6 space-y-3">
          {SUB_BARS.map((bar) => {
            const value = data[bar.key];
            const pct = Math.round((value / bar.weight) * 100);
            const inputPct = Math.round(
              (data.inputs[
                bar.key === 'ritual'
                  ? 'ritualCompleted'
                  : bar.key === 'adherence'
                    ? 'ruleAdherence'
                    : bar.key === 'noTrade'
                      ? 'noTradeDaysRespected'
                      : 'weeklyReviewDone'
              ] ?? 0) * 100,
            );
            const Icon = bar.icon;
            return (
              <div key={bar.key}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Icon className="h-3 w-3" />
                    {bar.label}
                  </span>
                  <span className="font-numeric tabular-nums text-foreground">
                    {value}
                    <span className="text-muted-foreground">/{bar.weight}</span>
                    <span className="ml-1.5 text-[10px] text-muted-foreground">({inputPct}%)</span>
                  </span>
                </div>
                <Progress
                  value={pct}
                  size="sm"
                  variant={pct >= 70 ? 'success' : pct >= 40 ? 'warning' : 'destructive'}
                />
              </div>
            );
          })}
        </div>
      ) : null}

      <p className="relative mt-5 border-t border-white/[0.05] pt-3 text-[11px] text-muted-foreground">
        P&amp;L is a lagging indicator. Process is the leading one.
        {isLow ? ' Tap below to reset the week.' : ''}
      </p>
    </GlassCard>
  );
}

export function ProcessScoreRing({ score, size = 56 }: { score: number; size?: number }) {
  const display = useCountUp(score, 0.9);
  const band =
    score >= 80 ? 'excellent' : score >= 60 ? 'good' : score >= 40 ? 'warning' : 'critical';
  const color = bandColor(band as ProcessScoreBand);
  const stroke = 5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (display / 100) * circumference;
  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-white/[0.06]"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <span className="absolute font-numeric text-sm font-bold tabular-nums" style={{ color }}>
        {display}
      </span>
    </div>
  );
}
