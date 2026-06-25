import type { Prisma } from "@prisma/client";
import { Decimal } from "decimal.js";

import { prisma } from "@/lib/db";
import { buildEquityCurve, type EquityCurve } from "@/lib/analytics/equity-curve";
import { calculateKPIs, type KPISet } from "@/lib/analytics/kpis";
import { computeRDistribution, type RDistribution } from "@/lib/analytics/r-distribution";
import { findStreaks, type StreakSummary } from "@/lib/analytics/streaks";
import {
  buildRegimeMatrix,
  detectRegimes,
  type RegimeMatrix,
  type DayRegime,
} from "@/lib/analytics/regime";
import { scanSetupDecay, type DecayScanResult } from "@/lib/analytics/decay";
import { computeRegret, type RegretReport } from "@/lib/analytics/regret";
import {
  aggregateAsymmetry,
  type AsymmetryScoreComponents,
} from "@/lib/analytics/asymmetry";
import { computeRDistribution as _rDist } from "@/lib/analytics/r-distribution";
import { buildTimeInTrade, type TimeInTradeStats } from "@/lib/analytics/time-in-trade";
import { bulkCoinFlipBySetup, type CoinFlipResult } from "@/lib/analytics/coin-flip";
import {
  detectBehaviorTaxFromTrades,
  type BehaviorTaxReport,
} from "@/lib/analytics/behavior-tax";
import type { AnalyticsFilters } from "@/lib/validators/analytics";

void _rDist;

const TRADE_PROJECTION = {
  id: true,
  userId: true,
  accountId: true,
  setupId: true,
  pair: true,
  direction: true,
  session: true,
  status: true,
  entry: true,
  stopLoss: true,
  takeProfit: true,
  exit: true,
  lotSize: true,
  riskPct: true,
  riskAmount: true,
  rrPlanned: true,
  rrActual: true,
  pips: true,
  pnl: true,
  pnlR: true,
  htfBias: true,
  ltfSetup: true,
  whyITookThis: true,
  confidenceEntry: true,
  emotionEntry: true,
  emotionMid: true,
  emotionClose: true,
  regretScore: true,
  wouldTakeAgain: true,
  lessonsLearned: true,
  tags: true,
  preFlightPassed: true,
  preFlightSkips: true,
  processGrade: true,
  grade: true,
  tiltSnapshot: true,
  mindStatePre: true,
  mindStatePost: true,
  isOpen: true,
  voiceNoteUrl: true,
  voiceTranscript: true,
  entryTime: true,
  exitTime: true,
  createdAt: true,
  updatedAt: true,
} as const;

export type AnalyticsTrade = Prisma.TradeGetPayload<{
  select: typeof TRADE_PROJECTION;
}>;

function ensureUserId(userId: string | undefined): string {
  if (!userId) throw new Error("Unauthorized");
  return userId;
}

function rangeDates(
  filters: AnalyticsFilters
): { dateFrom: Date | null; dateTo: Date | null } {
  if (filters.dateFrom || filters.dateTo) {
    return {
      dateFrom: filters.dateFrom ?? null,
      dateTo: filters.dateTo ?? null,
    };
  }
  const now = new Date();
  const to = new Date(now);
  const from = new Date(now);
  switch (filters.range) {
    case "7D":
      from.setDate(from.getDate() - 7);
      break;
    case "30D":
      from.setDate(from.getDate() - 30);
      break;
    case "90D":
      from.setDate(from.getDate() - 90);
      break;
    case "180D":
      from.setDate(from.getDate() - 180);
      break;
    case "365D":
      from.setDate(from.getDate() - 365);
      break;
    case "YTD":
      from.setMonth(0, 1);
      from.setHours(0, 0, 0, 0);
      break;
    case "ALL":
    default:
      return { dateFrom: null, dateTo: null };
  }
  return { dateFrom: from, dateTo: to };
}

function buildWhere(
  userId: string,
  filters: AnalyticsFilters
): Prisma.TradeWhereInput {
  const { dateFrom, dateTo } = rangeDates(filters);
  const where: Prisma.TradeWhereInput = {
    userId,
    status: { not: "CANCELLED" },
  };
  if (filters.accountId) where.accountId = filters.accountId;
  if (filters.setupId) where.setupId = filters.setupId;
  if (filters.pair && filters.pair.length > 0) where.pair = { in: filters.pair };
  if (filters.session && filters.session.length > 0) {
    where.session = { in: filters.session };
  }
  if (filters.direction) where.direction = filters.direction;
  if (filters.tags && filters.tags.length > 0) {
    where.tags = { hasEvery: filters.tags };
  }
  if (dateFrom || dateTo) {
    where.exitTime = {
      ...(dateFrom ? { gte: dateFrom } : {}),
      ...(dateTo ? { lte: dateTo } : {}),
    };
  }
  return where;
}

export interface AnalyticsOverview {
  filters: AnalyticsFilters;
  kpis: KPISet;
  equity: EquityCurve;
  distribution: RDistribution;
  streaks: StreakSummary;
  regimeMatrix: RegimeMatrix;
  dayRegimes: DayRegime[];
  decay: DecayScanResult;
  regret: RegretReport;
  asymmetry: AsymmetryScoreComponents;
  timeInTrade: TimeInTradeStats;
  coinFlips: Array<CoinFlipResult & { setupTag: string }>;
  behaviorTax: BehaviorTaxReport;
  account: {
    id: string;
    name: string;
    currency: string;
    startingBalance: number;
    currentBalance: number;
  } | null;
  primaryCurrency: string;
  rangeDays: number;
  tradeCount: number;
}

export async function getAnalyticsOverview(
  userId: string,
  filters: AnalyticsFilters
): Promise<AnalyticsOverview> {
  ensureUserId(userId);
  const where = buildWhere(userId, filters);

  const [accounts, trades, primaryAccount] = await Promise.all([
    prisma.account.findMany({
      where: { userId, archivedAt: null },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        currency: true,
        startingBalance: true,
        currentBalance: true,
      },
    }),
    prisma.trade.findMany({
      where,
      select: TRADE_PROJECTION,
      orderBy: { exitTime: { sort: "asc", nulls: "last" } },
      take: 2000,
    }),
    prisma.account.findFirst({
      where: { userId, archivedAt: null },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        startingBalance: true,
        currentBalance: true,
        currency: true,
      },
    }),
  ]);

  const startingBalance = primaryAccount
    ? new Decimal(
        primaryAccount.currentBalance?.toString() ??
          primaryAccount.startingBalance.toString()
      ).toNumber()
    : 10000;
  const primaryCurrency = primaryAccount?.currency ?? "USD";

  const kpis = calculateKPIs(trades, { startingBalance });
  const equity = buildEquityCurve(trades, { startingBalance });
  const distribution = computeRDistribution(trades);
  const streaks = findStreaks(trades);
  const dayRegimes = detectRegimes(trades, { daysBack: 90 });
  const regimeMatrix = buildRegimeMatrix(trades, dayRegimes);
  const decay = scanSetupDecay(trades);
  const regret = computeRegret(trades, { limit: 25 });
  const timeInTrade = buildTimeInTrade(trades);
  const coinFlips = bulkCoinFlipBySetup(trades);
  const behaviorTax = detectBehaviorTaxFromTrades(trades, 30);
  const asymmetry = aggregateAsymmetry(trades, {
    expectancy: kpis.expectancy,
    winRate: kpis.winRate,
    avgRR: kpis.payOffRatio,
    sharpe: kpis.sharpe,
    decayResults: decay.results,
  });

  const rangeDays = computeRangeDays(filters);
  const selectedAccount = filters.accountId
    ? (() => {
        const found = accounts.find((a) => a.id === filters.accountId);
        if (!found) return null;
        return {
          id: found.id,
          name: found.name,
          currency: found.currency,
          startingBalance: new Decimal(found.startingBalance.toString()).toNumber(),
          currentBalance: new Decimal(
            found.currentBalance?.toString() ?? found.startingBalance.toString()
          ).toNumber(),
        };
      })()
    : primaryAccount
      ? {
          id: primaryAccount.id,
          name: accounts.find((a) => a.id === primaryAccount.id)?.name ?? "Primary",
          currency: primaryAccount.currency,
          startingBalance: new Decimal(primaryAccount.startingBalance.toString()).toNumber(),
          currentBalance: new Decimal(
            primaryAccount.currentBalance?.toString() ??
              primaryAccount.startingBalance.toString()
          ).toNumber(),
        }
      : null;

  return {
    filters,
    kpis,
    equity,
    distribution,
    streaks,
    regimeMatrix,
    dayRegimes,
    decay,
    regret,
    asymmetry,
    timeInTrade,
    coinFlips,
    behaviorTax,
    account: selectedAccount,
    primaryCurrency,
    rangeDays,
    tradeCount: trades.length,
  };
}

export interface SegmentationRow {
  key: string;
  label: string;
  trades: number;
  wins: number;
  losses: number;
  winRate: number;
  totalR: number;
  avgR: number;
  profitFactor: number;
  totalPnl: number;
  bestTrade: { id: string; pnl: number } | null;
  worstTrade: { id: string; pnl: number } | null;
}

export interface SegmentationReport {
  byPair: SegmentationRow[];
  bySession: SegmentationRow[];
  byDayOfWeek: SegmentationRow[];
  byHour: SegmentationRow[];
  bySetup: SegmentationRow[];
  byDirection: SegmentationRow[];
}

function buildRow(
  key: string,
  label: string,
  list: AnalyticsTrade[]
): SegmentationRow {
  let wins = 0;
  let losses = 0;
  let totalR = new Decimal(0);
  let totalPnl = new Decimal(0);
  let best: { id: string; pnl: number } | null = null;
  let worst: { id: string; pnl: number } | null = null;
  let grossProfit = new Decimal(0);
  let grossLoss = new Decimal(0);
  for (const t of list) {
    const r = t.pnlR ? new Decimal(t.pnlR.toString()).toNumber() : 0;
    const pnl = t.pnl ? new Decimal(t.pnl.toString()).toNumber() : 0;
    totalR = totalR.plus(r);
    totalPnl = totalPnl.plus(pnl);
    if (r > 0) wins += 1;
    if (r < 0) losses += 1;
    if (pnl > 0) grossProfit = grossProfit.plus(pnl);
    if (pnl < 0) grossLoss = grossLoss.plus(Math.abs(pnl));
    if (!best || pnl > best.pnl) best = { id: t.id, pnl };
    if (!worst || pnl < worst.pnl) worst = { id: t.id, pnl };
  }
  const winRate = list.length > 0 ? (wins / list.length) * 100 : 0;
  const avgR = list.length > 0 ? totalR.div(list.length).toNumber() : 0;
  const profitFactor = grossLoss.lte(0)
    ? grossProfit.gt(0)
      ? 99
      : 0
    : grossProfit.div(grossLoss).toNumber();
  return {
    key,
    label,
    trades: list.length,
    wins,
    losses,
    winRate,
    totalR: totalR.toNumber(),
    avgR,
    profitFactor,
    totalPnl: totalPnl.toNumber(),
    bestTrade: best,
    worstTrade: worst,
  };
}

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export async function getSegmentation(
  userId: string,
  filters: AnalyticsFilters
): Promise<SegmentationReport> {
  ensureUserId(userId);
  const where = buildWhere(userId, filters);
  const trades = await prisma.trade.findMany({
    where,
    select: TRADE_PROJECTION,
    orderBy: { exitTime: "asc" },
  });

  const pairMap = new Map<string, AnalyticsTrade[]>();
  const sessionMap = new Map<string, AnalyticsTrade[]>();
  const dowMap = new Map<number, AnalyticsTrade[]>();
  const hourMap = new Map<number, AnalyticsTrade[]>();
  const setupMap = new Map<string, AnalyticsTrade[]>();
  const directionMap = new Map<string, AnalyticsTrade[]>();

  for (const t of trades) {
    const pairList = pairMap.get(t.pair) ?? [];
    pairList.push(t);
    pairMap.set(t.pair, pairList);

    const sList = sessionMap.get(t.session) ?? [];
    sList.push(t);
    sessionMap.set(t.session, sList);

    if (t.exitTime) {
      const d = t.exitTime.getDay();
      const dList = dowMap.get(d) ?? [];
      dList.push(t);
      dowMap.set(d, dList);
      const h = t.exitTime.getHours();
      const hList = hourMap.get(h) ?? [];
      hList.push(t);
      hourMap.set(h, hList);
    }

    const setupKey = t.setupId ?? (t.tags?.[0] ?? "untagged");
    const sList2 = setupMap.get(setupKey) ?? [];
    sList2.push(t);
    setupMap.set(setupKey, sList2);

    const dirList = directionMap.get(t.direction) ?? [];
    dirList.push(t);
    directionMap.set(t.direction, dirList);
  }

  const byPair = Array.from(pairMap.entries())
    .map(([k, list]) => buildRow(k, k, list))
    .sort((a, b) => b.totalR - a.totalR);
  const bySession = Array.from(sessionMap.entries())
    .map(([k, list]) => buildRow(k, k, list))
    .sort((a, b) => b.totalR - a.totalR);
  const byDayOfWeek = Array.from(dowMap.entries())
    .map(([k, list]) =>
      buildRow(String(k), DAY_LABELS[k] ?? String(k), list)
    )
    .sort((a, b) => Number(a.key) - Number(b.key));
  const byHour = Array.from(hourMap.entries())
    .map(([k, list]) =>
      buildRow(String(k), `${String(k).padStart(2, "0")}:00`, list)
    )
    .sort((a, b) => Number(a.key) - Number(b.key));
  const bySetup = Array.from(setupMap.entries())
    .map(([k, list]) => buildRow(k, k, list))
    .sort((a, b) => b.totalR - a.totalR);
  const byDirection = Array.from(directionMap.entries())
    .map(([k, list]) => buildRow(k, k, list))
    .sort((a, b) => b.totalR - a.totalR);

  return {
    byPair,
    bySession,
    byDayOfWeek,
    byHour,
    bySetup,
    byDirection,
  };
}

export interface BehavioralEventRecord {
  id: string;
  type: string;
  severity: number;
  costEst: number;
  tradeId: string | null;
  explanation: string;
  detectedAt: string;
}

export interface BehavioralInsightsReport {
  events: BehavioralEventRecord[];
  inferred: BehaviorTaxReport;
  totalCost: number;
  totalEvents: number;
  byType: Array<{
    type: string;
    label: string;
    count: number;
    totalCost: number;
  }>;
}

export async function getBehavioralEvents(
  userId: string,
  filters: AnalyticsFilters,
  options: { windowDays?: number } = {}
): Promise<BehavioralInsightsReport> {
  ensureUserId(userId);
  const where = buildWhere(userId, filters);
  const trades = await prisma.trade.findMany({
    where,
    select: TRADE_PROJECTION,
    orderBy: { exitTime: "desc" },
    take: 2000,
  });

  const windowDays = options.windowDays ?? 30;
  const cutoff = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);
  const events = await prisma.behavioralEvent.findMany({
    where: { userId, detectedAt: { gte: cutoff } },
    orderBy: { detectedAt: "desc" },
    take: 200,
  });

  const records: BehavioralEventRecord[] = events.map((e) => ({
    id: e.id,
    type: e.type,
    severity: e.severity,
    costEst: e.costEst ? new Decimal(e.costEst.toString()).toNumber() : 0,
    tradeId: e.tradeId,
    explanation: e.explanation,
    detectedAt: e.detectedAt.toISOString(),
  }));

  const inferred = detectBehaviorTaxFromTrades(trades, windowDays);
  const totalCost = records.reduce((s, e) => s + e.costEst, 0);

  const byTypeMap = new Map<
    string,
    { count: number; totalCost: number; label: string }
  >();
  for (const e of records) {
    const cur = byTypeMap.get(e.type) ?? {
      count: 0,
      totalCost: 0,
      label: e.type.replace(/_/g, " ").toLowerCase(),
    };
    cur.count += 1;
    cur.totalCost += e.costEst;
    byTypeMap.set(e.type, cur);
  }
  for (const b of inferred.buckets) {
    const cur = byTypeMap.get(b.type) ?? {
      count: 0,
      totalCost: 0,
      label: b.label,
    };
    cur.count += b.count;
    cur.totalCost += b.totalCost;
    byTypeMap.set(b.type, cur);
  }
  const byType = Array.from(byTypeMap.entries())
    .map(([type, value]) => ({ type, ...value }))
    .sort((a, b) => b.totalCost - a.totalCost);

  return {
    events: records,
    inferred,
    totalCost,
    totalEvents: records.length + inferred.totalEvents,
    byType,
  };
}

export async function getMarketRegimes(
  userId: string,
  filters: AnalyticsFilters
): Promise<{
  dayRegimes: DayRegime[];
  matrix: RegimeMatrix;
}> {
  ensureUserId(userId);
  const where = buildWhere(userId, filters);
  const trades = await prisma.trade.findMany({
    where,
    select: TRADE_PROJECTION,
    orderBy: { exitTime: "asc" },
  });
  const dayRegimes = detectRegimes(trades, { daysBack: 90 });
  const matrix = buildRegimeMatrix(trades, dayRegimes);
  return { dayRegimes, matrix };
}

export async function getSetupDecay(
  userId: string,
  filters: AnalyticsFilters
): Promise<DecayScanResult> {
  ensureUserId(userId);
  const where = buildWhere(userId, filters);
  const trades = await prisma.trade.findMany({
    where,
    select: TRADE_PROJECTION,
    orderBy: { exitTime: "asc" },
  });
  return scanSetupDecay(trades);
}

function computeRangeDays(filters: AnalyticsFilters): number {
  if (filters.dateFrom && filters.dateTo) {
    return Math.max(
      1,
      Math.round(
        (filters.dateTo.getTime() - filters.dateFrom.getTime()) /
          (24 * 60 * 60 * 1000)
      )
    );
  }
  switch (filters.range) {
    case "7D":
      return 7;
    case "30D":
      return 30;
    case "90D":
      return 90;
    case "180D":
      return 180;
    case "365D":
      return 365;
    case "YTD": {
      const start = new Date();
      start.setMonth(0, 1);
      return Math.max(
        1,
        Math.round((Date.now() - start.getTime()) / (24 * 60 * 60 * 1000))
      );
    }
    case "ALL":
    default:
      return 3650;
  }
}
