import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { generateDevilsAdvocate } from "@/lib/coach/devils-advocate";
import { devilsAdvocateRequestSchema } from "@/lib/validators/coach";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = devilsAdvocateRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid proposal", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    const result = await generateDevilsAdvocate(session.user.id, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Bear failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
