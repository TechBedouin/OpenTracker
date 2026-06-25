import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { runForensics } from "@/lib/coach/behavioral-forensics";

export const runtime = "nodejs";
export const maxDuration = 60;

const schema = z.object({ tradeId: z.string().min(1).max(120) });

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid forensics request", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    const result = await runForensics(session.user.id, parsed.data.tradeId);
    if (!result) {
      return NextResponse.json({ error: "Trade not found" }, { status: 404 });
    }
    return NextResponse.json({ result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Forensics failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
