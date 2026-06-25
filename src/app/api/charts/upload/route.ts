import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { chartUploadSchema } from "@/lib/validators/chart";
import { generateBlurhash, getMimeTypeFromDataUrl } from "@/lib/charts/image-utils";
import { stubDetectFromOcr, buildDetectionCreateInput } from "@/lib/charts/detect-patterns";
import { parseOcr, mergeParsedOcr } from "@/lib/charts/tradingview-ocr";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = chartUploadSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid upload data", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const data = parsed.data;
  const dataMime = getMimeTypeFromDataUrl(data.base64);
  if (!dataMime || !/^image\/(png|jpe?g|webp)$/i.test(dataMime)) {
    return NextResponse.json(
      { error: "Unsupported image format" },
      { status: 400 }
    );
  }

  try {
    const parsed_ocr = parseOcr(data.ocrText ?? "");
    const merged = mergeParsedOcr(parsed_ocr, {
      detectedPair: data.detectedPair ?? null,
      detectedTimeframe: data.detectedTimeframe ?? null,
      detectedSession: data.detectedSession ?? null,
    });
    const detections = stubDetectFromOcr(parsed_ocr.ocrText);
    const blurhash = generateBlurhash(data.width, data.height);

    const screenshot = await prisma.screenshot.create({
      data: {
        userId: session.user.id,
        originalKey: data.base64,
        thumbnailKey: data.base64,
        mediumKey: data.base64,
        blurhash,
        width: data.width,
        height: data.height,
        fileSize: data.fileSize,
        mimeType: data.mimeType,
        capturedAt: data.capturedAt ?? new Date(),
        timezone: data.timezone ?? null,
        ocrText: parsed_ocr.ocrText || null,
        detectedPair: merged.detectedPair,
        detectedTimeframe: merged.detectedTimeframe,
        detectedSession: merged.detectedSession,
        aiAnalyzed: detections.length > 0,
        aiAnalyzedAt: detections.length > 0 ? new Date() : null,
        aiModel: detections.length > 0 ? "stub-ocr-v1" : null,
        aiRawResponse: detections.length > 0
          ? ({ stubDetections: detections } as object)
          : undefined,
        notes: data.notes ?? null,
        isAplus: data.isAplus ?? false,
        tags: data.tagIds && data.tagIds.length > 0
          ? { connect: data.tagIds.map((id) => ({ id })) }
          : undefined,
      },
      select: { id: true },
    });

    if (detections.length > 0) {
      await prisma.patternDetection.createMany({
        data: buildDetectionCreateInput(detections, screenshot.id),
      });
    }

    return NextResponse.json(
      {
        screenshot: {
          id: screenshot.id,
          detectionsCount: detections.length,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
