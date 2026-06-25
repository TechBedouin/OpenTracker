import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  generateWeeklyReview,
  getCurrentWeekPeriod,
  buildWeeklyReviewMetrics,
} from "@/lib/coach/weekly-review";
import { saveReviewSchema, weeklyReviewRequestSchema } from "@/lib/validators/coach";

export const runtime = "nodejs";
export const maxDuration = 90;

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const periodParam = url.searchParams.get("period");
  const limitParam = url.searchParams.get("limit");
  const listParam = url.searchParams.get("list");
  if (listParam === "true") {
    const limit = Math.min(Math.max(Number(limitParam ?? 12), 1), 50);
    const reviews = await prisma.aIReview.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return NextResponse.json({ reviews });
  }
  const metrics = await buildWeeklyReviewMetrics(session.user.id, new Date());
  return NextResponse.json({
    period: periodParam ?? getCurrentWeekPeriod(),
    metrics,
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const isGenerate = url.searchParams.get("action") !== "save";
  if (isGenerate) {
    const json = await request.json().catch(() => ({}));
    const parsed = weeklyReviewRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid review request", issues: parsed.error.flatten() },
        { status: 400 },
      );
    }
    try {
      const result = await generateWeeklyReview(session.user.id, {
        persist: parsed.data.persist,
        period: parsed.data.period,
      });
      return NextResponse.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Review failed";
      return NextResponse.json({ error: message }, { status: 500 });
    }
  }

  const json = await request.json().catch(() => null);
  const parsed = saveReviewSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid review save", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    const saved = await prisma.aIReview.create({
      data: {
        userId: session.user.id,
        period: parsed.data.period,
        type: parsed.data.type,
        content: parsed.data.content,
        focusAreas: parsed.data.focusAreas as unknown as object,
        metrics: parsed.data.metrics as unknown as object,
      },
    });
    return NextResponse.json({ review: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Save failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
