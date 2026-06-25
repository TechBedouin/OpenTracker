import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { getHabitCorrelations } from '@/lib/queries/goals';

export const runtime = 'nodejs';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
  try {
    const correlations = await getHabitCorrelations();
    return NextResponse.json({ correlations });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
