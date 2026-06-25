'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Loader2, NotebookPen, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/ui/glass';
import { Textarea } from '@/components/ui/textarea';
import { weeklyReviewSchema, type WeeklyReviewInput } from '@/lib/validators/goals';

interface WeeklyReviewData {
  wentWell: string | null;
  brokeProcess: string | null;
  adjustment: string | null;
  gratitude: string | null;
  weekRating: number | null;
}

interface WeeklyReviewFormProps {
  initial?: WeeklyReviewData | null;
  recentCount?: number;
}

const QUESTIONS = [
  {
    name: 'wentWell' as const,
    label: 'What did I do well?',
    placeholder: 'Process wins only — not P&L. e.g. I waited for the killzone every trade.',
  },
  {
    name: 'brokeProcess' as const,
    label: 'What broke my process?',
    placeholder: 'Be honest. e.g. I revenge-traded after the 10am loss.',
  },
  {
    name: 'adjustment' as const,
    label: 'What is one adjustment?',
    placeholder: 'One thing, not ten. e.g. 60-minute cool-down after any loss.',
  },
  {
    name: 'gratitude' as const,
    label: 'Gratitude?',
    placeholder: "Something you're thankful for this week.",
  },
];

export function WeeklyReviewForm({ initial, recentCount = 0 }: WeeklyReviewFormProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [done, setDone] = React.useState(Boolean(initial?.weekRating));

  const form = useForm<WeeklyReviewInput>({
    resolver: zodResolver(weeklyReviewSchema),
    defaultValues: {
      wentWell: initial?.wentWell ?? '',
      brokeProcess: initial?.brokeProcess ?? '',
      adjustment: initial?.adjustment ?? '',
      gratitude: initial?.gratitude ?? '',
      weekRating: initial?.weekRating ?? null,
    },
  });

  const rating = form.watch('weekRating');

  async function onSubmit(values: WeeklyReviewInput) {
    setSubmitting(true);
    try {
      const res = await fetch('/api/goals/weekly-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        if (res.status === 409) {
          toast.error(body?.error ?? 'Weekly review is only available on Sundays.');
          return;
        }
        throw new Error(body?.error ?? 'Failed to save review');
      }
      setDone(true);
      toast.success('Weekly review logged. Process over P&L.');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unexpected error');
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <GlassCard glow="emerald" className="p-6 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-success/30 bg-success/15">
          <Check className="h-7 w-7 text-success" />
        </div>
        <h3 className="text-lg font-semibold text-foreground">Weekly review logged</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {recentCount}-week streak: <span className="text-success">✓</span>
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-4"
          onClick={() => setDone(false)}
        >
          Edit this week&apos;s review
        </Button>
      </GlassCard>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
      <div className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-zinc-950/40 px-3 py-2 text-xs text-muted-foreground">
        <Sparkles className="h-3.5 w-3.5 text-primary" />
        Sunday review · 5 questions · 10 minutes · auto-saved
      </div>

      {QUESTIONS.map((q) => (
        <ReviewField
          key={q.name}
          label={q.label}
          placeholder={q.placeholder}
          value={form.watch(q.name) ?? ''}
          register={form.register(q.name)}
        />
      ))}

      <GlassCard className="p-4">
        <p className="text-sm font-semibold text-foreground">Rate your week 1–10</p>
        <p className="text-[11px] text-muted-foreground">Rate the process, not the profit.</p>
        <div className="mt-3 grid grid-cols-10 gap-1.5">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => form.setValue('weekRating', n)}
              className={cn(
                'flex h-9 items-center justify-center rounded-md border text-xs font-semibold transition-all',
                rating === n
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'border-white/10 text-muted-foreground hover:border-white/20 hover:text-foreground',
              )}
            >
              {n}
            </button>
          ))}
        </div>
      </GlassCard>

      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <NotebookPen className="h-4 w-4" />
        )}
        Log weekly review
      </Button>
    </form>
  );
}

function ReviewField({
  label,
  placeholder,
  value,
  register,
}: {
  label: string;
  placeholder: string;
  value: string;
  register: ReturnType<ReturnType<typeof useForm<WeeklyReviewInput>>['register']>;
}) {
  const remaining = 200 - (value?.length ?? 0);
  return (
    <GlassCard className="p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">{label}</p>
        <span
          className={cn(
            'text-[10px] tabular-nums',
            remaining < 20 ? 'text-warning' : 'text-muted-foreground',
          )}
        >
          {remaining}
        </span>
      </div>
      <Textarea
        placeholder={placeholder}
        maxLength={200}
        className="mt-2 resize-none"
        rows={2}
        {...register}
      />
    </GlassCard>
  );
}
