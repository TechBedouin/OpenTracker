import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { stubDetectFromOcr, buildDetectionCreateInput } from "@/lib/charts/detect-patterns";

export const runtime = "nodejs";

const analyzeSchema = z.object({
  screenshotId: z.string().min(1),
  ocrText: z.string().max(8000).optional().nullable(),
  force: z.boolean().optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = analyzeSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const { screenshotId, ocrText, force } = parsed.data;
  try {
    const existing = await prisma.screenshot.findFirst({
      where: { id: screenshotId, userId: session.user.id },
      select: { id: true, ocrText: true, aiAnalyzed: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Chart not found" }, { status: 404 });
    }
    if (existing.aiAnalyzed && !force) {
      const existing_ = await prisma.patternDetection.findMany({
        where: { screenshotId },
        orderBy: { confidence: "desc" },
      });
      return NextResponse.json({
        screenshotId,
        alreadyAnalyzed: true,
        detections: existing_,
      });
    }
    const text = (ocrText ?? existing.ocrText ?? "").trim();
    const detections = stubDetectFromOcr(text);
    await prisma.patternDetection.deleteMany({ where: { screenshotId } });
    if (detections.length > 0) {
      await prisma.patternDetection.createMany({
        data: buildDetectionCreateInput(detections, screenshotId),
      });
    }
    await prisma.screenshot.update({
      where: { id: screenshotId },
      data: {
        aiAnalyzed: true,
        aiAnalyzedAt: new Date(),
        aiModel: "stub-ocr-v1",
        aiRawResponse:
          detections.length > 0
            ? ({ stubDetections: detections } as object)
            : undefined,
        ocrText: text || null,
      },
    });
    const created = await prisma.patternDetection.findMany({
      where: { screenshotId },
      orderBy: { confidence: "desc" },
    });
    return NextResponse.json({
      screenshotId,
      alreadyAnalyzed: false,
      detections: created,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
