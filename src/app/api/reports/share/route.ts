import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import {
  enablePublicWrapped,
  shareReport,
} from "@/lib/queries/reports";
import {
  shareReportSchema,
  wrappedShareSchema,
} from "@/lib/validators/reports";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  if (!json || typeof json !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const body = json as Record<string, unknown>;

  if (body.mode === "wrapped") {
    const parsed = wrappedShareSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid share config", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }
    try {
      const result = await enablePublicWrapped(parsed.data);
      return NextResponse.json(result, { status: 201 });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error";
      return NextResponse.json({ error: message }, { status: 500 });
    }
  }

  const parsed = shareReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid share request", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    if (!body.reportId || typeof body.reportId !== "string") {
      return NextResponse.json(
        { error: "reportId is required" },
        { status: 400 }
      );
    }
    const card = await shareReport({
      reportId: body.reportId,
      statKey: parsed.data.statKey,
      statValue: parsed.data.statValue,
      format: parsed.data.format,
    });
    return NextResponse.json({ card }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
