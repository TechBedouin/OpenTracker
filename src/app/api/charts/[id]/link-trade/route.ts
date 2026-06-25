import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { tradeLinkSchema } from "@/lib/validators/chart";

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
    const links = await prisma.tradeScreenshot.findMany({
      where: {
        screenshotId: params.id,
        trade: { userId: session.user.id },
      },
      orderBy: { order: "asc" },
      include: {
        trade: {
          select: {
            id: true,
            pair: true,
            direction: true,
            entryTime: true,
            pnl: true,
            pnlR: true,
            status: true,
          },
        },
      },
    });
    return NextResponse.json({ links });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = tradeLinkSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid link data", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const screenshot = await prisma.screenshot.findFirst({
      where: { id: params.id, userId: session.user.id },
      select: { id: true },
    });
    if (!screenshot) {
      return NextResponse.json({ error: "Chart not found" }, { status: 404 });
    }
    const trade = await prisma.trade.findFirst({
      where: { id: parsed.data.tradeId, userId: session.user.id },
      select: { id: true },
    });
    if (!trade) {
      return NextResponse.json({ error: "Trade not found" }, { status: 404 });
    }
    const existingCount = await prisma.tradeScreenshot.count({
      where: { tradeId: trade.id },
    });
    if (existingCount >= 5) {
      return NextResponse.json(
        { error: "Maximum 5 screenshots per trade" },
        { status: 409 }
      );
    }
    const link = await prisma.tradeScreenshot.upsert({
      where: {
        tradeId_screenshotId: {
          tradeId: trade.id,
          screenshotId: screenshot.id,
        },
      },
      update: {
        role: parsed.data.role,
        order: parsed.data.order ?? existingCount,
      },
      create: {
        tradeId: trade.id,
        screenshotId: screenshot.id,
        role: parsed.data.role,
        order: parsed.data.order ?? existingCount,
      },
    });
    return NextResponse.json({ link }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const tradeId = url.searchParams.get("tradeId");
  if (!tradeId) {
    return NextResponse.json({ error: "tradeId is required" }, { status: 400 });
  }
  try {
    const trade = await prisma.trade.findFirst({
      where: { id: tradeId, userId: session.user.id },
      select: { id: true },
    });
    if (!trade) {
      return NextResponse.json({ error: "Trade not found" }, { status: 404 });
    }
    const link = await prisma.tradeScreenshot.findUnique({
      where: {
        tradeId_screenshotId: {
          tradeId: trade.id,
          screenshotId: params.id,
        },
      },
      select: { id: true },
    });
    if (!link) {
      return NextResponse.json({ error: "Link not found" }, { status: 404 });
    }
    await prisma.tradeScreenshot.delete({ where: { id: link.id } });
    return NextResponse.json({ id: link.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
