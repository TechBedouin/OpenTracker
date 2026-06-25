import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  detectBehaviorTaxFromTrades,
  computeBehaviorTax,
} from "@/lib/analytics/behavior-tax";
import { behaviorTaxQuerySchema } from "@/lib/validators/analytics";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const obj: Record<string, string> = {};
  for (const [key, value] of url.searchParams.entries()) {
    obj[key] = value;
  }
  const parsed = behaviorTaxQuerySchema.safeParse(obj);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const filters = parsed.data;
    const cutoff = new Date(
      Date.now() - filters.windowDays * 24 * 60 * 60 * 1000
    );
    const events = await prisma.behavioralEvent.findMany({
      where: {
        userId: session.user.id,
        detectedAt: { gte: cutoff },
        ...(filters.accountId ? { trade: { accountId: filters.accountId } } : {}),
      },
      orderBy: { detectedAt: "desc" },
      take: 500,
    });
    const trades = await prisma.trade.findMany({
      where: {
        userId: session.user.id,
        status: "CLOSED",
        exitTime: { gte: cutoff },
        ...(filters.accountId ? { accountId: filters.accountId } : {}),
      },
      orderBy: { exitTime: "asc" },
      take: 1000,
    });

    const recordedTax = computeBehaviorTax({
      events: events.map((e) => ({
        id: e.id,
        type: e.type,
        severity: e.severity,
        costEst: e.costEst,
        explanation: e.explanation,
        tradeId: e.tradeId,
        detectedAt: e.detectedAt,
      })),
      windowDays: filters.windowDays,
      totalNetPnl: trades.reduce(
        (s, t) => s + (t.pnl ? Number(t.pnl.toString()) : 0),
        0
      ),
    });
    const inferred = detectBehaviorTaxFromTrades(trades, filters.windowDays);
    return NextResponse.json({
      recorded: recordedTax,
      inferred,
      windowDays: filters.windowDays,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
