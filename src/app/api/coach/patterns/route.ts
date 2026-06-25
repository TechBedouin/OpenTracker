import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { detectPatterns } from "@/lib/coach/pattern-detector";
import { listAIPatterns } from "@/lib/queries/coach";
import { patternsQuerySchema } from "@/lib/validators/coach";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const onlyStored = url.searchParams.get("stored") === "true";
  if (onlyStored) {
    const patterns = await listAIPatterns(40);
    return NextResponse.json({ patterns });
  }
  try {
    const result = await detectPatterns(session.user.id, { persist: false });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Pattern detection failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => ({}));
  const parsed = patternsQuerySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid patterns query", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    const result = await detectPatterns(session.user.id, {
      minConfidence: parsed.data.minConfidence,
      persist: parsed.data.persist,
    });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Pattern detection failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
