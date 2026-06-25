import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { closeTrade } from "@/lib/queries/trades";
import { closeTradeSchema } from "@/lib/validators/trade";

export const runtime = "nodejs";

interface RouteContext {
  params: { id: string };
}

export async function POST(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = closeTradeSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid close data", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const trade = await closeTrade(params.id, parsed.data);
    return NextResponse.json({ trade });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    if (message === "Trade not found") {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    if (message === "Trade is already closed") {
      return NextResponse.json({ error: message }, { status: 409 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
