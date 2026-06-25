import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { annotationSaveSchema } from "@/lib/validators/chart";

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
    const screenshot = await prisma.screenshot.findFirst({
      where: { id: params.id, userId: session.user.id },
      select: { id: true, annotations: true, annotationsVersion: true },
    });
    if (!screenshot) {
      return NextResponse.json({ error: "Chart not found" }, { status: 404 });
    }
    return NextResponse.json({
      annotations: screenshot.annotations ?? null,
      annotationsVersion: screenshot.annotationsVersion,
    });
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
  const parsed = annotationSaveSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid annotation payload", issues: parsed.error.flatten() },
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
    const updated = await prisma.screenshot.update({
      where: { id: existing.id },
      data: {
        annotations:
          parsed.data.annotations === null
            ? undefined
            : (parsed.data.annotations as object),
        annotationsVersion: parsed.data.annotationsVersion ?? 1,
      },
      select: { id: true, annotations: true, annotationsVersion: true },
    });
    return NextResponse.json({
      annotations: updated.annotations,
      annotationsVersion: updated.annotationsVersion,
    });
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
    await prisma.screenshot.update({
      where: { id: existing.id },
      data: { annotations: undefined, annotationsVersion: 1 },
    });
    return NextResponse.json({ id: existing.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
