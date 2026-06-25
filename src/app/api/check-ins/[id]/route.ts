import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { updateCheckInSchema } from "@/lib/validators/mind";
import { recomputeEmotionalBaseline } from "@/lib/mind/mood";

export const runtime = "nodejs";

const CHECK_IN_INCLUDE = {
  voiceNote: {
    select: {
      id: true,
      durationSec: true,
      audioUrl: true,
      transcript: true,
      toneScore: true,
      pitchVar: true,
      rateWPM: true,
      sentiment: true,
    },
  },
};

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const checkIn = await prisma.checkIn.findFirst({
    where: { id: params.id, userId: session.user.id },
    include: CHECK_IN_INCLUDE,
  });
  if (!checkIn) {
    return NextResponse.json({ error: "Check-in not found" }, { status: 404 });
  }
  return NextResponse.json({ checkIn });
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = updateCheckInSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid check-in data", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const existing = await prisma.checkIn.findFirst({
    where: { id: params.id, userId: session.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Check-in not found" }, { status: 404 });
  }
  try {
    const checkIn = await prisma.checkIn.update({
      where: { id: params.id },
      data: {
        ...parsed.data,
      },
      include: CHECK_IN_INCLUDE,
    });
    await recomputeEmotionalBaseline(session.user.id).catch(() => undefined);
    return NextResponse.json({ checkIn });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const existing = await prisma.checkIn.findFirst({
    where: { id: params.id, userId: session.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Check-in not found" }, { status: 404 });
  }
  try {
    await prisma.checkIn.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
