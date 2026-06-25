import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { getTradeStats } from "@/lib/queries/trades";
import { tradeStatsQuerySchema } from "@/lib/validators/trade";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const params: Record<string, string> = {};
  for (const [key, value] of url.searchParams.entries()) {
    params[key] = value;
  }
  const parsed = tradeStatsQuerySchema.safeParse(params);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid stats query", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const stats = await getTradeStats(parsed.data);
    return NextResponse.json({ stats });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
