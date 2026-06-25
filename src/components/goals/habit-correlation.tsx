'use client';

import * as React from 'react';
import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { Brain, TrendingDown, TrendingUp, Sparkles } from 'lucide-react';

import { cn } from '@/lib/utils';
import { GlassCard } from '@/components/ui/glass';
import { Badge } from '@/components/ui/badge';
import type { HabitCorrelation } from '@/lib/goals/correlation';

interface HabitCorrelationProps {
  correlations: HabitCorrelation[];
  className?: string;
}

export function HabitCorrelationSection({ correlations, className }: HabitCorrelationProps) {
  const significant = correlations.filter((c) => c.significant);

  return (
    <GlassCard className={cn('p-5', className)}>
      <div className="mb-4 flex items-center gap-2">
        <Brain className="h-4 w-4 text-violet-400" />
        <div>
          <p className="text-sm font-semibold text-foreground">Habit correlations</p>
          <p className="text-[11px] text-muted-foreground">
            Only shown with n ≥ 30 and p &lt; 0.05. Process predicts outcome.
          </p>
        </div>
      </div>

      {significant.length === 0 ? (
        <div className="rounded-lg border border-dashed border-white/[0.06] bg-zinc-950/30 px-4 py-8 text-center">
          <Sparkles className="mx-auto h-6 w-6 text-muted-foreground" />
          <p className="mt-2 text-sm font-medium text-foreground">Not enough signal yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Keep logging habits and trades. Once we have 30+ days of data, we&apos;ll surface
            patterns like &quot;on days you slept 7+ hours, win rate 64%.&quot;
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {significant.map((c) => (
            <CorrelationCard key={`${c.goalId}-${c.method}`} correlation={c} />
          ))}
        </div>
      )}
    </GlassCard>
  );
}

function CorrelationCard({ correlation }: { correlation: HabitCorrelation }) {
  const positive = correlation.direction === 'positive';
  const DirectionIcon = positive ? TrendingUp : TrendingDown;

  if (correlation.method === 'pearson') {
    return (
      <div className="rounded-lg border border-white/[0.06] bg-zinc-950/40 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">
              {correlation.goalTitle}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">{correlation.effectText}</p>
          </div>
          <Badge variant={positive ? 'success' : 'destructive'} size="sm">
            <DirectionIcon className="h-3 w-3" />
            r={correlation.correlation?.toFixed(2)}
          </Badge>
        </div>
        <div className="mt-2 flex items-center gap-3 text-[10px] text-muted-foreground">
          <span>n={correlation.n}</span>
          <span>p={correlation.pValue.toFixed(3)}</span>
          <span>baseline WR {Math.round(correlation.baseWinRate * 100)}%</span>
        </div>
      </div>
    );
  }

  const data = [
    {
      name: 'Done',
      winRate: Math.round((correlation.trueWinRate ?? 0) * 1000) / 10,
      fill: positive ? '#10B981' : '#F87171',
    },
    {
      name: 'Not done',
      winRate: Math.round((correlation.falseWinRate ?? 0) * 1000) / 10,
      fill: positive ? '#3F3F46' : '#10B981',
    },
  ];
  const baseline = Math.round(correlation.baseWinRate * 1000) / 10;

  return (
    <div className="rounded-lg border border-white/[0.06] bg-zinc-950/40 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">{correlation.goalTitle}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{correlation.effectText}</p>
        </div>
        <Badge variant={positive ? 'success' : 'destructive'} size="sm">
          <DirectionIcon className="h-3 w-3" />
          {positive ? 'Helps' : 'Hurts'}
        </Badge>
      </div>
      <div className="mt-3 h-28">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -28 }}>
            <XAxis
              dataKey="name"
              tick={{ fill: '#71717A', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fill: '#71717A', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <ReferenceLine
              y={baseline}
              stroke="#52525B"
              strokeDasharray="3 3"
              label={{
                value: `avg ${baseline}%`,
                fill: '#71717A',
                fontSize: 9,
                position: 'right',
              }}
            />
            <Bar dataKey="winRate" radius={[3, 3, 0, 0]} barSize={42}>
              {data.map((entry, idx) => (
                <Cell key={idx} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 flex items-center gap-3 text-[10px] text-muted-foreground">
        <span>n={correlation.n}</span>
        <span>p={correlation.pValue.toFixed(3)}</span>
      </div>
    </div>
  );
}
