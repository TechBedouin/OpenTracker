import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { getDriftFlags } from "@/lib/queries/playbook";

export const runtime = "nodejs";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const flags = await getDriftFlags();
    return NextResponse.json({ flags });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
