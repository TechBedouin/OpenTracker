import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listConversations } from "@/lib/queries/coach";
import { createConversationSchema } from "@/lib/validators/coach";

export const runtime = "nodejs";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const conversations = await listConversations();
    return NextResponse.json({ conversations });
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
  const parsed = createConversationSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid conversation payload", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    const data: Prisma.ConversationUncheckedCreateInput = {
      userId: session.user.id,
      title: parsed.data.title?.trim() || (parsed.data.seedPrompt ? parsed.data.seedPrompt.slice(0, 60) : "New conversation"),
      tone: parsed.data.tone,
      mode: parsed.data.mode,
      pinned: parsed.data.pinned,
    };
    const conversation = await prisma.conversation.create({
      data,
    });
    if (parsed.data.seedPrompt) {
      await prisma.chatMessage.create({
        data: {
          conversationId: conversation.id,
          role: "USER",
          content: parsed.data.seedPrompt,
        },
      });
    }
    return NextResponse.json({ conversation });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
