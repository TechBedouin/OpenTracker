'use client';

import Link from 'next/link';
import { AlertTriangle, ArrowRight } from 'lucide-react';

import { cn } from '@/lib/utils';

interface AntiGoalBannerProps {
  count: number;
  threshold?: number;
  className?: string;
}

export function AntiGoalBanner({ count, threshold = 3, className }: AntiGoalBannerProps) {
  if (count < threshold) return null;

  return (
    <Link
      href="/goals/ritual"
      className={cn(
        'group block rounded-2xl border border-destructive/30 bg-destructive/[0.08] p-4 transition-all hover:border-destructive/50 hover:bg-destructive/[0.12]',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/15">
          <span
            className="absolute inset-0 rounded-xl bg-destructive/20 animate-ping [animation-duration:2.5s]"
            aria-hidden
          />
          <AlertTriangle className="h-5 w-5 text-destructive" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-destructive">
            Reset week. Your process slipped.
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {count} rule violations this week. Tap to focus on the daily ritual — skip the P&amp;L
            for 48 hours.
          </p>
        </div>
        <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-destructive transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
}
