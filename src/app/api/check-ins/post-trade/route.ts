import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { postTradeCheckInSchema } from "@/lib/validators/mind";
import { calculateDQSBreakdown } from "@/lib/mind/dqs";
import { recomputeEmotionalBaseline, persistMoodEntry } from "@/lib/mind/mood";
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
  const parsed = postTradeCheckInSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid post-trade check-in", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const data = parsed.data;
  try {
    const breakdown = calculateDQSBreakdown({
      hesitationMs: 0,
      voiceToneScore: 0.5,
      fomo: false,
      regretScore: data.regret ?? 0,
      sleepHours: 6,
    });
    const checkIn = await prisma.checkIn.create({
      data: {
        userId: session.user.id,
        type: "POST_TRADE",
        tradeId: data.tradeId ?? null,
        satisfaction: data.satisfaction ?? null,
        regret: data.regret ?? null,
        relief: data.relief ?? null,
        frustration: data.frustration ?? null,
        lesson: data.lesson ?? null,
        dqs: breakdown.total,
        voiceNoteId: data.voiceNoteId ?? null,
      },
      include: CHECK_IN_INCLUDE,
    });
    if (data.satisfaction !== undefined) {
      const mood = Math.max(1, 10 - (data.regret ?? 0));
      const energy = Math.max(1, (data.satisfaction ?? 5));
      await persistMoodEntry({
        userId: session.user.id,
        mood,
        energy,
        context: "post_trade",
        source: "post_trade_modal",
      });
    }
    const patterns = await detectAllBehavioralPatterns(session.user.id);
    if (patterns.length > 0) {
      await persistBehavioralPatterns(session.user.id, patterns);
    }
    await recomputeEmotionalBaseline(session.user.id).catch(() => undefined);
    return NextResponse.json({ checkIn, dqs: breakdown.total });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
