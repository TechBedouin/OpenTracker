import { NextResponse } from 'next/server';
import { z } from 'zod';

import { auth } from '@/lib/auth';
import { getTodayRitual, saveMorningRitual, saveEveningRitual } from '@/lib/queries/goals';
import { morningRitualSchema, eveningRitualSchema } from '@/lib/validators/goals';

export const runtime = 'nodejs';

const ritualDispatchSchema = z.object({
  ritualType: z.enum(['MORNING', 'EVENING']),
});

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
  const url = new URL(request.url);
  const accountId = url.searchParams.get('accountId');
  try {
    const ritual = await getTodayRitual(accountId);
    return NextResponse.json({ ritual });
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
  const dispatch = ritualDispatchSchema.safeParse({
    ritualType: json?.ritualType,
  });
  if (!dispatch.success) {
    return NextResponse.json({ error: 'ritualType must be MORNING or EVENING' }, { status: 400 });
  }

  try {
    if (dispatch.data.ritualType === 'MORNING') {
      const parsed = morningRitualSchema.safeParse(json);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Invalid morning ritual', issues: parsed.error.flatten() },
          { status: 400 },
        );
      }
      const ritual = await saveMorningRitual(session.user.id, parsed.data);
      return NextResponse.json({ ritual }, { status: 201 });
    }

    const parsed = eveningRitualSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid evening ritual', issues: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const ritual = await saveEveningRitual(session.user.id, parsed.data);
    return NextResponse.json({ ritual }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
