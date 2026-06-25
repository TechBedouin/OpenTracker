import { Prisma } from "@prisma/client";
import { Decimal } from "decimal.js";

import { prisma } from "@/lib/db";
import { auth } from "@/lib/auth";
import type {
  CloseTradeInput,
  CreateTradeInput,
  TradeFilters,
  UpdateTradeInput,
} from "@/lib/validators/trade";

type LetterGrade = "A_PLUS" | "A" | "B" | "C" | "D" | "F";

const TRADE_INCLUDE = {
  account: {
    select: {
      id: true,
      name: true,
      type: true,
      currency: true,
      currentBalance: true,
    },
  },
  setup: {
    select: {
      id: true,
      name: true,
    },
  },
  tradeScreenshots: {
    include: {
      screenshot: {
        select: {
          id: true,
          originalKey: true,
          thumbnailKey: true,
          mediumKey: true,
          width: true,
          height: true,
          fileSize: true,
          mimeType: true,
          blurhash: true,
        },
      },
    },
    orderBy: { order: "asc" as const },
  },
  annotations: {
    select: { id: true, kind: true, payload: true, createdAt: true },
    orderBy: { createdAt: "asc" as const },
  },
  editLog: {
    select: { id: true, diff: true, reason: true, createdAt: true },
    orderBy: { createdAt: "desc" as const },
    take: 5,
  },
  checkIn: {
    select: {
      id: true,
      mood: true,
      energy: true,
      confidence: true,
      createdAt: true,
    },
  },
  adherenceRecord: {
    select: { id: true, score: true },
  },
} satisfies Prisma.TradeInclude;

export type TradeWithRelations = Prisma.TradeGetPayload<{
  include: typeof TRADE_INCLUDE;
}>;

function ensureUserId(userId: string | undefined): string {
  if (!userId) throw new Error("Unauthorized");
  return userId;
}

function buildWhereClause(filters: TradeFilters): Prisma.TradeWhereInput {
  const where: Prisma.TradeWhereInput = {};

  if (filters.pair && filters.pair.length > 0) {
    where.pair = { in: filters.pair };
  }
  if (filters.direction) {
    where.direction = filters.direction;
  }
  if (filters.status) {
    where.status = filters.status;
  } else {
    where.status = { not: "CANCELLED" };
  }
  if (filters.accountId) {
    where.accountId = filters.accountId;
  }
  if (filters.setupId) {
    where.setupId = filters.setupId;
  }
  if (filters.tags && filters.tags.length > 0) {
    where.tags = { hasEvery: filters.tags };
  }
  if (filters.pnlSign === "positive") {
    where.pnl = { gt: 0 };
  } else if (filters.pnlSign === "negative") {
    where.pnl = { lt: 0 };
  }
  if (filters.dateFrom || filters.dateTo) {
    where.entryTime = {
      ...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
      ...(filters.dateTo ? { lte: filters.dateTo } : {}),
    };
  }
  if (typeof filters.minConfidence === "number") {
    where.confidenceEntry = { gte: filters.minConfidence };
  }
  if (typeof filters.maxConfidence === "number") {
    where.confidenceEntry = {
      ...(where.confidenceEntry as Prisma.IntFilter | undefined),
      lte: filters.maxConfidence,
    };
  }
  if (filters.search && filters.search.length > 0) {
    where.OR = [
      { whyITookThis: { contains: filters.search, mode: "insensitive" } },
      { lessonsLearned: { contains: filters.search, mode: "insensitive" } },
      { tags: { has: filters.search } },
    ];
  }
  return where;
}

function buildOrderBy(
  sort: TradeFilters["sort"]
): Prisma.TradeOrderByWithRelationInput {
  switch (sort) {
    case "entryTime:asc":
      return { entryTime: "asc" };
    case "pnl:desc":
      return { pnl: "desc" };
    case "pnl:asc":
      return { pnl: "asc" };
    case "rr:desc":
      return { pnlR: "desc" };
    case "entryTime:desc":
    default:
      return { entryTime: "desc" };
  }
}

function diffTrade(
  before: TradeWithRelations,
  afterData: Record<string, unknown>
): Record<string, { from: unknown; to: unknown }> {
  const diff: Record<string, { from: unknown; to: unknown }> = {};
  for (const [key, value] of Object.entries(afterData)) {
    if (value === undefined) continue;
    const prev = (before as unknown as Record<string, unknown>)[key];
    if (prev === undefined && value === null) continue;
    if (prev === value) continue;
    if (
      prev instanceof Decimal &&
      (value === null || value === undefined ||
        (value instanceof Decimal && prev.equals(value)))
    ) {
      continue;
    }
    if (
      prev instanceof Decimal &&
      typeof value === "string" &&
      prev.equals(value)
    ) {
      continue;
    }
    if (Array.isArray(prev) && Array.isArray(value)) {
      const a = [...prev].sort();
      const b = [...value].sort();
      if (a.length === b.length && a.every((v, i) => v === b[i])) continue;
    }
    diff[key] = { from: serializeValue(prev), to: serializeValue(value) };
  }
  return diff;
}

function serializeValue(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (value instanceof Decimal) return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(serializeValue);
  if (typeof value === "bigint") return value.toString();
  return value;
}

function computeGrade(input: {
  preFlightPassed: boolean;
  confidenceEntry: number;
  pnlR: number | null;
}): LetterGrade {
  if (!input.preFlightPassed || input.confidenceEntry <= 3) return "F";
  if (input.preFlightPassed && input.confidenceEntry >= 7 && (input.pnlR ?? 0) >= 1) {
    return "A_PLUS";
  }
  if (input.preFlightPassed && input.confidenceEntry >= 5) return "A";
  if (input.preFlightPassed) return "B";
  if (input.confidenceEntry >= 5) return "C";
  return "D";
}

function computeRMultiple(input: {
  direction: "LONG" | "SHORT";
  entry: Decimal;
  exit: Decimal;
  riskAmount: Decimal;
}): Decimal {
  if (input.riskAmount.lte(0)) return new Decimal(0);
  const diff = input.direction === "LONG"
    ? input.exit.minus(input.entry)
    : input.entry.minus(input.exit);
  return diff.div(input.riskAmount);
}

function computePnl(input: {
  direction: "LONG" | "SHORT";
  entry: Decimal;
  exit: Decimal;
  lotSize: Decimal;
  pair: string;
  accountCurrency: string;
}): Decimal {
  const pipMultiplier = input.pair === "XAUUSD" ? new Decimal(10)
    : input.pair === "USDJPY" || input.pair === "EURJPY" || input.pair === "GBPJPY"
    ? new Decimal(1000)
    : new Decimal(100000);
  const diff = input.direction === "LONG"
    ? input.exit.minus(input.entry)
    : input.entry.minus(input.exit);
  return diff.mul(input.lotSize).mul(pipMultiplier);
}

function computePips(input: {
  direction: "LONG" | "SHORT";
  entry: Decimal;
  exit: Decimal;
  pair: string;
}): Decimal {
  const pipMultiplier = input.pair === "XAUUSD" ? new Decimal(10)
    : input.pair === "USDJPY" || input.pair === "EURJPY" || input.pair === "GBPJPY"
    ? new Decimal(100)
    : new Decimal(10000);
  const diff = input.direction === "LONG"
    ? input.exit.minus(input.entry)
    : input.entry.minus(input.exit);
  return diff.mul(pipMultiplier);
}

function computeRiskAmount(input: {
  entry: Decimal;
  stopLoss: Decimal;
  lotSize: Decimal;
  pair: string;
}): Decimal {
  const pipMultiplier = input.pair === "XAUUSD" ? new Decimal(10)
    : input.pair === "USDJPY" || input.pair === "EURJPY" || input.pair === "GBPJPY"
    ? new Decimal(1000)
    : new Decimal(100000);
  const diff = input.entry.minus(input.stopLoss).abs();
  return diff.mul(input.lotSize).mul(pipMultiplier);
}

function computeRrPlanned(input: {
  direction: "LONG" | "SHORT";
  entry: Decimal;
  stopLoss: Decimal;
  takeProfit: Decimal | null;
}): Decimal | null {
  if (!input.takeProfit) return null;
  const slDist = input.entry.minus(input.stopLoss).abs();
  if (slDist.lte(0)) return null;
  const tpDist = input.direction === "LONG"
    ? input.takeProfit.minus(input.entry)
    : input.entry.minus(input.takeProfit);
  return tpDist.div(slDist);
}

export async function listTrades(filters: TradeFilters = {}) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const where: Prisma.TradeWhereInput = {
    userId,
    ...buildWhereClause(filters),
  };
  const orderBy = buildOrderBy(filters.sort);
  const take = filters.take ?? 50;
  const skip = filters.skip ?? 0;

  const [trades, total] = await Promise.all([
    prisma.trade.findMany({
      where,
      include: TRADE_INCLUDE,
      orderBy,
      take,
      skip,
    }),
    prisma.trade.count({ where }),
  ]);

  return { trades, total };
}

export async function getTrade(id: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.trade.findFirst({
    where: { id, userId },
    include: TRADE_INCLUDE,
  });
}

export async function listOpenTrades() {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.trade.findMany({
    where: { userId, status: "OPEN" },
    include: TRADE_INCLUDE,
    orderBy: { entryTime: "desc" },
  });
}

export async function getTradeStats(filters: {
  accountId?: string;
  dateFrom?: Date;
  dateTo?: Date;
} = {}) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const where: Prisma.TradeWhereInput = {
    userId,
    status: "CLOSED",
  };
  if (filters.accountId) where.accountId = filters.accountId;
  if (filters.dateFrom || filters.dateTo) {
    where.entryTime = {
      ...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
      ...(filters.dateTo ? { lte: filters.dateTo } : {}),
    };
  }

  const trades = await prisma.trade.findMany({
    where,
    select: {
      id: true,
      pair: true,
      pnl: true,
      pnlR: true,
      entryTime: true,
    },
    orderBy: { entryTime: "asc" },
  });

  let wins = 0;
  let losses = 0;
  let pnlTotal = new Decimal(0);
  const pipsTotal = new Decimal(0);
  let rTotal = new Decimal(0);
  let rWin = new Decimal(0);
  let rLoss = new Decimal(0);
  let bestTrade: { id: string; pnl: Decimal } | null = null;
  let worstTrade: { id: string; pnl: Decimal } | null = null;
  const byPair: Record<string, { count: number; pnl: Decimal }> = {};

  for (const trade of trades) {
    const pnl = trade.pnl ? new Decimal(trade.pnl) : new Decimal(0);
    const r = trade.pnlR ? new Decimal(trade.pnlR) : new Decimal(0);
    pnlTotal = pnlTotal.plus(pnl);
    rTotal = rTotal.plus(r);
    if (pnl.gt(0)) {
      wins += 1;
      rWin = rWin.plus(r);
    } else if (pnl.lt(0)) {
      losses += 1;
      rLoss = rLoss.plus(r);
    }
    if (!bestTrade || pnl.gt(bestTrade.pnl)) {
      bestTrade = { id: trade.id, pnl };
    }
    if (!worstTrade || pnl.lt(worstTrade.pnl)) {
      worstTrade = { id: trade.id, pnl };
    }
    const pairStats = byPair[trade.pair] ?? { count: 0, pnl: new Decimal(0) };
    pairStats.count += 1;
    pairStats.pnl = pairStats.pnl.plus(pnl);
    byPair[trade.pair] = pairStats;
  }

  const total = wins + losses;
  const winRate = total > 0 ? (wins / total) * 100 : 0;
  const avgR = trades.length > 0 ? rTotal.toNumber() / trades.length : 0;
  const expectancy = avgR;

  return {
    total: trades.length,
    wins,
    losses,
    winRate,
    pnlTotal: pnlTotal.toString(),
    pipsTotal: pipsTotal.toString(),
    avgR,
    expectancy,
    bestTrade: bestTrade
      ? { id: bestTrade.id, pnl: bestTrade.pnl.toString() }
      : null,
    worstTrade: worstTrade
      ? { id: worstTrade.id, pnl: worstTrade.pnl.toString() }
      : null,
    byPair: Object.fromEntries(
      Object.entries(byPair).map(([k, v]) => [k, { ...v, pnl: v.pnl.toString() }])
    ),
  };
}

export type TradeStats = Awaited<ReturnType<typeof getTradeStats>>;

export async function listRecentTags(limit = 20) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const trades = await prisma.trade.findMany({
    where: { userId },
    select: { tags: true },
    orderBy: { entryTime: "desc" },
    take: 200,
  });
  const counts = new Map<string, number>();
  for (const t of trades) {
    for (const tag of t.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}

export async function createTrade(input: CreateTradeInput) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);

  const account = await prisma.account.findFirst({
    where: { id: input.accountId, userId },
    select: { id: true, currency: true },
  });
  if (!account) {
    throw new Error("Account not found");
  }
  if (input.setupId) {
    const setup = await prisma.setup.findFirst({
      where: { id: input.setupId, userId },
      select: { id: true },
    });
    if (!setup) {
      throw new Error("Setup not found");
    }
  }

  const entry = new Decimal(input.entry);
  const stopLoss = new Decimal(input.stopLoss);
  const takeProfit = input.takeProfit ? new Decimal(input.takeProfit) : null;
  const lotSize = new Decimal(input.lotSize);
  const riskAmount = input.riskAmount
    ? new Decimal(input.riskAmount)
    : computeRiskAmount({
        entry,
        stopLoss,
        lotSize,
        pair: input.pair,
      });
  const rrPlanned = input.rrPlanned
    ? new Decimal(input.rrPlanned)
    : computeRrPlanned({
        direction: input.direction,
        entry,
        stopLoss,
        takeProfit,
      }) ?? new Decimal(0);

  const exit = input.exit ? new Decimal(input.exit) : null;
  const pnl = exit
    ? computePnl({
        direction: input.direction,
        entry,
        exit,
        lotSize,
        pair: input.pair,
        accountCurrency: account.currency,
      })
    : null;
  const pips = exit
    ? computePips({
        direction: input.direction,
        entry,
        exit,
        pair: input.pair,
      })
    : null;
  const pnlR = exit && riskAmount.gt(0)
    ? computeRMultiple({
        direction: input.direction,
        entry,
        exit,
        riskAmount,
      })
    : null;

  const grade =
    input.grade ?? (input.status === "CLOSED"
      ? computeGrade({
          preFlightPassed: input.preFlightPassed,
          confidenceEntry: input.confidenceEntry,
          pnlR: pnlR ? pnlR.toNumber() : null,
        })
      : null);

  const created = await prisma.trade.create({
    data: {
      userId,
      accountId: account.id,
      setupId: input.setupId ?? null,
      pair: input.pair,
      direction: input.direction,
      session: input.session,
      status: input.status,
      entry: entry.toDecimalPlaces(8),
      stopLoss: stopLoss.toDecimalPlaces(8),
      takeProfit: takeProfit ? takeProfit.toDecimalPlaces(8) : null,
      exit: exit ? exit.toDecimalPlaces(8) : null,
      lotSize: lotSize.toDecimalPlaces(3),
      riskPct: new Decimal(input.riskPct).toDecimalPlaces(2),
      riskAmount: riskAmount.toDecimalPlaces(2),
      rrPlanned: rrPlanned.toDecimalPlaces(2),
      rrActual: pnlR ? pnlR.toDecimalPlaces(2) : null,
      pips: pips ? pips.toDecimalPlaces(2) : null,
      pnl: pnl ? pnl.toDecimalPlaces(2) : null,
      pnlR: pnlR ? pnlR.toDecimalPlaces(2) : null,
      htfBias: input.htfBias,
      ltfSetup: input.ltfSetup,
      whyITookThis: input.whyITookThis,
      confidenceEntry: input.confidenceEntry,
      emotionEntry: input.emotionEntry,
      emotionMid: input.emotionMid ?? null,
      emotionClose: input.emotionClose ?? null,
      regretScore: input.regretScore ?? null,
      wouldTakeAgain: input.wouldTakeAgain ?? null,
      lessonsLearned: input.lessonsLearned ?? null,
      tags: input.tags,
      preFlightPassed: input.preFlightPassed,
      preFlightSkips: input.preFlightSkips
        ? (input.preFlightSkips as unknown as Prisma.InputJsonValue)
        : Prisma.JsonNull,
      grade,
      processGrade: grade,
      entryTime: input.entryTime,
      exitTime: input.exitTime ?? null,
      isOpen: input.status === "OPEN",
    },
    include: TRADE_INCLUDE,
  });

  return created;
}

export async function updateTrade(id: string, input: UpdateTradeInput) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);

  const existing = await prisma.trade.findFirst({
    where: { id, userId },
    include: TRADE_INCLUDE,
  });
  if (!existing) throw new Error("Trade not found");

  const isClosed = existing.status === "CLOSED";
  const data: Record<string, unknown> = {};

  if (input.accountId !== undefined) data.account = { connect: { id: input.accountId } };
  if (input.setupId !== undefined) {
    data.setup = input.setupId
      ? { connect: { id: input.setupId } }
      : { disconnect: true };
  }
  if (input.pair !== undefined) data.pair = input.pair;
  if (input.direction !== undefined) data.direction = input.direction;
  if (input.session !== undefined) data.session = input.session;
  if (input.status !== undefined) {
    data.status = input.status;
    data.isOpen = input.status === "OPEN";
  }
  if (!isClosed) {
    if (input.entry !== undefined) {
      data.entry = new Decimal(input.entry).toDecimalPlaces(8);
    }
    if (input.stopLoss !== undefined) {
      data.stopLoss = new Decimal(input.stopLoss).toDecimalPlaces(8);
    }
    if (input.takeProfit !== undefined) {
      data.takeProfit = input.takeProfit
        ? new Decimal(input.takeProfit).toDecimalPlaces(8)
        : null;
    }
    if (input.entryTime !== undefined) data.entryTime = input.entryTime;
  }
  if (input.exit !== undefined) {
    data.exit = input.exit ? new Decimal(input.exit).toDecimalPlaces(8) : null;
  }
  if (input.lotSize !== undefined) {
    data.lotSize = new Decimal(input.lotSize).toDecimalPlaces(3);
  }
  if (input.riskPct !== undefined) {
    data.riskPct = new Decimal(input.riskPct).toDecimalPlaces(2);
  }
  if (input.riskAmount !== undefined) {
    data.riskAmount = input.riskAmount
      ? new Decimal(input.riskAmount).toDecimalPlaces(2)
      : null;
  }
  if (input.rrPlanned !== undefined) {
    data.rrPlanned = input.rrPlanned
      ? new Decimal(input.rrPlanned).toDecimalPlaces(2)
      : null;
  }
  if (input.rrActual !== undefined) {
    data.rrActual = input.rrActual
      ? new Decimal(input.rrActual).toDecimalPlaces(2)
      : null;
  }
  if (input.pips !== undefined) {
    data.pips = input.pips ? new Decimal(input.pips).toDecimalPlaces(2) : null;
  }
  if (input.pnl !== undefined) {
    data.pnl = input.pnl ? new Decimal(input.pnl).toDecimalPlaces(2) : null;
  }
  if (input.pnlR !== undefined) {
    data.pnlR = input.pnlR ? new Decimal(input.pnlR).toDecimalPlaces(2) : null;
  }
  if (input.htfBias !== undefined) data.htfBias = input.htfBias;
  if (input.ltfSetup !== undefined) data.ltfSetup = input.ltfSetup;
  if (input.whyITookThis !== undefined) data.whyITookThis = input.whyITookThis;
  if (input.confidenceEntry !== undefined) {
    data.confidenceEntry = input.confidenceEntry;
  }
  if (input.emotionEntry !== undefined) data.emotionEntry = input.emotionEntry;
  if (input.emotionMid !== undefined) data.emotionMid = input.emotionMid;
  if (input.emotionClose !== undefined) data.emotionClose = input.emotionClose;
  if (input.regretScore !== undefined) data.regretScore = input.regretScore;
  if (input.wouldTakeAgain !== undefined) data.wouldTakeAgain = input.wouldTakeAgain;
  if (input.lessonsLearned !== undefined) {
    data.lessonsLearned = input.lessonsLearned ?? null;
  }
  if (input.tags !== undefined) data.tags = input.tags;
  if (input.preFlightPassed !== undefined) {
    data.preFlightPassed = input.preFlightPassed;
  }
  if (input.preFlightSkips !== undefined) {
    data.preFlightSkips = input.preFlightSkips
      ? (input.preFlightSkips as unknown as Prisma.InputJsonValue)
      : Prisma.JsonNull;
  }
  if (input.exitTime !== undefined) data.exitTime = input.exitTime;
  if (input.grade !== undefined) {
    data.grade = input.grade;
    data.processGrade = input.grade;
  }

  const effectiveEntry = new Decimal(
    (data.entry as Decimal | undefined)?.toString() ?? existing.entry.toString()
  );
  const effectiveStop = new Decimal(
    (data.stopLoss as Decimal | undefined)?.toString() ?? existing.stopLoss.toString()
  );
  const effectiveExit = input.exit !== undefined
    ? input.exit
      ? new Decimal(input.exit)
      : null
    : existing.exit
    ? new Decimal(existing.exit.toString())
    : null;
  const effectiveLot = new Decimal(
    (data.lotSize as Decimal | undefined)?.toString() ?? existing.lotSize.toString()
  );
  const effectivePair = input.pair ?? existing.pair;
  const effectiveDirection = input.direction ?? existing.direction;
  const effectiveStatus = input.status ?? existing.status;
  const effectiveConfidence =
    input.confidenceEntry ?? existing.confidenceEntry;
  const effectivePreFlight =
    input.preFlightPassed ?? existing.preFlightPassed;
  const effectiveTakeProfit = input.takeProfit !== undefined
    ? input.takeProfit
      ? new Decimal(input.takeProfit)
      : null
    : existing.takeProfit
    ? new Decimal(existing.takeProfit.toString())
    : null;
  const effectiveRiskAmount = input.riskAmount !== undefined
    ? input.riskAmount
      ? new Decimal(input.riskAmount)
      : computeRiskAmount({
          entry: effectiveEntry,
          stopLoss: effectiveStop,
          lotSize: effectiveLot,
          pair: effectivePair,
        })
    : existing.riskAmount
    ? new Decimal(existing.riskAmount.toString())
    : computeRiskAmount({
        entry: effectiveEntry,
        stopLoss: effectiveStop,
        lotSize: effectiveLot,
        pair: effectivePair,
      });

  if (effectiveExit && effectiveRiskAmount.gt(0) && data.pnlR === undefined) {
    const r = computeRMultiple({
      direction: effectiveDirection,
      entry: effectiveEntry,
      exit: effectiveExit,
      riskAmount: effectiveRiskAmount,
    });
    data.pnlR = r.toDecimalPlaces(2);
  }
  if (effectiveExit && data.pips === undefined) {
    const pipsVal = computePips({
      direction: effectiveDirection,
      entry: effectiveEntry,
      exit: effectiveExit,
      pair: effectivePair,
    });
    data.pips = pipsVal.toDecimalPlaces(2);
  }
  if (effectiveExit && data.pnl === undefined) {
    const pnlVal = computePnl({
      direction: effectiveDirection,
      entry: effectiveEntry,
      exit: effectiveExit,
      lotSize: effectiveLot,
      pair: effectivePair,
      accountCurrency: existing.account.currency,
    });
    data.pnl = pnlVal.toDecimalPlaces(2);
  }
  if (
    data.rrPlanned === undefined &&
    effectiveTakeProfit
  ) {
    const rr = computeRrPlanned({
      direction: effectiveDirection,
      entry: effectiveEntry,
      stopLoss: effectiveStop,
      takeProfit: effectiveTakeProfit,
    });
    if (rr) {
      data.rrPlanned = rr.toDecimalPlaces(2);
    }
  }

  if (effectiveStatus === "CLOSED" && data.grade === undefined) {
    const pnlRNumber = data.pnlR instanceof Decimal
      ? data.pnlR.toNumber()
      : existing.pnlR
      ? Number(existing.pnlR.toString())
      : null;
    const grade = computeGrade({
      preFlightPassed: effectivePreFlight,
      confidenceEntry: effectiveConfidence,
      pnlR: pnlRNumber,
    });
    data.grade = grade;
    data.processGrade = grade;
  }

  const diff = diffTrade(existing, data as Record<string, unknown>);

  const updated = await prisma.trade.update({
    where: { id: existing.id },
    data: data as Prisma.TradeUpdateInput,
    include: TRADE_INCLUDE,
  });

  if (Object.keys(diff).length > 0) {
    await prisma.tradeEditLog.create({
      data: {
        tradeId: existing.id,
        userId,
        diff: diff as unknown as Prisma.InputJsonValue,
        reason: null,
      },
    });
  }

  return updated;
}

export async function closeTrade(id: string, input: CloseTradeInput) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);

  const existing = await prisma.trade.findFirst({
    where: { id, userId },
    include: TRADE_INCLUDE,
  });
  if (!existing) throw new Error("Trade not found");
  if (existing.status === "CLOSED") {
    throw new Error("Trade is already closed");
  }

  const entry = new Decimal(existing.entry.toString());
  const stopLoss = new Decimal(existing.stopLoss.toString());
  const lotSize = new Decimal(existing.lotSize.toString());
  const exit = new Decimal(input.exit);
  const riskAmount = existing.riskAmount
    ? new Decimal(existing.riskAmount.toString())
    : computeRiskAmount({
        entry,
        stopLoss,
        lotSize,
        pair: existing.pair,
      });

  const pnl = computePnl({
    direction: existing.direction,
    entry,
    exit,
    lotSize,
    pair: existing.pair,
    accountCurrency: existing.account.currency,
  });
  const pipsVal = computePips({
    direction: existing.direction,
    entry,
    exit,
    pair: existing.pair,
  });
  const pnlR = computeRMultiple({
    direction: existing.direction,
    entry,
    exit,
    riskAmount,
  });

  const grade = computeGrade({
    preFlightPassed: existing.preFlightPassed,
    confidenceEntry: existing.confidenceEntry,
    pnlR: pnlR.toNumber(),
  });

  const exitTime = input.exitTime ?? new Date();

  const updated = await prisma.trade.update({
    where: { id: existing.id },
    data: {
      exit: exit.toDecimalPlaces(8),
      pnl: pnl.toDecimalPlaces(2),
      pips: pipsVal.toDecimalPlaces(2),
      pnlR: pnlR.toDecimalPlaces(2),
      rrActual: pnlR.toDecimalPlaces(2),
      status: "CLOSED",
      isOpen: false,
      exitTime,
      regretScore: input.regretScore,
      wouldTakeAgain: input.wouldTakeAgain,
      emotionClose: input.emotionClose,
      lessonsLearned: input.lessonsLearned ?? null,
      grade,
      processGrade: grade,
    },
    include: TRADE_INCLUDE,
  });

  await prisma.tradeEditLog.create({
    data: {
      tradeId: existing.id,
      userId,
      diff: {
        status: { from: "OPEN", to: "CLOSED" },
        exit: { from: null, to: exit.toString() },
        pnl: { from: existing.pnl ? existing.pnl.toString() : null, to: pnl.toString() },
        pnlR: { from: null, to: pnlR.toString() },
        grade: { from: existing.grade, to: grade },
        regretScore: { from: null, to: input.regretScore },
        wouldTakeAgain: { from: null, to: input.wouldTakeAgain },
      } as unknown as Prisma.InputJsonValue,
      reason: "Closed trade",
    },
  });

  return updated;
}

export async function deleteTrade(id: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const existing = await prisma.trade.findFirst({
    where: { id, userId },
    select: { id: true },
  });
  if (!existing) throw new Error("Trade not found");
  await prisma.trade.delete({ where: { id: existing.id } });
  return { id: existing.id };
}

export async function listAccounts() {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.account.findMany({
    where: { userId, archivedAt: null },
    select: {
      id: true,
      name: true,
      type: true,
      currency: true,
      currentBalance: true,
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function listSetups() {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.setup.findMany({
    where: { userId, status: { not: "RETIRED" } },
    select: { id: true, name: true, market: true },
    orderBy: { name: "asc" },
  });
}

export async function addScreenshotToTrade(
  tradeId: string,
  input: {
    url: string;
    width: number;
    height: number;
    fileSize: number;
    mimeType: string;
    role: string;
    originalKey: string;
  }
) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const trade = await prisma.trade.findFirst({
    where: { id: tradeId, userId },
    select: { id: true },
  });
  if (!trade) throw new Error("Trade not found");

  const existing = await prisma.tradeScreenshot.count({
    where: { tradeId: trade.id },
  });
  if (existing >= 5) {
    throw new Error("Maximum 5 screenshots per trade");
  }

  const screenshot = await prisma.screenshot.create({
    data: {
      userId,
      originalKey: input.originalKey,
      width: input.width,
      height: input.height,
      fileSize: input.fileSize,
      mimeType: input.mimeType,
    },
    select: { id: true },
  });

  const link = await prisma.tradeScreenshot.create({
    data: {
      tradeId: trade.id,
      screenshotId: screenshot.id,
      role: input.role as never,
      order: existing,
    },
    include: {
      screenshot: {
        select: {
          id: true,
          originalKey: true,
          thumbnailKey: true,
          mediumKey: true,
          width: true,
          height: true,
          fileSize: true,
          mimeType: true,
          blurhash: true,
        },
      },
    },
  });

  return link;
}

export async function listTradeScreenshots(tradeId: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const trade = await prisma.trade.findFirst({
    where: { id: tradeId, userId },
    select: { id: true },
  });
  if (!trade) throw new Error("Trade not found");
  return prisma.tradeScreenshot.findMany({
    where: { tradeId: trade.id },
    include: {
      screenshot: {
        select: {
          id: true,
          originalKey: true,
          thumbnailKey: true,
          mediumKey: true,
          width: true,
          height: true,
          fileSize: true,
          mimeType: true,
          blurhash: true,
        },
      },
    },
    orderBy: { order: "asc" },
  });
}

export async function removeTradeScreenshot(
  tradeId: string,
  screenshotId: string
) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const trade = await prisma.trade.findFirst({
    where: { id: tradeId, userId },
    select: { id: true },
  });
  if (!trade) throw new Error("Trade not found");
  const link = await prisma.tradeScreenshot.findFirst({
    where: { tradeId: trade.id, screenshotId },
    select: { id: true, screenshotId: true },
  });
  if (!link) throw new Error("Screenshot not found on trade");
  await prisma.tradeScreenshot.delete({ where: { id: link.id } });
  await prisma.screenshot.delete({ where: { id: link.screenshotId } });
  return { id: screenshotId };
}
