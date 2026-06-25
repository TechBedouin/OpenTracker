import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { logHabitCompletion } from '@/lib/queries/goals';
import { habitLogSchema } from '@/lib/validators/goals';

export const runtime = 'nodejs';

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = habitLogSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid habit log', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    const log = await logHabitCompletion(session.user.id, params.id, parsed.data);
    return NextResponse.json({ log }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected error';
    if (message === 'Goal not found') {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
