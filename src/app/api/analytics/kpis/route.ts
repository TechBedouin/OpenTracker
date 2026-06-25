import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildEquityCurve } from "@/lib/analytics/equity-curve";
import { calculateKPIs, type KPISet } from "@/lib/analytics/kpis";
import { analyticsFiltersSchema } from "@/lib/validators/analytics";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const obj: Record<string, string | string[]> = {};
  for (const [key, value] of url.searchParams.entries()) {
    const existing = obj[key];
    if (existing === undefined) {
      obj[key] = value;
    } else if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      obj[key] = [existing, value];
    }
  }
  const parsed = analyticsFiltersSchema.safeParse(obj);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid filter parameters", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const filters = parsed.data;
    const range = filters.range ?? "30D";
    let dateFrom: Date | null = null;
    let dateTo: Date | null = null;
    if (filters.dateFrom || filters.dateTo) {
      dateFrom = filters.dateFrom ?? null;
      dateTo = filters.dateTo ?? null;
    } else if (range !== "ALL") {
      dateTo = new Date();
      const days =
        range === "7D"
          ? 7
          : range === "30D"
            ? 30
            : range === "90D"
              ? 90
              : range === "180D"
                ? 180
                : range === "365D"
                  ? 365
                  : 365;
      if (range === "YTD") {
        dateFrom = new Date(new Date().getFullYear(), 0, 1);
      } else {
        dateFrom = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      }
    }

    const where = {
      userId: session.user.id,
      status: "CLOSED" as const,
      ...(filters.accountId ? { accountId: filters.accountId } : {}),
      ...(filters.setupId ? { setupId: filters.setupId } : {}),
      ...(filters.pair && filters.pair.length > 0
        ? { pair: { in: filters.pair } }
        : {}),
      ...(filters.session && filters.session.length > 0
        ? { session: { in: filters.session } }
        : {}),
      ...(filters.direction ? { direction: filters.direction } : {}),
      ...(dateFrom || dateTo
        ? {
            exitTime: {
              ...(dateFrom ? { gte: dateFrom } : {}),
              ...(dateTo ? { lte: dateTo } : {}),
            },
          }
        : {}),
    };

    const trades = await prisma.trade.findMany({
      where,
      select: {
        id: true,
        pnl: true,
        pnlR: true,
        entryTime: true,
        exitTime: true,
        direction: true,
        riskPct: true,
      },
      orderBy: { exitTime: "asc" },
    });

    const startingBalance = 10000;
    const kpis: KPISet = calculateKPIs(
      trades as unknown as Parameters<typeof calculateKPIs>[0],
      { startingBalance }
    );
    const equity = buildEquityCurve(
      trades as unknown as Parameters<typeof buildEquityCurve>[0],
      { startingBalance }
    );

    return NextResponse.json({
      kpis,
      equity,
      range: filters.range,
      tradeCount: trades.length,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
