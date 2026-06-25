import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { getProcessScore } from '@/lib/queries/goals';

export const runtime = 'nodejs';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
  try {
    const score = await getProcessScore();
    return NextResponse.json({ score });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
