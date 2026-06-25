'use client';

import { Award, Flame, Medal, Timer, Trophy } from 'lucide-react';

import { cn } from '@/lib/utils';
import { GlassCard } from '@/components/ui/glass';

interface PersonalRecordsProps {
  longestStreak: number;
  bestWeekScore: number;
  bestWeekStart: string | null;
  fastestMilestoneDays: number | null;
  fastestMilestoneLabel: string | null;
  milestonesUnlocked: number;
  className?: string;
}

export function PersonalRecords({
  longestStreak,
  bestWeekScore,
  bestWeekStart,
  fastestMilestoneDays,
  fastestMilestoneLabel,
  milestonesUnlocked,
  className,
}: PersonalRecordsProps) {
  const records = [
    {
      icon: Flame,
      label: 'Longest streak',
      value: `${longestStreak}`,
      unit: 'days',
      color: '#F97316',
      show: longestStreak > 0,
    },
    {
      icon: Award,
      label: 'Best week',
      value: `${bestWeekScore}`,
      unit: '/10',
      color: '#10B981',
      show: bestWeekScore > 0,
      sub: bestWeekStart
        ? new Date(bestWeekStart).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          })
        : null,
    },
    {
      icon: Timer,
      label: 'Fastest milestone',
      value: fastestMilestoneDays !== null ? `${fastestMilestoneDays}` : '—',
      unit: fastestMilestoneDays !== null ? 'days' : '',
      color: '#818CF8',
      show: fastestMilestoneDays !== null,
      sub: fastestMilestoneLabel,
    },
    {
      icon: Trophy,
      label: 'Milestones',
      value: `${milestonesUnlocked}`,
      unit: 'unlocked',
      color: '#FBBF24',
      show: true,
    },
  ];

  const visible = records.filter((r) => r.show);
  if (visible.length === 0) {
    return (
      <GlassCard className={cn('p-5 text-center', className)}>
        <Medal className="mx-auto h-6 w-6 text-muted-foreground" />
        <p className="mt-2 text-sm font-medium text-foreground">No personal records yet</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Your first streak, best week, and fastest milestone will land here.
        </p>
      </GlassCard>
    );
  }

  return (
    <GlassCard className={cn('p-5', className)}>
      <p className="mb-3 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        <Medal className="h-3.5 w-3.5" />
        Personal records
      </p>
      <div className="grid grid-cols-2 gap-3">
        {records
          .filter((r) => r.show)
          .map((record) => {
            const Icon = record.icon;
            return (
              <div
                key={record.label}
                className="rounded-lg border border-white/[0.05] bg-zinc-950/40 p-3"
              >
                <div className="flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5" style={{ color: record.color }} />
                  <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    {record.label}
                  </p>
                </div>
                <p className="mt-1.5 font-numeric text-2xl font-bold tabular-nums text-foreground">
                  {record.value}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    {record.unit}
                  </span>
                </p>
                {record.sub ? (
                  <p className="text-[10px] text-muted-foreground">{record.sub}</p>
                ) : null}
              </div>
            );
          })}
      </div>
    </GlassCard>
  );
}
