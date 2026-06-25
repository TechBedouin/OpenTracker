import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { auth } from "@/lib/auth";
import { calculatePositionSize, type PositionSizeResult } from "@/lib/risk/position-size";
import { positionSizeInputSchema } from "@/lib/validators/risk";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = positionSizeInputSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid position-size input.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const result: PositionSizeResult = calculatePositionSize({
      accountBalance: parsed.data.accountBalance,
      riskPct: parsed.data.riskPct,
      entry: parsed.data.entry,
      stopLoss: parsed.data.stopLoss,
      pair: parsed.data.pair,
      spreadBufferPips: parsed.data.spreadBufferPips,
      lotStep: parsed.data.lotStep,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json({ error: err.flatten() }, { status: 400 });
    }
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Unable to calculate position size.",
      },
      { status: 400 },
    );
  }
}
