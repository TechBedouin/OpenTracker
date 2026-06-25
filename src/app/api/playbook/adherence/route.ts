import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { getAdherenceDashboard } from "@/lib/queries/playbook";

export const runtime = "nodejs";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const records = await getAdherenceDashboard();
    return NextResponse.json({ records });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
