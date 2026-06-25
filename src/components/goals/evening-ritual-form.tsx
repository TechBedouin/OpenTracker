'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/ui/glass';
import { Textarea } from '@/components/ui/textarea';
import { eveningRitualSchema, type EveningRitualInput } from '@/lib/validators/goals';
import { cn } from '@/lib/utils';

interface EveningRitualData {
  emotionScore: number | null;
  gratitude: string | null;
  tomorrowFocus: string | null;
}

interface EveningRitualFormProps {
  initial?: EveningRitualData | null;
  accountId?: string | null;
}

const EMOTION_LABELS: Record<number, string> = {
  1: 'Wrecked',
  2: 'Shaky',
  3: 'Off',
  4: 'Meh',
  5: 'Neutral',
  6: 'Okay',
  7: 'Solid',
  8: 'Sharp',
  9: 'Locked in',
  10: 'Flow',
};

export function EveningRitualForm({ initial, accountId = null }: EveningRitualFormProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);

  const form = useForm<EveningRitualInput>({
    resolver: zodResolver(eveningRitualSchema),
    defaultValues: {
      emotionScore: initial?.emotionScore ?? null,
      gratitude: initial?.gratitude ?? '',
      tomorrowFocus: initial?.tomorrowFocus ?? '',
      accountId,
    },
  });

  const emotion = form.watch('emotionScore');

  async function onSubmit(values: EveningRitualInput) {
    setSubmitting(true);
    try {
      const res = await fetch('/api/goals/ritual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, ritualType: 'EVENING' }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Failed to save reflection');
      }
      toast.success('Evening reflection logged. Rest well.');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unexpected error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
      <GlassCard className="p-4">
        <p className="text-sm font-semibold text-foreground">How did you feel today?</p>
        <p className="text-[11px] text-muted-foreground">Not how the market felt — how you felt.</p>
        <div className="mt-3 grid grid-cols-5 gap-1.5 sm:grid-cols-10">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => form.setValue('emotionScore', n)}
              className={cn(
                'flex h-10 items-center justify-center rounded-md border text-xs font-semibold transition-all',
                emotion === n
                  ? n <= 3
                    ? 'border-destructive/40 bg-destructive/15 text-destructive'
                    : n <= 6
                      ? 'border-warning/40 bg-warning/15 text-warning'
                      : 'border-success/40 bg-success/15 text-success'
                  : 'border-white/10 text-muted-foreground hover:border-white/20 hover:text-foreground',
              )}
            >
              {n}
            </button>
          ))}
        </div>
        {emotion ? (
          <p className="mt-2 text-xs text-muted-foreground">{EMOTION_LABELS[emotion]}</p>
        ) : null}
      </GlassCard>

      <GlassCard className="p-4">
        <p className="text-sm font-semibold text-foreground">One thing you&apos;re grateful for</p>
        <Textarea
          placeholder="Doesn't have to be trading-related..."
          maxLength={280}
          className="mt-2 resize-none"
          rows={2}
          {...form.register('gratitude')}
        />
      </GlassCard>

      <GlassCard className="p-4">
        <p className="text-sm font-semibold text-foreground">Tomorrow&apos;s one focus</p>
        <p className="text-[11px] text-muted-foreground">
          The single most important process action for tomorrow.
        </p>
        <Textarea
          placeholder="e.g. Wait for the London killzone, no FOMO entries."
          maxLength={280}
          className="mt-2 resize-none"
          rows={2}
          {...form.register('tomorrowFocus')}
        />
      </GlassCard>

      <Button type="submit" size="lg" variant="secondary" className="w-full" disabled={submitting}>
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
        Close the day
      </Button>
    </form>
  );
}
