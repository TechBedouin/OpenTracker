import { prisma } from "@/lib/db";
import { auth } from "@/lib/auth";
import type { Prisma } from "@prisma/client";
import Decimal from "decimal.js";

import type { CreateAccountValues, UpdateAccountValues, BalanceUpdateValues } from "@/lib/validators/account";

export type AccountWithRelations = Prisma.AccountGetPayload<{
  include: {
    broker: { select: { id: true; name: true; type: true } };
    _count: { select: { trades: true; positions: true } };
  };
}>;

function getUserId(): Promise<string> {
  return auth().then((session) => {
    if (!session?.user?.id) {
      throw new Error("UNAUTHENTICATED");
    }
    return session.user.id;
  });
}

export async function listAccounts(): Promise<AccountWithRelations[]> {
  const userId = await getUserId();
  return prisma.account.findMany({
    where: { userId, status: { not: "ARCHIVED" } },
    include: {
      broker: { select: { id: true, name: true, type: true } },
      _count: { select: { trades: true, positions: true } },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });
}

export async function listArchivedAccounts(): Promise<AccountWithRelations[]> {
  const userId = await getUserId();
  return prisma.account.findMany({
    where: { userId, status: "ARCHIVED" },
    include: {
      broker: { select: { id: true, name: true, type: true } },
      _count: { select: { trades: true, positions: true } },
    },
    orderBy: { archivedAt: "desc" },
  });
}

export async function listBrokers(): Promise<
  Array<{ id: string; name: string; type: string }>
> {
  return prisma.broker.findMany({
    where: { isActive: true },
    select: { id: true, name: true, type: true },
    orderBy: { name: "asc" },
  });
}

export async function getAccount(id: string): Promise<AccountWithRelations> {
  const userId = await getUserId();
  const account = await prisma.account.findFirst({
    where: { id, userId },
    include: {
      broker: { select: { id: true, name: true, type: true } },
      _count: { select: { trades: true, positions: true } },
    },
  });
  if (!account) {
    throw new Error("ACCOUNT_NOT_FOUND");
  }
  return account;
}

export async function getAccountSettings(id: string): Promise<AccountWithRelations> {
  const userId = await getUserId();
  const account = await prisma.account.findFirst({
    where: { id, userId },
    include: {
      broker: { select: { id: true, name: true, type: true } },
      _count: { select: { trades: true, positions: true } },
    },
  });
  if (!account) {
    throw new Error("ACCOUNT_NOT_FOUND");
  }
  return account;
}

export async function createAccount(values: CreateAccountValues): Promise<AccountWithRelations> {
  const userId = await getUserId();
  const starting = new Decimal(values.startingBalance);
  const current = values.currentBalance
    ? new Decimal(values.currentBalance)
    : starting;

  const data: Prisma.AccountUncheckedCreateInput = {
    userId,
    name: values.name,
    type: values.type,
    status: values.status ?? "ACTIVE",
    startingBalance: starting.toDecimalPlaces(2).toString(),
    currentBalance: current.toDecimalPlaces(2).toString(),
    currentEquity: current.toDecimalPlaces(2).toString(),
    currency: values.currency,
    leverage: values.leverage ?? null,
    challengeStart: values.challengeStart ? new Date(values.challengeStart) : null,
    challengeEnd: values.challengeEnd ? new Date(values.challengeEnd) : null,
    tags: values.tags ?? [],
    brokerId: values.brokerId ?? null,
    dailyDDLimit: values.dailyDDLimit ?? 3,
    weeklyDDLimit: values.weeklyDDLimit ?? 5,
    maxDDLimit: values.maxDDLimit ?? 10,
    dailyRiskCapR: values.dailyRiskCapR ?? null,
    syncStatus: "NEVER",
  };

  const created = await prisma.account.create({
    data,
    include: {
      broker: { select: { id: true, name: true, type: true } },
      _count: { select: { trades: true, positions: true } },
    },
  });
  return created;
}

export async function updateAccount(
  id: string,
  values: UpdateAccountValues
): Promise<AccountWithRelations> {
  const userId = await getUserId();
  const existing = await prisma.account.findFirst({ where: { id, userId } });
  if (!existing) {
    throw new Error("ACCOUNT_NOT_FOUND");
  }

  const data: Prisma.AccountUpdateInput = {};
  if (values.name !== undefined) data.name = values.name;
  if (values.type !== undefined) data.type = values.type;
  if (values.status !== undefined) {
    data.status = values.status;
    if (values.status === "ARCHIVED") {
      data.archivedAt = new Date();
    } else if (existing.archivedAt) {
      data.archivedAt = null;
    }
  }
  if (values.startingBalance !== undefined) {
    data.startingBalance = new Decimal(values.startingBalance)
      .toDecimalPlaces(2)
      .toString();
  }
  if (values.currentBalance !== undefined) {
    data.currentBalance = values.currentBalance
      ? new Decimal(values.currentBalance).toDecimalPlaces(2).toString()
      : null;
  }
  if (values.currentEquity !== undefined) {
    data.currentEquity = values.currentEquity
      ? new Decimal(values.currentEquity).toDecimalPlaces(2).toString()
      : null;
  }
  if (values.currency !== undefined) data.currency = values.currency;
  if (values.leverage !== undefined) data.leverage = values.leverage;
  if (values.tags !== undefined) data.tags = values.tags;
  if (values.brokerId !== undefined) {
    data.broker = values.brokerId
      ? { connect: { id: values.brokerId } }
      : { disconnect: true };
  }
  if (values.challengeStart !== undefined) {
    data.challengeStart = values.challengeStart
      ? new Date(values.challengeStart)
      : null;
  }
  if (values.challengeEnd !== undefined) {
    data.challengeEnd = values.challengeEnd
      ? new Date(values.challengeEnd)
      : null;
  }
  if (values.dailyDDLimit !== undefined) data.dailyDDLimit = values.dailyDDLimit;
  if (values.weeklyDDLimit !== undefined) data.weeklyDDLimit = values.weeklyDDLimit;
  if (values.maxDDLimit !== undefined) data.maxDDLimit = values.maxDDLimit;
  if (values.dailyRiskCapR !== undefined) data.dailyRiskCapR = values.dailyRiskCapR;

  const updated = await prisma.account.update({
    where: { id },
    data,
    include: {
      broker: { select: { id: true, name: true, type: true } },
      _count: { select: { trades: true, positions: true } },
    },
  });
  return updated;
}

export async function updateBalance(
  id: string,
  values: BalanceUpdateValues
): Promise<AccountWithRelations> {
  const userId = await getUserId();
  const existing = await prisma.account.findFirst({ where: { id, userId } });
  if (!existing) {
    throw new Error("ACCOUNT_NOT_FOUND");
  }
  const balance = new Decimal(values.currentBalance).toDecimalPlaces(2);
  const equity = values.currentEquity
    ? new Decimal(values.currentEquity).toDecimalPlaces(2)
    : balance;

  const updated = await prisma.$transaction(async (tx) => {
    const acc = await tx.account.update({
      where: { id },
      data: {
        currentBalance: balance.toString(),
        currentEquity: equity.toString(),
        lastSyncAt: new Date(),
        syncStatus: "OK",
      },
      include: {
        broker: { select: { id: true, name: true, type: true } },
        _count: { select: { trades: true, positions: true } },
      },
    });
    await tx.syncLog.create({
      data: {
        accountId: id,
        type: "BALANCE",
        status: "SUCCESS",
        message: values.note ?? "Manual balance update",
        itemsCount: 1,
        duration: 0,
      },
    });
    return acc;
  });
  return updated;
}

export async function deleteAccount(id: string): Promise<void> {
  const userId = await getUserId();
  const existing = await prisma.account.findFirst({ where: { id, userId } });
  if (!existing) {
    throw new Error("ACCOUNT_NOT_FOUND");
  }
  await prisma.account.delete({ where: { id } });
}

export async function getCombinedStats() {
  const userId = await getUserId();
  const accounts = await prisma.account.findMany({
    where: { userId, status: { not: "ARCHIVED" } },
    include: {
      broker: { select: { id: true, name: true, type: true } },
      _count: { select: { trades: true, positions: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  let totalBalance = new Decimal(0);
  let totalEquity = new Decimal(0);
  let totalStarting = new Decimal(0);
  let totalOpenPositions = 0;
  let totalTrades = 0;
  let accountsAtRisk = 0;
  let liveCount = 0;

  for (const acc of accounts) {
    const bal = acc.currentBalance
      ? new Decimal(acc.currentBalance.toString())
      : new Decimal(acc.startingBalance.toString());
    const eq = acc.currentEquity
      ? new Decimal(acc.currentEquity.toString())
      : bal;
    totalBalance = totalBalance.plus(bal);
    totalEquity = totalEquity.plus(eq);
    totalStarting = totalStarting.plus(
      new Decimal(acc.startingBalance.toString())
    );
    totalOpenPositions += acc._count.positions;
    totalTrades += acc._count.trades;
    if (acc.syncStatus === "OK" || acc.syncStatus === "SYNCING") liveCount += 1;
    if (acc.healthScore !== null && acc.healthScore < 50) accountsAtRisk += 1;
  }

  const totalPnl = totalBalance.minus(totalStarting);
  const totalPnlPct = totalStarting.greaterThan(0)
    ? totalPnl.div(totalStarting).mul(100).toDecimalPlaces(2).toNumber()
    : 0;

  return {
    accountCount: accounts.length,
    liveCount,
    accountsAtRisk,
    totalOpenPositions,
    totalTrades,
    totalBalance: totalBalance.toDecimalPlaces(2).toNumber(),
    totalEquity: totalEquity.toDecimalPlaces(2).toNumber(),
    totalStarting: totalStarting.toDecimalPlaces(2).toNumber(),
    totalPnl: totalPnl.toDecimalPlaces(2).toNumber(),
    totalPnlPct,
    accounts,
  };
}

export async function getRecentTradesForAccount(accountId: string, limit = 10) {
  const userId = await getUserId();
  const account = await prisma.account.findFirst({
    where: { id: accountId, userId },
    select: { id: true },
  });
  if (!account) throw new Error("ACCOUNT_NOT_FOUND");

  return prisma.trade.findMany({
    where: { accountId },
    orderBy: { entryTime: "desc" },
    take: limit,
    select: {
      id: true,
      pair: true,
      direction: true,
      status: true,
      entry: true,
      exit: true,
      stopLoss: true,
      takeProfit: true,
      lotSize: true,
      pnl: true,
      pnlR: true,
      entryTime: true,
      exitTime: true,
    },
  });
}

export async function getAccountEquitySeries(accountId: string, days = 30) {
  const userId = await getUserId();
  const account = await prisma.account.findFirst({
    where: { id: accountId, userId },
    select: { id: true, startingBalance: true, currentBalance: true, createdAt: true },
  });
  if (!account) throw new Error("ACCOUNT_NOT_FOUND");

  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const snapshots = await prisma.dailyEquity.findMany({
    where: { accountId, date: { gte: since } },
    orderBy: { date: "asc" },
    select: { date: true, balance: true, equity: true },
  });

  if (snapshots.length === 0) {
    const currentBal = account.currentBalance
      ? new Decimal(account.currentBalance.toString())
      : new Decimal(account.startingBalance.toString());
    const seed: Array<{ date: string; balance: number; equity: number }> = [];
    const startDate = new Date(Math.max(account.createdAt.getTime(), since.getTime()));
    const points = Math.max(2, Math.min(days, 30));
    for (let i = 0; i < points; i += 1) {
      const t = i / (points - 1);
      const wave = Math.sin(t * Math.PI * 2) * 0.04;
      const value = currentBal.mul(1 + wave).toDecimalPlaces(2).toNumber();
      const date = new Date(startDate.getTime() + t * (Date.now() - startDate.getTime()));
      seed.push({
        date: date.toISOString(),
        balance: value,
        equity: value,
      });
    }
    return seed;
  }

  return snapshots.map((s) => ({
    date: s.date.toISOString(),
    balance: new Decimal(s.balance.toString()).toDecimalPlaces(2).toNumber(),
    equity: new Decimal(s.equity.toString()).toDecimalPlaces(2).toNumber(),
  }));
}

export async function getAccountOpenPositions(accountId: string) {
  const userId = await getUserId();
  const account = await prisma.account.findFirst({
    where: { id: accountId, userId },
    select: { id: true },
  });
  if (!account) throw new Error("ACCOUNT_NOT_FOUND");
  return prisma.position.findMany({
    where: { accountId, closedAt: null },
    orderBy: { openedAt: "desc" },
    take: 25,
  });
}
