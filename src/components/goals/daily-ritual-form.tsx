'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Lock, Moon, Shield, Sunrise, TrendingDown, TrendingUp } from 'lucide-react';
import confetti from 'canvas-confetti';
import { toast } from 'sonner';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/ui/glass';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { morningRitualSchema, type MorningRitualInput } from '@/lib/validators/goals';

interface MorningRitualData {
  sleepHours: number | null;
  marketBias: string | null;
  maxTrades: number | null;
  maxRiskPct: number | null;
  isNoTradeDay: boolean;
  affirmation: string | null;
}

interface DailyRitualFormProps {
  initial?: MorningRitualData | null;
  accountId?: string | null;
  smallAccount?: boolean;
}

const BIAS_OPTIONS = [
  { value: 'BULLISH', label: 'Bullish', icon: TrendingUp, color: '#10B981' },
  { value: 'BEARISH', label: 'Bearish', icon: TrendingDown, color: '#F87171' },
  { value: 'NEUTRAL', label: 'Neutral', icon: Shield, color: '#94A3B8' },
] as const;

export function DailyRitualForm({
  initial,
  accountId = null,
  smallAccount = false,
}: DailyRitualFormProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [noTrade, setNoTrade] = React.useState(initial?.isNoTradeDay ?? false);

  const form = useForm<MorningRitualInput>({
    resolver: zodResolver(morningRitualSchema),
    defaultValues: {
      sleepHours: initial?.sleepHours ?? 7,
      marketBias: (initial?.marketBias as MorningRitualInput['marketBias']) ?? 'NEUTRAL',
      maxTrades: initial?.maxTrades ?? 1,
      maxRiskPct: initial?.maxRiskPct ?? 1,
      isNoTradeDay: initial?.isNoTradeDay ?? false,
      affirmation: initial?.affirmation ?? null,
      accountId,
    },
  });

  const sleepHours = form.watch('sleepHours') ?? 7;
  const maxTrades = form.watch('maxTrades') ?? 1;
  const maxRiskPct = form.watch('maxRiskPct') ?? 1;
  const bias = form.watch('marketBias');
  const overTraded = smallAccount && maxTrades > 1;
  const overRisk = maxRiskPct >= 3;

  async function onSubmit(values: MorningRitualInput) {
    setSubmitting(true);
    try {
      const res = await fetch('/api/goals/ritual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, ritualType: 'MORNING' }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Failed to lock ritual');
      }
      celebrate(values.isNoTradeDay);
      toast.success(
        values.isNoTradeDay
          ? 'Today you protect. Plan locked.'
          : 'Plan locked. Trade the process, not the P&L.',
      );
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unexpected error');
    } finally {
      setSubmitting(false);
    }
  }

  function celebrate(isNoTrade: boolean) {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    confetti({
      particleCount: isNoTrade ? 60 : 50,
      spread: 60,
      origin: { y: 0.5 },
      colors: isNoTrade ? ['#10B981', '#34D399', '#6EE7B7'] : ['#38BDF8', '#0EA5E9', '#818CF8'],
      disableForReducedMotion: true,
      scalar: 0.8,
    });
  }

  if (noTrade) {
    return (
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <GlassCard glow="emerald" className="p-6 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-success/30 bg-success/15">
            <Shield className="h-8 w-8 text-success" />
          </div>
          <h3 className="text-lg font-semibold text-foreground">Today you protect.</h3>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
            No-trade days are celebrated the same as winning days. Capital preserved is process
            perfected. Come back tomorrow with a plan.
          </p>
          <Button type="submit" variant="success" className="mt-5" disabled={submitting}>
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Lock className="h-4 w-4" />
            )}
            Lock the protection
          </Button>
          <button
            type="button"
            onClick={() => {
              setNoTrade(false);
              form.setValue('isNoTradeDay', false);
            }}
            className="mt-3 block w-full text-xs text-muted-foreground hover:text-foreground"
          >
            Actually, I&apos;m trading today
          </button>
        </GlassCard>
      </form>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
      <RitualStep
        icon={<Moon className="h-4 w-4" />}
        label="Sleep"
        hint="How many hours did you actually sleep?"
      >
        <div className="flex items-center gap-4">
          <Slider
            value={[sleepHours ?? 7]}
            min={0}
            max={12}
            step={0.5}
            onValueChange={(v) => form.setValue('sleepHours', v[0])}
            className="flex-1"
          />
          <span
            className={cn(
              'w-14 text-right font-numeric text-lg font-bold tabular-nums',
              (sleepHours ?? 0) < 6 ? 'text-warning' : 'text-foreground',
            )}
          >
            {sleepHours}h
          </span>
        </div>
        {(sleepHours ?? 0) < 6 ? (
          <p className="mt-2 text-xs text-warning">
            Under 6h — your win rate historically drops on days like this. Consider a no-trade day.
          </p>
        ) : null}
      </RitualStep>

      <RitualStep
        icon={<TrendingUp className="h-4 w-4" />}
        label="Market bias"
        hint="What's the higher timeframe saying today?"
      >
        <div className="grid grid-cols-3 gap-2">
          {BIAS_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = bias === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => form.setValue('marketBias', opt.value)}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-lg border px-2 py-3 text-xs font-medium transition-all',
                  active
                    ? 'border-primary/40 bg-primary/10 text-primary'
                    : 'border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground',
                )}
                style={
                  active
                    ? {
                        color: opt.color,
                        borderColor: `${opt.color}40`,
                        backgroundColor: `${opt.color}14`,
                      }
                    : undefined
                }
              >
                <Icon className="h-4 w-4" />
                {opt.label}
              </button>
            );
          })}
        </div>
      </RitualStep>

      <RitualStep
        icon={<Sunrise className="h-4 w-4" />}
        label="Max trades today"
        hint={
          smallAccount
            ? 'On small accounts, one clean trade beats three.'
            : 'Cap your activity before the open.'
        }
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {[0, 1, 2, 3].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => form.setValue('maxTrades', n)}
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-lg border text-sm font-semibold transition-all',
                  maxTrades === n
                    ? 'border-primary bg-primary/15 text-primary'
                    : 'border-white/10 text-muted-foreground hover:border-white/20 hover:text-foreground',
                )}
              >
                {n}
              </button>
            ))}
          </div>
          <span className="font-numeric text-sm text-muted-foreground">
            {maxTrades} trade{maxTrades === 1 ? '' : 's'}
          </span>
        </div>
        {overTraded ? (
          <p className="mt-2 text-xs text-warning">
            More than 1 trade on a sub-$1K account is how small accounts die.
          </p>
        ) : null}
      </RitualStep>

      <RitualStep
        icon={<Shield className="h-4 w-4" />}
        label="Max risk %"
        hint="The most you'll risk on any single trade."
      >
        <div className="flex items-center gap-4">
          <div className="relative flex-1">
            <Slider
              value={[maxRiskPct ?? 1]}
              min={0.5}
              max={3}
              step={0.25}
              onValueChange={(v) => form.setValue('maxRiskPct', v[0])}
            />
            <div className="absolute right-0 top-4 h-3 w-px bg-destructive" aria-hidden />
          </div>
          <span
            className={cn(
              'w-14 text-right font-numeric text-lg font-bold tabular-nums',
              overRisk ? 'text-destructive' : 'text-foreground',
            )}
          >
            {maxRiskPct}%
          </span>
        </div>
        {overRisk ? (
          <p className="mt-2 text-xs text-destructive">
            3%+ is the red line. Traders who cross it don&apos;t last.
          </p>
        ) : null}
      </RitualStep>

      <RitualStep
        icon={<Shield className="h-4 w-4" />}
        label="No-trade day"
        hint="Toggle on if today is a protection day."
      >
        <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.02] p-3">
          <div>
            <p className="text-sm font-medium text-foreground">Protect capital today</p>
            <p className="text-xs text-muted-foreground">No trades. Celebrated like a win.</p>
          </div>
          <Switch
            checked={noTrade}
            onCheckedChange={(checked) => {
              setNoTrade(checked);
              form.setValue('isNoTradeDay', checked);
              if (checked) form.setValue('maxTrades', 0);
            }}
          />
        </div>
      </RitualStep>

      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
        Lock the plan
      </Button>
    </form>
  );
}

function RitualStep({
  icon,
  label,
  hint,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <GlassCard className="p-4">
      <div className="mb-3 flex items-center gap-2">
        <span className="text-muted-foreground">{icon}</span>
        <div>
          <p className="text-sm font-semibold text-foreground">{label}</p>
          <p className="text-[11px] text-muted-foreground">{hint}</p>
        </div>
      </div>
      {children}
    </GlassCard>
  );
}
