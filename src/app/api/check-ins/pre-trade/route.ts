import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { preTradeCheckInSchema } from "@/lib/validators/mind";
import { calculateDQSBreakdown } from "@/lib/mind/dqs";
import { persistMoodEntry } from "@/lib/mind/mood";
import {
  detectAllBehavioralPatterns,
  persistBehavioralPatterns,
} from "@/lib/mind/behavioral-patterns";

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

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = preTradeCheckInSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid pre-trade check-in", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const data = parsed.data;
  if (data.mood === undefined || data.gutFeel === undefined) {
    return NextResponse.json(
      { error: "Mood and gut feel are required" },
      { status: 400 }
    );
  }
  try {
    const breakdown = calculateDQSBreakdown({
      hesitationMs: data.hesitationMs ?? 0,
      voiceToneScore: 0.5,
      fomo: data.fomo,
      regretScore: 0,
      sleepHours: 6,
    });
    const checkIn = await prisma.checkIn.create({
      data: {
        userId: session.user.id,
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
    await persistMoodEntry({
      userId: session.user.id,
      mood: data.mood,
      energy: data.confidence ?? 5,
      context: "pre_trade",
      source: "pre_trade_modal",
    });
    const patterns = await detectAllBehavioralPatterns(session.user.id);
    if (patterns.length > 0) {
      await persistBehavioralPatterns(session.user.id, patterns);
    }
    return NextResponse.json({ checkIn, dqs: breakdown.total });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
