import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { listGoals, createGoalRecord } from '@/lib/queries/goals';
import { createGoalSchema, goalFiltersSchema, type GoalFilters } from '@/lib/validators/goals';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
  const url = new URL(request.url);
  const partial: Record<string, string> = {};
  const category = url.searchParams.get('category');
  const active = url.searchParams.get('active');
  const search = url.searchParams.get('search');
  if (category) partial.category = category;
  if (active) partial.active = active;
  if (search) partial.search = search;
  const parsed = goalFiltersSchema.safeParse(partial);
  const filters: GoalFilters = parsed.success ? parsed.data : {};
  try {
    const goals = await listGoals(filters);
    return NextResponse.json({ goals });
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
  const userId = session.user.id;
  const json = await request.json().catch(() => null);
  const parsed = createGoalSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid goal data', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    const goal = await createGoalRecord(userId, parsed.data);
    return NextResponse.json({ goal }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
