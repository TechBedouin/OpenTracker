import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { getAdherenceForSetup } from "@/lib/queries/playbook";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const records = await getAdherenceForSetup(params.id);
    return NextResponse.json({ records });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    if (message === "Setup not found") {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
