import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { getWeeklyReview, saveWeeklyReview } from '@/lib/queries/goals';
import { weeklyReviewSchema } from '@/lib/validators/goals';

export const runtime = 'nodejs';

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

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
  const url = new URL(request.url);
  const weekStart = url.searchParams.get('weekStartDate');
  try {
    const review = await getWeeklyReview(weekStart ? new Date(weekStart) : undefined);
    return NextResponse.json({ review });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const dayOfWeek = localDayOfWeek(session.user.timezone);
  if (dayOfWeek !== 0) {
    return NextResponse.json(
      {
        error: 'Weekly review is only available on Sundays (your local time). Come back then.',
      },
      { status: 409 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = weeklyReviewSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid weekly review', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    const review = await saveWeeklyReview(session.user.id, parsed.data);
    return NextResponse.json({ review }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
