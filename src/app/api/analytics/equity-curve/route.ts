import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildEquityCurve } from "@/lib/analytics/equity-curve";
import { equityCurveQuerySchema } from "@/lib/validators/analytics";

export const runtime = "nodejs";

function parseRange(range: string, from?: Date, to?: Date) {
  if (from || to) {
    return { dateFrom: from ?? null, dateTo: to ?? null };
  }
  const now = new Date();
  const toDate = new Date(now);
  const fromDate = new Date(now);
  switch (range) {
    case "7D":
      fromDate.setDate(fromDate.getDate() - 7);
      break;
    case "30D":
      fromDate.setDate(fromDate.getDate() - 30);
      break;
    case "90D":
      fromDate.setDate(fromDate.getDate() - 90);
      break;
    case "180D":
      fromDate.setDate(fromDate.getDate() - 180);
      break;
    case "365D":
      fromDate.setDate(fromDate.getDate() - 365);
      break;
    case "YTD":
      fromDate.setMonth(0, 1);
      fromDate.setHours(0, 0, 0, 0);
      break;
    case "ALL":
    default:
      return { dateFrom: null, dateTo: null };
  }
  return { dateFrom: fromDate, dateTo: toDate };
}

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
  const parsed = equityCurveQuerySchema.safeParse(obj);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid filter parameters", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const filters = parsed.data;
    const { dateFrom, dateTo } = parseRange(
      filters.range,
      filters.dateFrom,
      filters.dateTo
    );

    const where: Prisma.TradeWhereInput = {
      userId: session.user.id,
      status: "CLOSED",
      ...(filters.accountId ? { accountId: filters.accountId } : {}),
      ...(filters.setupId ? { setupId: filters.setupId } : {}),
      ...(filters.pair && filters.pair.length > 0
        ? { pair: { in: filters.pair as Prisma.EnumPairFilter<"Trade">["in"] } }
        : {}),
      ...(filters.session && filters.session.length > 0
        ? { session: { in: filters.session as Prisma.EnumSessionFilter<"Trade">["in"] } }
        : {}),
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
        pair: true,
      },
      orderBy: { exitTime: "asc" },
    });

    const account = await prisma.account.findFirst({
      where: { userId: session.user.id, archivedAt: null },
      orderBy: { createdAt: "asc" },
      select: {
        currentBalance: true,
        startingBalance: true,
        currency: true,
      },
    });
    const startingBalance = account
      ? Number(account.currentBalance?.toString() ?? account.startingBalance.toString())
      : 10000;

    const curve = buildEquityCurve(
      trades as unknown as Parameters<typeof buildEquityCurve>[0],
      { startingBalance, mode: filters.mode }
    );

    return NextResponse.json({
      curve,
      mode: filters.mode,
      tradeCount: trades.length,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
