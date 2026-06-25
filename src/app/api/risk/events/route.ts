import { NextResponse } from "next/server";
import type { RiskEventType } from "@prisma/client";
import { Decimal } from "decimal.js";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { riskEventQuerySchema, type RiskEventQuery } from "@/lib/validators/risk";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const url = new URL(request.url);
  const raw: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    raw[key] = value;
  });
  if (raw.accountId === undefined) {
    raw.accountId = raw.accountId ?? "";
  }

  const parsed = riskEventQuerySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query parameters.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const query: RiskEventQuery = parsed.data;

  const accounts = await prisma.account.findMany({
    where: { userId: session.user.id, archivedAt: null },
    select: { id: true },
  });
  const accountIds = accounts.map((a) => a.id);
  if (accountIds.length === 0) {
    return NextResponse.json({ events: [] });
  }

  const where: { accountId: { in: string[] }; type?: RiskEventType } = {
    accountId: { in: accountIds },
  };
  if (query.accountId) {
    if (!accountIds.includes(query.accountId)) {
      return NextResponse.json({ events: [] });
    }
    where.accountId = { in: [query.accountId] };
  }
  if (query.type) {
    where.type = query.type as RiskEventType;
  }

  const events = await prisma.riskEvent.findMany({
    where,
    orderBy: { occurredAt: "desc" },
    take: query.limit,
  });

  return NextResponse.json({
    events: events.map((event) => ({
      id: event.id,
      accountId: event.accountId,
      type: event.type,
      amount: event.amount ? new Decimal(event.amount).toNumber() : null,
      pctOfEquity: event.pctOfEquity ? new Decimal(event.pctOfEquity).toNumber() : null,
      payload: event.payload,
      occurredAt: event.occurredAt.toISOString(),
    })),
  });
}
