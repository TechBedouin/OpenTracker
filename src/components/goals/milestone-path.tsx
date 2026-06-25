'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, Trophy } from 'lucide-react';

import { cn, formatCurrency } from '@/lib/utils';
import { GlassCard } from '@/components/ui/glass';
import { Badge } from '@/components/ui/badge';
import { MilestoneCard, type MilestoneRowData } from '@/components/goals/milestone-card';

interface MilestonePathProps {
  rows: MilestoneRowData[];
  currentBalance: number;
  next: { label: string; balanceTarget: number; progress: number } | null;
  className?: string;
}

export function MilestonePath({ rows, currentBalance, next, className }: MilestonePathProps) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const nextIndex = rows.findIndex((r) => r.isNext);

  React.useEffect(() => {
    if (nextIndex > 1 && scrollRef.current) {
      const node = scrollRef.current.querySelectorAll('[data-node]')[nextIndex];
      node?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [nextIndex]);

  const unlockedCount = rows.filter((r) => r.isUnlocked).length;
  const totalGap = rows.length > 1 ? 100 / (rows.length - 1) : 100;
  const fillPct = next
    ? Math.min(100, (nextIndex / (rows.length - 1)) * 100 + (next.progress / 100) * totalGap)
    : 100;

  return (
    <GlassCard glow="emerald" className={cn('p-5', className)}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <TrendingUp className="h-3.5 w-3.5" />
            Milestone path
          </p>
          <p className="mt-1 text-sm text-foreground">
            <span className="font-numeric font-semibold tabular-nums">
              {formatCurrency(currentBalance, 'USD', { maximumFractionDigits: 0 })}
            </span>{' '}
            <span className="text-muted-foreground">→ {next ? next.label : 'all clear'}</span>
          </p>
        </div>
        <Badge variant="grade-a" size="sm">
          <Trophy className="h-3 w-3" />
          {unlockedCount}/{rows.length} unlocked
        </Badge>
      </div>

      <div ref={scrollRef} className="relative overflow-x-auto scrollbar-thin pb-2">
        <div className="relative flex min-w-full items-start gap-6 px-2 pt-8">
          <div className="pointer-events-none absolute left-2 right-2 top-[44px] h-0.5 rounded-full bg-white/[0.06]">
            <motion.div
              className="absolute left-0 top-0 h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-400"
              initial={{ width: 0 }}
              animate={{ width: `${fillPct}%` }}
              transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          {rows.map((row) => (
            <div
              key={row.id ?? row.balanceTarget}
              data-node
              className="relative z-10 flex shrink-0 flex-col items-center"
              style={{ minWidth: 88 }}
            >
              <MilestoneCard row={row} currentBalance={currentBalance} />
              <span className="mt-1 max-w-[80px] text-center text-[10px] leading-tight text-muted-foreground">
                {row.subtitle}
              </span>
            </div>
          ))}
        </div>
      </div>

      {next ? (
        <p className="mt-3 text-center text-xs text-muted-foreground">
          {next.progress}% to <span className="text-foreground">{next.label}</span> · balance is
          downstream of process
        </p>
      ) : (
        <p className="mt-3 text-center text-xs text-amber-400">
          All milestones cleared. You are inevitable.
        </p>
      )}
    </GlassCard>
  );
}
