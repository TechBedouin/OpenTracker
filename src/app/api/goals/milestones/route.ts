import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { getMilestones, tryUnlockMilestone } from '@/lib/queries/goals';
import { unlockMilestoneSchema } from '@/lib/validators/goals';

export const runtime = 'nodejs';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
  try {
    const milestones = await getMilestones();
    return NextResponse.json({ milestones });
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
  const json = await request.json().catch(() => null);
  const parsed = unlockMilestoneSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    const result = await tryUnlockMilestone(session.user.id, parsed.data.milestoneId);
    return NextResponse.json({ result }, { status: result.unlocked ? 200 : 422 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected error';
    if (message === 'Milestone not found') {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
