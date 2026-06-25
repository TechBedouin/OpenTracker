import { CalendarDays, NotebookPen } from 'lucide-react';

import { auth } from '@/lib/auth';
import { GlassCard } from '@/components/ui/glass';
import { Badge } from '@/components/ui/badge';
import { WeeklyReviewForm } from '@/components/goals/weekly-review-form';
import { getWeeklyReview } from '@/lib/queries/goals';

export const dynamic = 'force-dynamic';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function localDayOfWeek(timezone?: string | null): number {
  const tz = timezone || 'UTC';
  try {
    const weekday = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      timeZone: tz,
    }).format(new Date());
    return WEEKDAYS.indexOf(weekday);
  } catch {
    return new Date().getUTCDay();
  }
}

export default async function WeeklyReviewPage() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const review = await getWeeklyReview();
  const isSunday = localDayOfWeek(session.user.timezone) === 0;
  const recentCount = review.recent.filter((r) => r.weekRating !== null).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5" />
            Weekly review
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Five questions. Ten minutes.
          </h1>
          <p className="text-sm text-muted-foreground">
            The compounding happens in the review, not the chart. Sundays only.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_300px]">
        <div className="space-y-3">
          {!isSunday ? (
            <GlassCard className="border-warning/20 p-4">
              <p className="text-sm font-medium text-warning">
                Weekly review opens on Sundays (your local time).
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                You can read past reviews now. Come back Sunday to log this week&apos;s.
              </p>
            </GlassCard>
          ) : null}
          <WeeklyReviewForm initial={review.current} recentCount={recentCount} />
        </div>

        <aside className="space-y-3">
          <GlassCard className="p-5">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <NotebookPen className="h-3.5 w-3.5" />
              Review history
            </p>
            {review.recent.length === 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">
                No reviews yet. Your first Sunday starts the streak.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {review.recent.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-lg border border-white/[0.05] bg-zinc-950/40 px-3 py-2"
                  >
                    <span className="text-xs text-foreground">
                      {new Date(r.weekStartDate).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        timeZone: 'UTC',
                      })}
                    </span>
                    {r.weekRating !== null ? (
                      <Badge variant="grade-a" size="sm">
                        {r.weekRating}/10
                      </Badge>
                    ) : (
                      <Badge variant="outline" size="sm">
                        unrated
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </aside>
      </div>
    </div>
  );
}
