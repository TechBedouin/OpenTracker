import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { submitChecklist } from "@/lib/queries/playbook";
import { checklistResponseSchema } from "@/lib/validators/playbook";
import { evaluateChecklist } from "@/lib/playbook/checklist";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const userId = session.user.id;
  const json = await request.json().catch(() => null);
  const parsed = checklistResponseSchema.safeParse({
    ...(json as Record<string, unknown> | null),
    setupId: params.id,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid checklist response", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const items = await prisma.checklistItem.findMany({
      where: { setupId: params.id },
      orderBy: { order: "asc" },
    });
    const evaluation = evaluateChecklist({
      items,
      responses: parsed.data.responses,
    });

    const submission = await submitChecklist({
      setupId: params.id,
      versionId: parsed.data.versionId,
      responses: parsed.data.responses,
      devilsAdvocate: parsed.data.devilsAdvocate,
      totalWeight: evaluation.totalWeight,
      passedWeight: evaluation.passedWeight,
      score: evaluation.score,
      violations: evaluation.violations,
    });

    const trade = await prisma.trade.findFirst({
      where: { id: parsed.data.tradeId, userId },
      select: { id: true },
    });
    if (trade) {
      await prisma.adherenceRecord.upsert({
        where: { tradeId: trade.id },
        create: {
          tradeId: trade.id,
          setupId: params.id,
          versionId: submission.versionId,
          totalWeight: submission.totalWeight,
          passedWeight: submission.passedWeight,
          score: submission.score,
          violations: submission.violations as never,
          devilsAdvocate: submission.devilsAdvocate as never,
        },
        update: {
          setupId: params.id,
          versionId: submission.versionId,
          totalWeight: submission.totalWeight,
          passedWeight: submission.passedWeight,
          score: submission.score,
          violations: submission.violations as never,
          devilsAdvocate: submission.devilsAdvocate as never,
        },
      });
    }

    return NextResponse.json({
      score: evaluation.score,
      totalWeight: evaluation.totalWeight,
      passedWeight: evaluation.passedWeight,
      violations: evaluation.violations,
      breakdown: evaluation.breakdown,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    if (message === "Setup not found" || message === "No setup version available") {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
