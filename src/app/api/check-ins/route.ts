import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  createCheckInSchema,
  checkInFiltersSchema,
  type CreateCheckIn,
} from "@/lib/validators/mind";
import { recomputeEmotionalBaseline, persistMoodEntry } from "@/lib/mind/mood";
import { calculateDQSBreakdown } from "@/lib/mind/dqs";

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

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const params: Record<string, string> = {};
  for (const [key, value] of url.searchParams.entries()) {
    params[key] = value;
  }
  const parsed = checkInFiltersSchema.safeParse(params);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid filters", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const data = parsed.data;
  const checkIns = await prisma.checkIn.findMany({
    where: {
      userId: session.user.id,
      ...(data.type ? { type: data.type } : {}),
      ...(data.from || data.to
        ? {
            createdAt: {
              ...(data.from ? { gte: data.from } : {}),
              ...(data.to ? { lte: data.to } : {}),
            },
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: data.take ?? 50,
    skip: data.skip ?? 0,
    include: CHECK_IN_INCLUDE,
  });
  return NextResponse.json({ checkIns });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = createCheckInSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid check-in data", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const checkIn = await persistCheckIn({
      userId: session.user.id,
      data: parsed.data,
    });
    return NextResponse.json({ checkIn }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function persistCheckIn({
  userId,
  data,
}: {
  userId: string;
  data: CreateCheckIn;
}) {
  if (data.type === "MORNING") {
    const checkIn = await prisma.checkIn.create({
      data: {
        userId,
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
        userId,
        mood: data.mood,
        energy: data.energy,
        context: "morning",
        source: "morning_ritual",
      });
    }
    await recomputeEmotionalBaseline(userId).catch(() => undefined);
    return checkIn;
  }

  if (data.type === "PRE_TRADE") {
    const breakdown = calculateDQSBreakdown({
      hesitationMs: data.hesitationMs ?? 0,
      voiceToneScore: 0.5,
      fomo: data.fomo,
      regretScore: 0,
      sleepHours: 6,
    });
    const checkIn = await prisma.checkIn.create({
      data: {
        userId,
        type: "PRE_TRADE",
        tradeId: data.tradeId ?? null,
        mood: data.mood,
        gutFeel: data.gutFeel,
        confidence: data.confidence ?? null,
        fomo: data.fomo,
        hesitation: data.hesitation,
        hesitationMs: data.hesitationMs ?? null,
        intention: data.intention ?? null,
        dqs: breakdown.total,
      },
      include: CHECK_IN_INCLUDE,
    });
    if (data.mood) {
      await persistMoodEntry({
        userId,
        mood: data.mood,
        energy: data.confidence ?? 5,
        context: "pre_trade",
        source: "pre_trade_modal",
      });
    }
    return checkIn;
  }

  const checkIn = await prisma.checkIn.create({
    data: {
      userId,
      type: "POST_TRADE",
      tradeId: data.tradeId ?? null,
      satisfaction: data.satisfaction ?? null,
      regret: data.regret ?? null,
      relief: data.relief ?? null,
      frustration: data.frustration ?? null,
      lesson: data.lesson ?? null,
      dqs: data.dqs ?? null,
      voiceNoteId: data.voiceNoteId ?? null,
    },
    include: CHECK_IN_INCLUDE,
  });
  return checkIn;
}
