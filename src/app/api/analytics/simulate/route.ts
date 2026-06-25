import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { runWhatIf } from "@/lib/analytics/simulator";
import { whatIfSchema } from "@/lib/validators/analytics";
import { createRateLimiter, getClientIdentifier } from "@/lib/rate-limit";

export const runtime = "nodejs";

const rateLimit = createRateLimiter("analytics:simulate", {
  max: 30,
  windowMs: 60 * 1000,
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const identifier = getClientIdentifier(request.headers);
  const limit = await rateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many simulation requests" },
      { status: 429 }
    );
  }
  const json = await request.json().catch(() => null);
  const parsed = whatIfSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid simulation payload", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const input = parsed.data;
    const where: Prisma.TradeWhereInput = {
      userId: session.user.id,
      status: "CLOSED",
      ...(input.accountId ? { accountId: input.accountId } : {}),
      ...(input.dateFrom || input.dateTo
        ? {
            exitTime: {
              ...(input.dateFrom ? { gte: input.dateFrom } : {}),
              ...(input.dateTo ? { lte: input.dateTo } : {}),
            },
          }
        : {}),
    };
    const trades = await prisma.trade.findMany({
      where,
      select: {
        id: true,
        pair: true,
        session: true,
        direction: true,
        entry: true,
        exit: true,
        stopLoss: true,
        pnl: true,
        pnlR: true,
        entryTime: true,
        exitTime: true,
        riskAmount: true,
        riskPct: true,
      },
      orderBy: { exitTime: "asc" },
      take: 5000,
    });
    const account = await prisma.account.findFirst({
      where: { userId: session.user.id, archivedAt: null },
      orderBy: { createdAt: "asc" },
      select: { currentBalance: true, startingBalance: true },
    });
    const startingBalance =
      input.startingBalance ??
      (account
        ? Number(account.currentBalance?.toString() ?? account.startingBalance.toString())
        : 10000);
    const result = runWhatIf({
      mode: input.mode,
      removeN: input.removeN,
      riskPct: input.riskPct,
      cutAtR: input.cutAtR,
      pair: input.pair,
      session: input.session,
      cooldownMinutes: input.cooldownMinutes,
      startingBalance,
      trades: trades as unknown as Parameters<typeof runWhatIf>[0]["trades"],
    });

    try {
      await prisma.simulation.create({
        data: {
          userId: session.user.id,
          accountId: input.accountId ?? null,
          kind: "WHAT_IF",
          config: input as unknown as Prisma.InputJsonValue,
          originalPnL: result.originalPnL,
          simulatedPnL: result.simulatedPnL,
          deltaPnL: result.deltaPnL,
          originalDD: result.originalDD,
          simulatedDD: result.simulatedDD,
        },
      });
    } catch {
      // non-fatal
    }

    return NextResponse.json({ result });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
