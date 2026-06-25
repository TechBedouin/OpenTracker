import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { evaluateTilt } from "@/lib/mind/tilt-detector";
import { persistBehavioralPatterns, detectAllBehavioralPatterns } from "@/lib/mind/behavioral-patterns";

export const runtime = "nodejs";

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const [result, patterns] = await Promise.all([
      evaluateTilt({ userId: session.user.id }),
      detectAllBehavioralPatterns(session.user.id),
    ]);
    if (patterns.length > 0) {
      await persistBehavioralPatterns(session.user.id, patterns);
    }
      if (result.intervention.tier >= 2) {
      await prisma.behavioralPattern.create({
        data: {
          userId: session.user.id,
          type: "TILT",
          severity: result.intervention.tier,
          message: result.intervention.message,
          evidence: {
            signals: result.signals as unknown as object,
            intervention: result.intervention as unknown as object,
          },
        },
      });
    }
    return NextResponse.json({
      signals: result.signals,
      intervention: result.intervention,
      patterns,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
