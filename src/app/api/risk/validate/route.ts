import { NextResponse } from "next/server";
import { Decimal } from "decimal.js";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  validatePreTrade,
  type PreTradeValidationResult,
  type PreTradeValidationInput,
  type AccountSnapshot,
  type RiskProfileSnapshot,
} from "@/lib/risk/validate";
import { validatePreTradeSchema } from "@/lib/validators/risk";
import { createRateLimiter, getClientIdentifier } from "@/lib/rate-limit";

export const runtime = "nodejs";

const riskValidationRateLimit = createRateLimiter("risk:validate", {
  max: 60,
  windowMs: 1000 * 60,
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const identifier = getClientIdentifier(request.headers);
  const limit = await riskValidationRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many validation requests. Slow down." },
      { status: 429 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = validatePreTradeSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid validate-pre-trade payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const account = await prisma.account.findFirst({
    where: { id: parsed.data.accountId, userId: session.user.id, archivedAt: null },
    include: { riskProfile: true },
  });

  if (!account) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  const riskProfile = account.riskProfile
    ? await prisma.riskProfile.findUnique({ where: { accountId: account.id } })
    : await prisma.riskProfile.findUnique({ where: { userId: session.user.id } });

  const accountSnapshot: AccountSnapshot = {
    id: account.id,
    startingBalance: account.startingBalance,
    currentBalance: account.currentBalance ?? account.startingBalance,
    currentEquity: account.currentEquity ?? account.currentBalance ?? account.startingBalance,
    dailyDDLimit: account.dailyDDLimit,
    weeklyDDLimit: account.weeklyDDLimit,
    maxDDLimit: account.maxDDLimit,
    leverage: account.leverage ?? 100,
    currency: account.currency,
  };

  const riskProfileSnapshot: RiskProfileSnapshot | undefined = riskProfile
    ? {
        defaultRiskPct: riskProfile.defaultRiskPct,
        maxRiskPct: riskProfile.maxRiskPct,
        cooldownAfterLoss: riskProfile.cooldownAfterLoss,
        preferredPairs: riskProfile.preferredPairs,
        kellyFraction: new Decimal(riskProfile.kellyFraction).toNumber(),
        useKelly: riskProfile.useKelly,
      }
    : undefined;

  const openTrades = await prisma.trade.findMany({
    where: { accountId: account.id, status: "OPEN" },
    select: { pair: true, riskAmount: true, direction: true },
  });

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const todayPnlAgg = await prisma.trade.aggregate({
    where: {
      accountId: account.id,
      status: "CLOSED",
      exitTime: { gte: startOfDay },
    },
    _sum: { pnl: true },
  });
  const todayPnl = todayPnlAgg._sum.pnl ? new Decimal(todayPnlAgg._sum.pnl).toNumber() : 0;

  const lastClosed = await prisma.trade.findFirst({
    where: { accountId: account.id, status: "CLOSED" },
    orderBy: { exitTime: "desc" },
    select: { exitTime: true },
  });

  const validationInput: PreTradeValidationInput = {
    account: accountSnapshot,
    proposed: parsed.data.proposed,
    riskProfile: riskProfileSnapshot,
    todayPnl,
    openPositions: openTrades.map((t) => ({
      pair: t.pair,
      riskAmount: new Decimal(t.riskAmount).toNumber(),
      direction: t.direction === "SHORT" ? "SHORT" : "LONG",
    })),
    lastTradeAt: lastClosed?.exitTime ?? null,
  };

  const result: PreTradeValidationResult = validatePreTrade(validationInput);

  try {
    await prisma.riskEvent.create({
      data: {
        accountId: account.id,
        type: "PRE_TRADE_VALIDATION",
        amount: result.position?.dollarRisk ?? null,
        pctOfEquity: result.effectiveRiskPct || null,
        payload: {
          pair: parsed.data.proposed.pair,
          riskPct: parsed.data.proposed.riskPct,
          allowed: result.allowed,
          warnings: result.warnings.map((w) => ({ code: w.code, message: w.message })),
          blocks: result.blocks.map((b) => ({ code: b.code, message: b.message })),
          lotSize: result.position?.lotSize ?? null,
          effectiveRiskPct: result.effectiveRiskPct,
          effectiveRiskAmount: result.effectiveRiskAmount,
        },
      },
    });
  } catch {
    // Append-only ledger; swallow persistence errors so validation still returns.
  }

  return NextResponse.json(result);
}
