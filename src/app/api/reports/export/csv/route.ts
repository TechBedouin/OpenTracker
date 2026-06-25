import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { exportTradesCSVFromPrisma, csvFilename } from "@/lib/reports/csv-export";
import { csvExportQuerySchema } from "@/lib/validators/reports";
import type { Prisma } from "@prisma/client";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const params: Record<string, string | string[]> = {};
  for (const [key, value] of url.searchParams.entries()) {
    const existing = params[key];
    if (existing === undefined) {
      params[key] = value;
    } else if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      params[key] = [existing, value];
    }
  }
  const body = await request.json().catch(() => ({}));
  const merged = { ...params, ...body };
  const parsed = csvExportQuerySchema.safeParse(merged);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid export parameters", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const where: Prisma.TradeWhereInput = {
      userId: session.user.id,
      status: { not: "CANCELLED" },
    };
    if (parsed.data.accountId) where.accountId = parsed.data.accountId;
    if (parsed.data.pair && parsed.data.pair.length > 0) {
      where.pair = { in: parsed.data.pair as never };
    }
    if (parsed.data.tags && parsed.data.tags.length > 0) {
      where.tags = { hasEvery: parsed.data.tags };
    }
    if (parsed.data.dateFrom || parsed.data.dateTo) {
      where.exitTime = {
        ...(parsed.data.dateFrom ? { gte: parsed.data.dateFrom } : {}),
        ...(parsed.data.dateTo ? { lte: parsed.data.dateTo } : {}),
      };
    }

    const [trades, accounts] = await Promise.all([
      prisma.trade.findMany({
        where,
        orderBy: { exitTime: { sort: "asc", nulls: "last" } },
        take: 10000,
      }),
      prisma.account.findMany({
        where: { userId: session.user.id },
        select: { id: true, name: true },
      }),
    ]);

    const accountMap = Object.fromEntries(
      accounts.map((a) => [a.id, a.name])
    );
    const csv = exportTradesCSVFromPrisma(trades, accountMap);
    const filename = csvFilename();

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
