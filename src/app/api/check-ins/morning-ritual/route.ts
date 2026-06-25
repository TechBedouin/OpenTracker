import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { morningCheckInSchema } from "@/lib/validators/mind";
import { recomputeEmotionalBaseline, persistMoodEntry } from "@/lib/mind/mood";

export const runtime = "nodejs";

const CHECK_IN_INCLUDE = {
  voiceNote: {
    select: {
      id: true,
      durationSec: true,
      audioUrl: true,
      transcript: true,
      toneScore: true,
      pitchVar: true,
      rateWPM: true,
      sentiment: true,
    },
  },
};

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const now = new Date();
  const checkIn = await prisma.checkIn.findFirst({
    where: {
      userId: session.user.id,
      type: "MORNING",
      createdAt: {
        gte: startOfDay(now),
        lte: endOfDay(now),
      },
    },
    orderBy: { createdAt: "desc" },
    include: CHECK_IN_INCLUDE,
  });
  return NextResponse.json({ checkIn });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = morningCheckInSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid morning check-in", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const now = new Date();
  const existing = await prisma.checkIn.findFirst({
    where: {
      userId: session.user.id,
      type: "MORNING",
      createdAt: {
        gte: startOfDay(now),
        lte: endOfDay(now),
      },
    },
  });
  try {
    const data = parsed.data;
    const checkIn = existing
      ? await prisma.checkIn.update({
          where: { id: existing.id },
          data: {
            sleepHours: data.sleepHours ?? null,
            sleepQuality: data.sleepQuality ?? null,
            mood: data.mood ?? null,
            energy: data.energy ?? null,
            confidence: data.confidence ?? null,
            intention: data.intention ?? null,
          },
          include: CHECK_IN_INCLUDE,
        })
      : await prisma.checkIn.create({
          data: {
            userId: session.user.id,
            type: "MORNING",
            sleepHours: data.sleepHours ?? null,
            sleepQuality: data.sleepQuality ?? null,
            mood: data.mood ?? null,
            energy: data.energy ?? null,
            confidence: data.confidence ?? null,
            intention: data.intention ?? null,
          },
          include: CHECK_IN_INCLUDE,
        });
    if (data.mood !== undefined && data.energy !== undefined) {
      await persistMoodEntry({
        userId: session.user.id,
        mood: data.mood,
        energy: data.energy,
        context: "morning",
        source: "morning_ritual",
      });
    }
    await recomputeEmotionalBaseline(session.user.id).catch(() => undefined);
    return NextResponse.json({ checkIn });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
