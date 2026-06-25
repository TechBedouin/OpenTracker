import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { chartUpdateSchema } from "@/lib/validators/chart";
import { getChart } from "@/lib/queries/charts";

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
    const chart = await getChart(params.id);
    if (!chart) {
      return NextResponse.json({ error: "Chart not found" }, { status: 404 });
    }
    return NextResponse.json({ chart });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = chartUpdateSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid chart data", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const existing = await prisma.screenshot.findFirst({
      where: { id: params.id, userId: session.user.id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Chart not found" }, { status: 404 });
    }
    const data: Record<string, unknown> = {};
    if (parsed.data.notes !== undefined) data.notes = parsed.data.notes;
    if (parsed.data.isAplus !== undefined) data.isAplus = parsed.data.isAplus;
    if (parsed.data.isArchived !== undefined) {
      data.isArchived = parsed.data.isArchived;
    }
    if (parsed.data.isTrashed !== undefined) {
      data.isTrashed = parsed.data.isTrashed;
      data.trashedAt = parsed.data.isTrashed ? new Date() : null;
    }
    if (parsed.data.capturedAt !== undefined) {
      data.capturedAt = parsed.data.capturedAt;
    }
    if (parsed.data.detectedPair !== undefined) {
      data.detectedPair = parsed.data.detectedPair;
    }
    if (parsed.data.detectedTimeframe !== undefined) {
      data.detectedTimeframe = parsed.data.detectedTimeframe;
    }
    if (parsed.data.detectedSession !== undefined) {
      data.detectedSession = parsed.data.detectedSession;
    }
    if (parsed.data.tagIds) {
      data.tags = {
        set: parsed.data.tagIds.map((id) => ({ id })),
      };
    }
    const chart = await prisma.screenshot.update({
      where: { id: existing.id },
      data: data as Prisma.ScreenshotUpdateInput,
    });
    return NextResponse.json({ chart });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const existing = await prisma.screenshot.findFirst({
      where: { id: params.id, userId: session.user.id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Chart not found" }, { status: 404 });
    }
    await prisma.screenshot.delete({ where: { id: existing.id } });
    return NextResponse.json({ id: existing.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import type { Prisma } from "@prisma/client";
