import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { getChartStats, listRecentUploads, listAplusCharts } from "@/lib/queries/charts";

export const runtime = "nodejs";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const [stats, recent, aplus] = await Promise.all([
      getChartStats(),
      listRecentUploads(8),
      listAplusCharts(8),
    ]);
    return NextResponse.json({ stats, recent, aplus });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
