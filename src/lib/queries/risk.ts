import { Decimal } from "decimal.js";

import { prisma } from "@/lib/db";
import {
  calculateDailyDrawdown,
  calculateMaxDrawdown,
  calculateWeeklyDrawdown,
  type DrawdownState,
} from "@/lib/risk/drawdown";

export interface RiskOverviewData {
  account: {
    id: string;
    name: string;
    broker: string | null;
    currency: string;
    startingBalance: number;
    currentBalance: number;
    currentEquity: number;
    leverage: number | null;
    dailyDDLimit: number;
    weeklyDDLimit: number;
    maxDDLimit: number;
    healthScore: number | null;
  } | null;
  riskProfile: {
    defaultRiskPct: number;
    maxRiskPct: number;
    kellyFraction: number;
    useKelly: boolean;
    cooldownAfterLoss: number;
    preferredPairs: string[];
  } | null;
  dailyDrawdown: DrawdownState;
  weeklyDrawdown: DrawdownState;
  maxDrawdown: DrawdownState;
  todayPnl: number;
  openRiskAmount: number;
  openPositionCount: number;
  recentEvents: RiskEventItem[];
}

export interface RiskEventItem {
  id: string;
  accountId: string;
  type: string;
  amount: number | null;
  pctOfEquity: number | null;
  payload: unknown;
  occurredAt: Date;
}

export async function getRiskOverview(userId: string): Promise<RiskOverviewData> {
  const accounts = await prisma.account.findMany({
    where: { userId, archivedAt: null, status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
    include: { broker: { select: { name: true } } },
  });

  const primary = accounts[0] ?? null;

  const riskProfile = primary
    ? await prisma.riskProfile.findUnique({ where: { accountId: primary.id } })
    : await prisma.riskProfile.findUnique({ where: { userId } });

  if (!primary) {
    return {
      account: null,
      riskProfile: null,
      dailyDrawdown: zeroDrawdown(),
      weeklyDrawdown: zeroDrawdown(),
      maxDrawdown: zeroDrawdown(),
      todayPnl: 0,
      openRiskAmount: 0,
      openPositionCount: 0,
      recentEvents: [],
    };
  }

  const startingBalance = new Decimal(primary.startingBalance);
  const currentBalance = new Decimal(primary.currentBalance ?? primary.startingBalance);
  const currentEquity = new Decimal(primary.currentEquity ?? currentBalance);

  const startOfDay = startOfBrokerDay();
  const todayPnlAgg = await prisma.trade.aggregate({
    where: {
      accountId: primary.id,
      status: "CLOSED",
      exitTime: { gte: startOfDay },
    },
    _sum: { pnl: true },
  });
  const todayPnl = new Decimal(todayPnlAgg._sum.pnl ?? 0).toNumber();

  const openTrades = await prisma.trade.findMany({
    where: { accountId: primary.id, status: "OPEN" },
    select: { riskAmount: true, pnl: true },
  });
  const openRiskAmount = openTrades.reduce(
    (sum, t) => sum + new Decimal(t.riskAmount).toNumber(),
    0,
  );
  const openPositionCount = openTrades.length;

  const dailyDrawdown = calculateDailyDrawdown({
    startingBalance,
    currentEquity,
    dailyLimitPct: primary.dailyDDLimit,
  });
  const weeklyDrawdown = calculateWeeklyDrawdown({
    startingBalance,
    currentEquity,
    weeklyLimitPct: primary.weeklyDDLimit,
  });
  const highWater = await prisma.trade.aggregate({
    where: { accountId: primary.id, status: "CLOSED" },
    _max: { pnl: true },
  });
  const peakEquity = new Decimal(primary.startingBalance)
    .plus(highWater._max.pnl ?? 0)
    .plus(todayPnl);
  const maxDrawdown = calculateMaxDrawdown({
    highWaterBalance: peakEquity,
    currentEquity,
    maxLimitPct: primary.maxDDLimit,
  });

  const events = await prisma.riskEvent.findMany({
    where: { accountId: primary.id },
    orderBy: { occurredAt: "desc" },
    take: 10,
  });

  return {
    account: {
      id: primary.id,
      name: primary.name,
      broker: primary.broker?.name ?? null,
      currency: primary.currency,
      startingBalance: startingBalance.toNumber(),
      currentBalance: currentBalance.toNumber(),
      currentEquity: currentEquity.toNumber(),
      leverage: primary.leverage,
      dailyDDLimit: new Decimal(primary.dailyDDLimit).toNumber(),
      weeklyDDLimit: new Decimal(primary.weeklyDDLimit).toNumber(),
      maxDDLimit: new Decimal(primary.maxDDLimit).toNumber(),
      healthScore: primary.healthScore,
    },
    riskProfile: riskProfile
      ? {
          defaultRiskPct: new Decimal(riskProfile.defaultRiskPct).toNumber(),
          maxRiskPct: new Decimal(riskProfile.maxRiskPct).toNumber(),
          kellyFraction: new Decimal(riskProfile.kellyFraction).toNumber(),
          useKelly: riskProfile.useKelly,
          cooldownAfterLoss: riskProfile.cooldownAfterLoss,
          preferredPairs: riskProfile.preferredPairs,
        }
      : null,
    dailyDrawdown,
    weeklyDrawdown,
    maxDrawdown,
    todayPnl,
    openRiskAmount,
    openPositionCount,
    recentEvents: events.map((event) => ({
      id: event.id,
      accountId: event.accountId,
      type: event.type,
      amount: event.amount ? new Decimal(event.amount).toNumber() : null,
      pctOfEquity: event.pctOfEquity ? new Decimal(event.pctOfEquity).toNumber() : null,
      payload: event.payload,
      occurredAt: event.occurredAt,
    })),
  };
}

export async function getRecentRiskEvents(
  userId: string,
  limit: number = 20,
): Promise<RiskEventItem[]> {
  const accounts = await prisma.account.findMany({
    where: { userId, archivedAt: null },
    select: { id: true },
  });
  const accountIds = accounts.map((a) => a.id);
  if (accountIds.length === 0) return [];

  const events = await prisma.riskEvent.findMany({
    where: { accountId: { in: accountIds } },
    orderBy: { occurredAt: "desc" },
    take: limit,
  });

  return events.map((event) => ({
    id: event.id,
    accountId: event.accountId,
    type: event.type,
    amount: event.amount ? new Decimal(event.amount).toNumber() : null,
    pctOfEquity: event.pctOfEquity ? new Decimal(event.pctOfEquity).toNumber() : null,
    payload: event.payload,
    occurredAt: event.occurredAt,
  }));
}

function zeroDrawdown(): DrawdownState {
  return {
    consumedPct: 0,
    consumedDollars: 0,
    remainingPct: 100,
    remainingAmount: 0,
    startingBalance: 0,
    currentBalance: 0,
    currentEquity: 0,
    drawdownAmount: 0,
    drawdownPct: 0,
    severity: "safe",
    isLocked: false,
  };
}

function startOfBrokerDay(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}
