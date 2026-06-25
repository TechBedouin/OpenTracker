import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import {
  createReport,
  listReports,
  quickGenerate,
} from "@/lib/queries/reports";
import { createReportSchema } from "@/lib/validators/reports";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const type = url.searchParams.get("type") as
    | "DAILY"
    | "WEEKLY"
    | "MONTHLY"
    | "YEARLY"
    | "CUSTOM"
    | null;
  const quick = url.searchParams.get("quick");
  if (quick === "1" && type && type !== "CUSTOM") {
    try {
      const { report } = await quickGenerate(type);
      return NextResponse.json({ report }, { status: 201 });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error";
      return NextResponse.json({ error: message }, { status: 500 });
    }
  }
  try {
    const { reports, total } = await listReports({
      type: type ?? undefined,
    });
    return NextResponse.json({ reports, total });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = createReportSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid report config", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const { report } = await createReport(parsed.data);
    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
