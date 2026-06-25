import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { loadMoodTimeline } from "@/lib/mind/mood";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const days = Math.min(365, Math.max(7, Number(url.searchParams.get("days") ?? 90)));
  const timeline = await loadMoodTimeline(session.user.id, days);
  return NextResponse.json({ timeline });
}
