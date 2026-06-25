'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { CheckCircle2, Lock, Trophy, Loader2, Shield, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';
import { toast } from 'sonner';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface MilestoneRowData {
  id: string | null;
  balanceTarget: number;
  label: string;
  subtitle: string;
  estimatedWeeks: number;
  processGate: {
    description?: string;
    minProcessScore?: number;
    minStreakDays?: number;
    maxRiskPct?: number;
    minRuleAdherenceDays?: number;
    minTradesWithPreFlight?: number;
  };
  isUnlocked: boolean;
  isNext: boolean;
  progress: number;
  unlockedAt: string | null;
  gateResult: {
    met: boolean;
    remaining: string[];
    completed: string[];
  } | null;
}

interface MilestoneCardProps {
  row: MilestoneRowData;
  currentBalance: number;
  onUnlock?: () => void;
}

function fireGoldConfetti() {
  if (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }
  const end = Date.now() + 900;
  (function frame() {
    confetti({
      particleCount: 6,
      angle: 60,
      spread: 55,
      origin: { x: 0 },
      colors: ['#FBBF24', '#F59E0B', '#FCD34D'],
      disableForReducedMotion: true,
      scalar: 0.9,
    });
    confetti({
      particleCount: 6,
      angle: 120,
      spread: 55,
      origin: { x: 1 },
      colors: ['#FBBF24', '#F59E0B', '#FCD34D'],
      disableForReducedMotion: true,
      scalar: 0.9,
    });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
}

export function MilestoneCard({ row, currentBalance, onUnlock }: MilestoneCardProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [unlocking, setUnlocking] = React.useState(false);
  const [unlocked, setUnlocked] = React.useState(row.isUnlocked);

  const canAttemptUnlock =
    !unlocked && row.isNext && currentBalance >= row.balanceTarget && row.gateResult?.met === true;

  async function handleUnlock() {
    if (!row.id) return;
    setUnlocking(true);
    try {
      const res = await fetch('/api/goals/milestones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ milestoneId: row.id }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok && res.status !== 422) {
        throw new Error(body?.error ?? 'Unlock failed');
      }
      const result = body?.result;
      if (result?.unlocked) {
        setUnlocked(true);
        fireGoldConfetti();
        toast.success(`${row.label} milestone unlocked. Process earned it.`);
        onUnlock?.();
        router.refresh();
      } else {
        toast.error(`Not yet. ${result?.remaining?.join(', ') ?? 'Process gate not met.'}`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unexpected error');
    } finally {
      setUnlocking(false);
    }
  }

  const ringSize = 64;
  const stroke = 4;
  const radius = (ringSize - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (row.progress / 100) * circumference;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex flex-col items-center gap-2 focus:outline-none"
      >
        <div className="relative" style={{ width: ringSize, height: ringSize }}>
          {unlocked ? (
            <motion.div
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 200, damping: 12 }}
              className="flex h-full w-full items-center justify-center rounded-full border-2 border-amber-400/60 bg-amber-400/15"
            >
              <Trophy className="h-7 w-7 text-amber-400" />
            </motion.div>
          ) : row.isNext ? (
            <svg width={ringSize} height={ringSize} className="-rotate-90">
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth={stroke}
                className="text-white/[0.08]"
              />
              <motion.circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                stroke="#10B981"
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: offset }}
                transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
              />
            </svg>
          ) : (
            <div className="flex h-full w-full items-center justify-center rounded-full border-2 border-white/[0.08] bg-zinc-900/60">
              <Lock className="h-5 w-5 text-muted-foreground" />
            </div>
          )}
          {canAttemptUnlock ? (
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-success">
              <Sparkles className="h-2.5 w-2.5 text-success-foreground" />
            </span>
          ) : null}
        </div>
        <span
          className={cn(
            'text-xs font-semibold tabular-nums',
            unlocked ? 'text-amber-400' : row.isNext ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          {row.label}
        </span>
        {row.isNext && !unlocked ? (
          <span className="text-[10px] text-emerald-400">{row.progress}%</span>
        ) : null}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <div className="flex items-center gap-2">
              {unlocked ? (
                <Trophy className="h-5 w-5 text-amber-400" />
              ) : row.isNext ? (
                <Shield className="h-5 w-5 text-emerald-400" />
              ) : (
                <Lock className="h-5 w-5 text-muted-foreground" />
              )}
              <DialogTitle>{row.label} milestone</DialogTitle>
            </div>
            <DialogDescription>{row.subtitle}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-lg border border-white/[0.06] bg-zinc-950/40 p-3">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Balance target
              </p>
              <p className="mt-1 font-numeric text-2xl font-bold tabular-nums text-foreground">
                {row.label}
              </p>
              <p className="text-xs text-muted-foreground">
                Current: ${currentBalance.toLocaleString()} · est. {row.estimatedWeeks} weeks
              </p>
            </div>

            <div className="rounded-lg border border-white/[0.06] bg-zinc-950/40 p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <Shield className="h-3 w-3" />
                Process gate
              </p>
              <p className="mt-1.5 text-sm text-foreground">
                {row.processGate.description ?? 'Balance growth is downstream of behavior.'}
              </p>
              {row.gateResult ? (
                <div className="mt-3 space-y-1.5">
                  {row.gateResult.completed.map((c) => (
                    <div key={c} className="flex items-center gap-2 text-xs text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {c}
                    </div>
                  ))}
                  {row.gateResult.remaining.map((r) => (
                    <div key={r} className="flex items-center gap-2 text-xs text-warning">
                      <Lock className="h-3.5 w-3.5" />
                      {r}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            {unlocked ? (
              <Badge variant="grade-a" size="lg">
                <Trophy className="h-3.5 w-3.5" />
                Unlocked{' '}
                {row.unlockedAt
                  ? new Date(row.unlockedAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : ''}
              </Badge>
            ) : canAttemptUnlock ? (
              <Button
                onClick={handleUnlock}
                disabled={unlocking}
                variant="success"
                className="w-full"
              >
                {unlocking ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trophy className="h-4 w-4" />
                )}
                Claim milestone
              </Button>
            ) : (
              <p className="text-center text-xs text-muted-foreground">
                {row.isNext
                  ? 'Keep showing up. The gate opens when the process does.'
                  : 'Reach the previous milestone first.'}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
