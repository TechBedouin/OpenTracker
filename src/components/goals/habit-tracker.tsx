'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  Flame,
  Hash,
  Lock,
  Moon,
  Newspaper,
  NotebookPen,
  Shield,
  Sunrise,
  Target,
  Timer,
  TrendingUp,
  Trophy,
  Minus,
  Plus,
  Loader2,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';

import { cn } from '@/lib/utils';
import { GlassCard } from '@/components/ui/glass';
import { Badge } from '@/components/ui/badge';
import { GOAL_TYPE_LABELS, FREQUENCY_LABELS } from '@/lib/validators/goals';

export const GOAL_ICONS: Record<string, LucideIcon> = {
  Activity,
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle: CheckCircle2,
  Flame,
  Hash,
  Lock,
  Moon,
  Newspaper,
  NotebookPen,
  Shield,
  Sunrise,
  Target,
  Timer,
  TrendingUp,
  Trophy,
};

export function getGoalIcon(name: string | null | undefined): LucideIcon {
  if (!name) return Target;
  return GOAL_ICONS[name] ?? Target;
}

export interface HabitGoal {
  id: string;
  title: string;
  description: string | null;
  type: 'BOOLEAN' | 'COUNT' | 'DURATION' | 'VALUE';
  target: number | null;
  unit: string | null;
  color: string;
  icon: string | null;
  category: string;
  frequency: string;
  successCriteria: string | null;
  isActive: boolean;
  recentLogs: Array<{
    date: string;
    value: number | null;
    completed: boolean;
    isFreezeDay: boolean;
  }>;
  streak: {
    current: number;
    longest: number;
    freezesAvailable: number;
    freezesUsed: number;
  } | null;
}

interface HabitTrackerProps {
  goals: HabitGoal[];
  className?: string;
}

function isToday(dateStr: string): boolean {
  const d = new Date(dateStr);
  const today = new Date();
  return (
    d.getUTCFullYear() === today.getUTCFullYear() &&
    d.getUTCMonth() === today.getUTCMonth() &&
    d.getUTCDate() === today.getUTCDate()
  );
}

function todayLog(goal: HabitGoal) {
  return goal.recentLogs.find((l) => isToday(l.date)) ?? null;
}

export function HabitTracker({ goals, className }: HabitTrackerProps) {
  const router = useRouter();
  const [pendingId, setPendingId] = React.useState<string | null>(null);

  async function toggleBoolean(goal: HabitGoal) {
    const log = todayLog(goal);
    const completed = !log?.completed;
    setPendingId(goal.id);
    try {
      const res = await fetch(`/api/goals/${goal.id}/log`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Failed to log habit');
      }
      toast.success(completed ? `${goal.title} — done` : `${goal.title} — undone`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unexpected error');
    } finally {
      setPendingId(null);
    }
  }

  async function adjustValue(goal: HabitGoal, delta: number) {
    const log = todayLog(goal);
    const current = log?.value ?? 0;
    const next = Math.max(0, Math.round((current + delta) * 100) / 100);
    setPendingId(goal.id);
    try {
      const res = await fetch(`/api/goals/${goal.id}/log`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: next, completed: true }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Failed to log habit');
      }
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unexpected error');
    } finally {
      setPendingId(null);
    }
  }

  if (goals.length === 0) {
    return null;
  }

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Today&apos;s habits
        </h2>
        <span className="text-xs text-muted-foreground">Tap to log · {goals.length} active</span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {goals.map((goal) => (
          <HabitCard
            key={goal.id}
            goal={goal}
            pending={pendingId === goal.id}
            onToggle={() => toggleBoolean(goal)}
            onAdjust={(delta) => adjustValue(goal, delta)}
          />
        ))}
      </div>
    </div>
  );
}

function HabitCard({
  goal,
  pending,
  onToggle,
  onAdjust,
}: {
  goal: HabitGoal;
  pending: boolean;
  onToggle: () => void;
  onAdjust: (delta: number) => void;
}) {
  const Icon = getGoalIcon(goal.icon);
  const log = todayLog(goal);
  const completed = log?.completed ?? false;
  const isBoolean = goal.type === 'BOOLEAN';
  const value = log?.value ?? 0;
  const targetMet = goal.target !== null && value >= goal.target && !isBoolean;
  const done = isBoolean ? completed : targetMet;

  return (
    <GlassCard
      glow={done ? 'emerald' : 'none'}
      className={cn('p-4 transition-all duration-base', done && 'border-success/30')}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
            style={{
              backgroundColor: `${goal.color}14`,
              color: goal.color,
            }}
          >
            <Icon className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">{goal.title}</p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              {GOAL_TYPE_LABELS[goal.type]} ·{' '}
              {FREQUENCY_LABELS[goal.frequency as keyof typeof FREQUENCY_LABELS] ?? goal.frequency}
            </p>
          </div>
        </div>
        {goal.streak ? (
          <Badge variant={done ? 'success' : 'glass'} size="sm">
            <Flame className="h-3 w-3" />
            {goal.streak.current}
          </Badge>
        ) : null}
      </div>

      <div className="mt-3 flex items-center justify-between">
        {isBoolean ? (
          <button
            type="button"
            onClick={onToggle}
            disabled={pending}
            className={cn(
              'flex h-12 w-full items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-all',
              done
                ? 'border-success/40 bg-success/15 text-success'
                : 'border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground',
            )}
          >
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : done ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <span className="h-4 w-4 rounded-full border-2 border-current" />
            )}
            {done ? 'Completed' : 'Mark done'}
          </button>
        ) : (
          <div className="flex w-full items-center justify-between gap-2">
            <div>
              <p className="font-numeric text-xl font-bold tabular-nums text-foreground">
                {value}
                <span className="ml-1 text-xs font-normal text-muted-foreground">
                  {goal.unit ?? ''}
                </span>
              </p>
              <p className="text-[10px] text-muted-foreground">
                {goal.target !== null ? `target ${goal.target}${goal.unit ?? ''}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onAdjust(-1)}
                disabled={pending}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 text-muted-foreground hover:border-white/20 hover:text-foreground disabled:opacity-50"
                aria-label="Decrease"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onAdjust(1)}
                disabled={pending}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 text-muted-foreground hover:border-white/20 hover:text-foreground disabled:opacity-50"
                aria-label="Increase"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </GlassCard>
  );
}
