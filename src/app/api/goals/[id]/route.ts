import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { getGoal, updateGoalRecord, deleteGoalRecord } from '@/lib/queries/goals';
import { updateGoalSchema } from '@/lib/validators/goals';

export const runtime = 'nodejs';

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
  try {
    const goal = await getGoal(params.id);
    if (!goal) {
      return NextResponse.json({ error: 'Goal not found' }, { status: 404 });
    }
    return NextResponse.json({ goal });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = updateGoalSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid goal data', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    const goal = await updateGoalRecord(session.user.id, params.id, parsed.data);
    return NextResponse.json({ goal });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected error';
    if (message === 'Goal not found') {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
  try {
    await deleteGoalRecord(session.user.id, params.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected error';
    if (message === 'Goal not found') {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
