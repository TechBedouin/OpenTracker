import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { getAnalyticsOverview } from "@/lib/queries/analytics";
import { analyticsOverviewQuerySchema } from "@/lib/validators/analytics";

export const runtime = "nodejs";

function parseFilters(
  searchParams: URLSearchParams
): ReturnType<typeof analyticsOverviewQuerySchema.parse> {
  const obj: Record<string, string> = {};
  for (const [key, value] of searchParams.entries()) {
    obj[key] = value;
  }
  return analyticsOverviewQuerySchema.parse(obj);
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const parsed = parseFilters(url.searchParams);
  try {
    const overview = await getAnalyticsOverview(session.user.id, parsed);
    return NextResponse.json({ overview });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
