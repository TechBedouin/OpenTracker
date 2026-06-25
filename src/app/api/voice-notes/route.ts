import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { voiceNoteCreateSchema } from "@/lib/validators/mind";
import { env } from "@/lib/env";

export const runtime = "nodejs";

function buildAudioUrl(fileName: string): string {
  if (env.R2_PUBLIC_URL) {
    return `${env.R2_PUBLIC_URL.replace(/\/$/, "")}/voice-notes/${fileName}`;
  }
  return `/uploads/voice-notes/${fileName}`;
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const voiceNotes = await prisma.voiceNote.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return NextResponse.json({ voiceNotes });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const contentType = request.headers.get("content-type") ?? "";
  let data: {
    audio?: File | Blob;
    durationSec: number;
    transcript?: string;
    toneScore?: number;
    pitchVar?: number;
    rateWPM?: number;
    sentiment?: string;
    audioUrl?: string;
  };

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const file = form.get("audio");
    const audio = file instanceof Blob ? file : undefined;
    data = {
      audio,
      durationSec: Number(form.get("durationSec") ?? 0),
      transcript: form.get("transcript")?.toString(),
      toneScore: form.get("toneScore") ? Number(form.get("toneScore")) : undefined,
      pitchVar: form.get("pitchVar") ? Number(form.get("pitchVar")) : undefined,
      rateWPM: form.get("rateWPM") ? Number(form.get("rateWPM")) : undefined,
      sentiment: form.get("sentiment")?.toString(),
    };
  } else {
    const json = await request.json().catch(() => null);
    const parsed = voiceNoteCreateSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid voice note data", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }
    data = {
      durationSec: parsed.data.durationSec,
      transcript: parsed.data.transcript,
      toneScore: parsed.data.toneScore,
      pitchVar: parsed.data.pitchVar,
      rateWPM: parsed.data.rateWPM,
      sentiment: parsed.data.sentiment,
      audioUrl: parsed.data.audioUrl,
    };
  }

  if (!data.durationSec || data.durationSec <= 0) {
    return NextResponse.json({ error: "Duration is required" }, { status: 400 });
  }
  if (data.durationSec > 600) {
    return NextResponse.json(
      { error: "Voice notes cannot exceed 10 minutes" },
      { status: 400 }
    );
  }

  const fileName = `${session.user.id}-${Date.now()}.webm`;
  const audioUrl = data.audioUrl ?? buildAudioUrl(fileName);

  try {
    const voiceNote = await prisma.voiceNote.create({
      data: {
        userId: session.user.id,
        audioUrl,
        durationSec: Math.round(data.durationSec),
        transcript: data.transcript?.slice(0, 20_000),
        toneScore: data.toneScore,
        pitchVar: data.pitchVar,
        rateWPM: data.rateWPM,
        sentiment: data.sentiment?.slice(0, 40),
      },
    });
    return NextResponse.json({ voiceNote }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
