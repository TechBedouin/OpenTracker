import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getQuizPool } from "@/lib/queries/charts";
import { quizAttemptSchema, quizRequestSchema } from "@/lib/validators/chart";

export const runtime = "nodejs";

const startQuizSchema = z.object({
  type: z.enum(["BOS_VS_CHOCH", "FVG_DETECT", "OB_DETECT", "BIAS"]),
  totalQuestions: z.number().int().min(1).max(20).default(10),
  start: z.boolean().optional(),
  sessionId: z.string().min(1).optional(),
  attempt: quizAttemptSchema.optional(),
});

function pickQuestionType(detections: Array<{ type: string }>): {
  question: string;
  options: string[];
  correct: string;
} {
  const types = detections.map((d) => d.type);
  const hasBos = types.includes("BOS");
  const hasChoch = types.includes("CHOCH");
  if (hasBos || hasChoch) {
    const correct = hasBos ? "BOS" : "CHOCH";
    const wrong = hasBos ? "CHOCH" : "BOS";
    const choices = [correct, wrong, "FVG", "OB"];
    return {
      question: "What market structure event is visible on this chart?",
      options: choices,
      correct,
    };
  }
  if (types.includes("FVG")) {
    return {
      question: "What pattern is present?",
      options: ["FVG", "OB", "BOS", "CHoCH"],
      correct: "FVG",
    };
  }
  if (types.includes("ORDER_BLOCK")) {
    return {
      question: "What pattern is present?",
      options: ["Order Block", "FVG", "BOS", "CHoCH"],
      correct: "Order Block",
    };
  }
  return {
    question: "What is the dominant pattern?",
    options: ["BOS", "CHoCH", "FVG", "OB"],
    correct: types[0] ?? "BOS",
  };
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const parsedType = quizRequestSchema.safeParse({
    type: url.searchParams.get("type") ?? "BOS_VS_CHOCH",
    sessionId: url.searchParams.get("sessionId") ?? undefined,
  });
  if (!parsedType.success) {
    return NextResponse.json(
      { error: "Invalid request", issues: parsedType.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const pool = await getQuizPool(50);
    if (pool.length === 0) {
      return NextResponse.json({
        question: null,
        message: "No analyzed charts available. Upload charts to start a quiz.",
      });
    }
    const idx = Math.floor(Math.random() * pool.length);
    const chart = pool[idx]!;
    const q = pickQuestionType(chart.detections);
    return NextResponse.json({
      screenshotId: chart.id,
      question: q.question,
      options: q.options,
      correctAnswer: q.correct,
      sessionId: parsedType.data.sessionId ?? null,
      width: chart.width,
      height: chart.height,
      originalKey: chart.originalKey,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = startQuizSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const data = parsed.data;

  if (data.attempt) {
    try {
      const quizSession = await prisma.quizSession.findFirst({
        where: { id: data.attempt.sessionId, userId: session.user.id },
        select: { id: true },
      });
      if (!quizSession) {
        return NextResponse.json(
          { error: "Quiz session not found" },
          { status: 404 }
        );
      }
      const chart = await prisma.screenshot.findFirst({
        where: { id: data.attempt.screenshotId, userId: session.user.id },
        select: { id: true },
      });
      if (!chart) {
        return NextResponse.json(
          { error: "Chart not found" },
          { status: 404 }
        );
      }
      const attempt = await prisma.quizAttempt.create({
        data: {
          sessionId: quizSession.id,
          screenshotId: chart.id,
          questionType: data.attempt.questionType,
          userAnswer: data.attempt.userAnswer,
          correctAnswer: data.attempt.correctAnswer,
          isCorrect: data.attempt.isCorrect,
          responseMs: data.attempt.responseMs,
        },
        select: { id: true, isCorrect: true },
      });
      if (data.attempt.isCorrect) {
        await prisma.quizSession.update({
          where: { id: quizSession.id },
          data: { correctCount: { increment: 1 } },
        });
      }
      const aggregate = await prisma.quizAttempt.groupBy({
        by: ["isCorrect"],
        where: { sessionId: quizSession.id },
        _count: { _all: true },
      });
      const total = aggregate.reduce((acc, row) => acc + row._count._all, 0);
      const completed = total >= data.totalQuestions;
      if (completed) {
        await prisma.quizSession.update({
          where: { id: quizSession.id },
          data: { completedAt: new Date() },
        });
      }
      return NextResponse.json({ attempt, total, completed }, { status: 201 });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unexpected error";
      return NextResponse.json({ error: message }, { status: 500 });
    }
  }

  try {
    const created = await prisma.quizSession.create({
      data: {
        userId: session.user.id,
        totalQuestions: data.totalQuestions,
        categories: [data.type] as object,
      },
      select: { id: true, totalQuestions: true, startedAt: true },
    });
    return NextResponse.json({ session: created }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
