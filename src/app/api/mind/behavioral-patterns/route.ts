import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PATTERN_LABELS } from "@/lib/mind/behavioral-patterns";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") ?? 12)));
  const onlyUnack = url.searchParams.get("unack") === "1";
  const patterns = await prisma.behavioralPattern.findMany({
    where: {
      userId: session.user.id,
      ...(onlyUnack ? { acknowledgedAt: null } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return NextResponse.json({
    patterns: patterns.map((p) => ({
      ...p,
      label: PATTERN_LABELS[p.type] ?? p.type,
    })),
  });
}
