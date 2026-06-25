import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import {
  addScreenshotToTrade,
  listTradeScreenshots,
  removeTradeScreenshot,
} from "@/lib/queries/trades";
import { tradeScreenshotSchema } from "@/lib/validators/trade";

export const runtime = "nodejs";

interface RouteContext {
  params: { id: string };
}

export async function GET(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const screenshots = await listTradeScreenshots(params.id);
    return NextResponse.json({ screenshots });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    if (message === "Trade not found") {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = tradeScreenshotSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid screenshot data", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const link = await addScreenshotToTrade(params.id, {
      url: parsed.data.url,
      width: parsed.data.width,
      height: parsed.data.height,
      fileSize: parsed.data.fileSize,
      mimeType: parsed.data.mimeType,
      role: parsed.data.role,
      originalKey: parsed.data.originalKey ?? parsed.data.url,
    });
    return NextResponse.json({ screenshot: link }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    if (message === "Trade not found") {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    if (message.includes("Maximum 5")) {
      return NextResponse.json({ error: message }, { status: 409 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const screenshotId = url.searchParams.get("screenshotId");
  if (!screenshotId) {
    return NextResponse.json(
      { error: "screenshotId query parameter is required" },
      { status: 400 }
    );
  }
  try {
    const result = await removeTradeScreenshot(params.id, screenshotId);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    if (message.includes("not found")) {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
