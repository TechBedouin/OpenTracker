'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowUpRight, Flame, Loader2, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { cn } from '@/lib/utils';
import { GlassCard } from '@/components/ui/glass';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { GOAL_CATEGORY_LABELS, FREQUENCY_LABELS } from '@/lib/validators/goals';
import { getGoalIcon, type HabitGoal } from '@/components/goals/habit-tracker';
import { GoalForm } from '@/components/goals/goal-form';

interface GoalCardProps {
  goal: HabitGoal;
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

export function GoalCard({ goal, className }: GoalCardProps) {
  const router = useRouter();
  const Icon = getGoalIcon(goal.icon);
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  const todayLog = goal.recentLogs.find((l) => isToday(l.date)) ?? null;
  const done = todayLog?.completed ?? false;

  const last7 = goal.recentLogs.slice(0, 7).reverse();
  const completed7 = last7.filter((l) => l.completed).length;
  const progress7 = Math.round((completed7 / 7) * 100);

  const targetProgress =
    goal.target !== null &&
    goal.type !== 'BOOLEAN' &&
    todayLog?.value !== null &&
    todayLog?.value !== undefined
      ? Math.min(100, Math.round(((todayLog.value ?? 0) / goal.target) * 100))
      : null;

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/goals/${goal.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Failed to delete goal');
      }
      toast.success('Goal deleted');
      setDeleteOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unexpected error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <GlassCard
      glow={done ? 'emerald' : 'none'}
      className={cn('group flex h-full flex-col p-4', done && 'border-success/30', className)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: `${goal.color}14`, color: goal.color }}
          >
            <Icon className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">{goal.title}</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-1">
              <Badge variant="glass" size="sm">
                {GOAL_CATEGORY_LABELS[goal.category as keyof typeof GOAL_CATEGORY_LABELS] ??
                  goal.category}
              </Badge>
              <Badge variant="outline" size="sm">
                {FREQUENCY_LABELS[goal.frequency as keyof typeof FREQUENCY_LABELS] ??
                  goal.frequency}
              </Badge>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={() => setEditOpen(true)}
            aria-label="Edit goal"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={() => setDeleteOpen(true)}
            aria-label="Delete goal"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {goal.streak ? (
        <div className="mt-3 flex items-center gap-2">
          <Badge variant={done ? 'success' : 'glass'} size="sm">
            <Flame className="h-3 w-3" />
            {goal.streak.current}d streak
          </Badge>
          <span className="text-[10px] text-muted-foreground">best {goal.streak.longest}d</span>
          {goal.streak.freezesAvailable > 0 ? (
            <span className="ml-auto text-[10px] text-sky-400">
              {goal.streak.freezesAvailable} freeze
              {goal.streak.freezesAvailable === 1 ? '' : 's'}
            </span>
          ) : null}
        </div>
      ) : null}

      {targetProgress !== null ? (
        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
            <span>Today vs target</span>
            <span className="font-numeric tabular-nums">
              {todayLog?.value ?? 0}/{goal.target}
              {goal.unit ?? ''}
            </span>
          </div>
          <Progress
            value={targetProgress}
            size="sm"
            variant={targetProgress >= 100 ? 'success' : 'info'}
          />
        </div>
      ) : (
        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
            <span>Last 7 days</span>
            <span className="font-numeric tabular-nums">{completed7}/7</span>
          </div>
          <Progress
            value={progress7}
            size="sm"
            variant={progress7 >= 70 ? 'success' : progress7 >= 40 ? 'warning' : 'destructive'}
          />
        </div>
      )}

      <div className="mt-auto flex items-center justify-end pt-3">
        <Button asChild size="sm" variant="ghost" className="group/btn">
          <Link href={`/goals?focus=${goal.id}`}>
            Track
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover/btn:translate-x-0.5" />
          </Link>
        </Button>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>Edit goal</DialogTitle>
          </DialogHeader>
          <GoalForm
            mode="edit"
            goalId={goal.id}
            initialValues={{
              title: goal.title,
              description: goal.description ?? undefined,
              type: goal.type,
              target: goal.target ?? undefined,
              unit: goal.unit ?? undefined,
              frequency: goal.frequency as never,
              category: goal.category as never,
              successCriteria: goal.successCriteria ?? undefined,
              color: goal.color,
              icon: goal.icon ?? undefined,
            }}
            onClose={() => setEditOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this goal?</AlertDialogTitle>
            <AlertDialogDescription>
              {goal.title} and all its habit logs will be permanently removed. This cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </GlassCard>
  );
}
