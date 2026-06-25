import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { gradeTrade, type GradeResult } from "@/lib/coach/trade-grader";
import { gradeTradeRequestSchema } from "@/lib/validators/coach";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = gradeTradeRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid grade request", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const trade = await prisma.trade.findFirst({
    where: { id: parsed.data.tradeId, userId: session.user.id },
    include: {
      checkIn: true,
      setup: { select: { id: true, name: true, rules: { take: 5 } } },
    },
  });
  if (!trade) {
    return NextResponse.json({ error: "Trade not found" }, { status: 404 });
  }

  const pre = trade.checkIn && trade.checkIn.type === "PRE_TRADE" ? trade.checkIn : null;
  const post = trade.checkIn && trade.checkIn.type === "POST_TRADE" ? trade.checkIn : null;

  const result: GradeResult = gradeTrade({
    trade: {
      id: trade.id,
      pair: trade.pair,
      direction: trade.direction,
      setupId: trade.setupId,
      setupName: trade.setup?.name,
      riskPct: Number(trade.riskPct.toString()),
      rrPlanned: trade.rrPlanned ? Number(trade.rrPlanned.toString()) : null,
      pnlR: trade.pnlR ? Number(trade.pnlR.toString()) : null,
      confidenceEntry: trade.confidenceEntry,
      emotionEntry: trade.emotionEntry,
      preFlightPassed: trade.preFlightPassed,
      htfBias: trade.htfBias,
      whyITookThis: trade.whyITookThis,
      session: trade.session,
      entryTime: trade.entryTime,
    },
    checkIns: {
      pre: pre
        ? {
            mood: pre.mood,
            energy: pre.energy,
            fomo: pre.fomo,
            hesitation: pre.hesitation,
            dqs: pre.dqs,
            gutFeel: pre.gutFeel,
            confidence: pre.confidence,
          }
        : null,
      post: post
        ? {
            mood: post.mood,
            energy: post.energy,
            fomo: post.fomo,
            hesitation: post.hesitation,
            dqs: post.dqs,
            gutFeel: post.gutFeel,
            confidence: post.confidence,
          }
        : null,
    },
    setupRuleTexts: trade.setup?.rules.map((r) => r.humanText),
  });

  if (parsed.data.persist) {
    try {
      await prisma.tradeGrade.upsert({
        where: { tradeId: trade.id },
        update: {
          overallScore: result.overall,
          planScore: result.plan,
          rrScore: result.rr,
          emotionScore: result.emotion,
          executionScore: result.execution,
          rationale: parsed.data.rationale ?? result.rationale,
          deductions: result.deductions as unknown as object,
          strengths: result.strengths as unknown as object,
        },
        create: {
          userId: session.user.id,
          tradeId: trade.id,
          overallScore: result.overall,
          planScore: result.plan,
          rrScore: result.rr,
          emotionScore: result.emotion,
          executionScore: result.execution,
          rationale: parsed.data.rationale ?? result.rationale,
          deductions: result.deductions as unknown as object,
          strengths: result.strengths as unknown as object,
        },
      });
    } catch {
      // Continue even if persistence fails; the computed result is the deliverable.
    }
  }

  return NextResponse.json({ result, grade: { id: trade.id, ...result } });
}
