import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { getWrappedData } from "@/lib/queries/reports";
import { wrappedQuerySchema } from "@/lib/validators/reports";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const yearRaw = url.searchParams.get("year") ?? String(new Date().getFullYear() - 1);
  const parsed = wrappedQuerySchema.safeParse({ year: yearRaw });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid year", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const data = await getWrappedData(parsed.data.year);
    return NextResponse.json({ wrapped: data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
