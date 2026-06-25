import { Decimal } from "decimal.js";
import type { Prisma, Trade } from "@prisma/client";

import { prisma } from "@/lib/db";
import { aiComplete } from "@/lib/ai";
import {
  buildEquityCurve,
  type EquityCurve,
} from "@/lib/analytics/equity-curve";
import { calculateKPIs, type KPISet } from "@/lib/analytics/kpis";
import { PAIR_LABELS } from "@/lib/validators/trade";
import {
  type ReportBranding,
  type ReportFilters,
  type ReportSection,
  SECTION_LABELS,
} from "@/lib/validators/reports";

export interface GenerateReportInput {
  userId: string;
  type: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY" | "CUSTOM";
  dateRangeStart: Date;
  dateRangeEnd: Date;
  sections: ReportSection[];
  branding?: ReportBranding;
  filters?: ReportFilters;
  templateId?: string;
}

export interface ReportKpiPayload {
  totalTrades: number;
  wins: number;
  losses: number;
  breakEven: number;
  winRate: number;
  profitFactor: number;
  expectancy: number;
  totalPnl: number;
  totalR: number;
  maxDrawdownPct: number;
  avgWinR: number;
  avgLossR: number;
  sharpe: number;
  sortino: number;
  bestTrade: { id: string; pnl: number } | null;
  worstTrade: { id: string; pnl: number } | null;
}

export interface ReportEquityPayload {
  points: EquityCurve["points"];
  startingBalance: number;
  endingBalance: number;
  totalPnl: number;
  totalR: number;
  maxDrawdownPct: number;
}

export interface ReportTradeRow {
  id: string;
  pair: string;
  pairLabel: string;
  direction: "LONG" | "SHORT";
  session: string;
  entryTime: string;
  exitTime: string | null;
  pnl: number | null;
  pnlR: number | null;
  grade: string | null;
  whyITookThis: string;
}

export interface ReportJournalExcerpt {
  id: string;
  date: string;
  excerpt: string;
  moodScore: number | null;
}

export interface ReportAiCommentary {
  headline: string;
  body: string;
  model: string;
}

export interface ReportCalendarDay {
  date: string;
  netR: number;
  pnl: number;
  trades: number;
}

export interface GeneratedReportData {
  type: GenerateReportInput["type"];
  dateRangeStart: Date;
  dateRangeEnd: Date;
  sections: ReportSection[];
  branding: ReportBranding;
  filters: ReportFilters;
  kpis: ReportKpiPayload;
  equity: ReportEquityPayload;
  trades: ReportTradeRow[];
  journal: ReportJournalExcerpt[];
  aiCommentary: ReportAiCommentary | null;
  calendar: ReportCalendarDay[];
  currency: string;
  authorName: string | null;
  sectionPayloads: Record<
    string,
    | ReportKpiPayload
    | ReportEquityPayload
    | ReportTradeRow[]
    | ReportJournalExcerpt[]
    | ReportAiCommentary
    | ReportCalendarDay[]
    | null
  >;
}

const TRADE_SELECT = {
  id: true,
  pair: true,
  direction: true,
  session: true,
  status: true,
  entry: true,
  stopLoss: true,
  takeProfit: true,
  exit: true,
  lotSize: true,
  riskAmount: true,
  pnl: true,
  pnlR: true,
  pips: true,
  whyITookThis: true,
  confidenceEntry: true,
  preFlightPassed: true,
  grade: true,
  entryTime: true,
  exitTime: true,
  tags: true,
  accountId: true,
} satisfies Prisma.TradeSelect;

type ReportTrade = Prisma.TradeGetPayload<{ select: typeof TRADE_SELECT }>;

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  if (typeof (value as { toNumber?: () => number }).toNumber === "function") {
    return (value as { toNumber: () => number }).toNumber();
  }
  return null;
}

function buildWhere(
  userId: string,
  start: Date,
  end: Date,
  filters?: ReportFilters
): Prisma.TradeWhereInput {
  const where: Prisma.TradeWhereInput = {
    userId,
    status: { not: "CANCELLED" },
    exitTime: { gte: start, lte: end },
  };
  if (filters?.accountId) where.accountId = filters.accountId;
  if (filters?.setupId) where.setupId = filters.setupId;
  if (filters?.pair && filters.pair.length > 0) {
    where.pair = { in: filters.pair as never };
  }
  if (filters?.session) where.session = filters.session;
  if (filters?.direction) where.direction = filters.direction;
  if (filters?.tags && filters.tags.length > 0) {
    where.tags = { hasEvery: filters.tags };
  }
  return where;
}

function kpisToPayload(kpis: KPISet): ReportKpiPayload {
  return {
    totalTrades: kpis.totalTrades,
    wins: kpis.wins,
    losses: kpis.losses,
    breakEven: kpis.breakEven,
    winRate: kpis.winRate,
    profitFactor: kpis.profitFactor,
    expectancy: kpis.expectancy,
    totalPnl: kpis.totalPnl,
    totalR: kpis.totalR,
    maxDrawdownPct: kpis.maxDrawdownPct,
    avgWinR: kpis.avgWinR,
    avgLossR: kpis.avgLossR,
    sharpe: kpis.sharpe,
    sortino: kpis.sortino,
    bestTrade: kpis.bestTrade,
    worstTrade: kpis.worstTrade,
  };
}

function tradesToRows(trades: ReportTrade[]): ReportTradeRow[] {
  return trades
    .slice()
    .sort(
      (a, b) =>
        (b.exitTime ?? b.entryTime).getTime() -
        (a.exitTime ?? a.entryTime).getTime()
    )
    .map((t) => ({
      id: t.id,
      pair: t.pair,
      pairLabel: PAIR_LABELS[t.pair] ?? t.pair,
      direction: t.direction,
      session: t.session,
      entryTime: t.entryTime.toISOString(),
      exitTime: t.exitTime ? t.exitTime.toISOString() : null,
      pnl: toNumber(t.pnl),
      pnlR: toNumber(t.pnlR),
      grade: t.grade,
      whyITookThis: t.whyITookThis,
    }));
}

function buildCalendar(
  trades: ReportTrade[],
  start: Date,
  end: Date
): ReportCalendarDay[] {
  const map = new Map<
    string,
    { netR: number; pnl: number; trades: number }
  >();
  for (const t of trades) {
    const exit = t.exitTime ?? t.entryTime;
    const day = exit.toISOString().slice(0, 10);
    const r = toNumber(t.pnlR) ?? 0;
    const pnl = toNumber(t.pnl) ?? 0;
    const existing = map.get(day) ?? { netR: 0, pnl: 0, trades: 0 };
    existing.netR += r;
    existing.pnl += pnl;
    existing.trades += 1;
    map.set(day, existing);
  }
  const days: ReportCalendarDay[] = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    const key = cursor.toISOString().slice(0, 10);
    const entry = map.get(key);
    days.push({
      date: key,
      netR: entry ? entry.netR : 0,
      pnl: entry ? entry.pnl : 0,
      trades: entry ? entry.trades : 0,
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (days.length > 1200) break;
  }
  return days;
}

async function generateAiCommentary(
  kpis: ReportKpiPayload,
  trades: ReportTradeRow[],
  journal: ReportJournalExcerpt[],
  type: GenerateReportInput["type"]
): Promise<ReportAiCommentary | null> {
  if (trades.length === 0 && journal.length === 0) return null;
  const topTrades = trades.slice(0, 8);
  const journalSample = journal.slice(0, 3).map((j) => j.excerpt).join(" ");
  const system =
    "You are the AI coach for a retail forex trader. Write a single confident insight for a trading report. Second person. Specific numbers. No exclamation marks. Headline under 12 words. Body 2-3 sentences. No platitudes.";
  const prompt = `Report type: ${type}.
Trades in period: ${kpis.totalTrades}. Win rate: ${kpis.winRate.toFixed(1)}%. Profit factor: ${kpis.profitFactor.toFixed(2)}. Expectancy: ${kpis.expectancy.toFixed(2)}R. Net P&L: ${kpis.totalPnl.toFixed(0)}. Max drawdown: ${kpis.maxDrawdownPct.toFixed(1)}%.
Top trades (most recent): ${topTrades
      .map(
        (t) =>
          `${t.pairLabel} ${t.direction} ${t.pnlR ? `${t.pnlR.toFixed(2)}R` : "open"}`
      )
      .join(", ")}.
Journal context: ${journalSample.slice(0, 600)}.

Write one headline (no quotes, under 12 words) and a 2-3 sentence body that names the single most important pattern in this period. Return as JSON: {"headline":"...","body":"..."}`;

  try {
    const response = await aiComplete({
      system,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.5,
      maxTokens: 280,
    });
    const text = response.content.trim();
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]) as {
          headline?: string;
          body?: string;
        };
        if (parsed.headline && parsed.body) {
          return {
            headline: parsed.headline.slice(0, 120),
            body: parsed.body.slice(0, 600),
            model: response.model,
          };
        }
      } catch {
        // fall through
      }
    }
    const firstLine = text.split("\n")[0] ?? text.slice(0, 120);
    return {
      headline: firstLine.replace(/["_*]/g, "").slice(0, 120),
      body: text.slice(0, 600),
      model: response.model,
    };
  } catch {
    return null;
  }
}

export async function generateReport(
  input: GenerateReportInput
): Promise<GeneratedReportData> {
  const branding: ReportBranding = input.branding ?? {
    accent: "#3B82F6",
    showLogo: true,
    showWatermark: true,
  };
  const filters: ReportFilters = input.filters ?? {};

  const [account, user, trades, journalEntries] = await Promise.all([
    prisma.account.findFirst({
      where: { userId: input.userId, archivedAt: null },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        startingBalance: true,
        currentBalance: true,
        currency: true,
      },
    }),
    prisma.user.findUnique({
      where: { id: input.userId },
      select: { name: true, handle: true, currency: true },
    }),
    prisma.trade.findMany({
      where: buildWhere(input.userId, input.dateRangeStart, input.dateRangeEnd, filters),
      select: TRADE_SELECT,
      orderBy: { exitTime: { sort: "asc", nulls: "last" } },
      take: 5000,
    }),
    prisma.journalEntry.findMany({
      where: {
        userId: input.userId,
        date: { gte: input.dateRangeStart, lte: input.dateRangeEnd },
      },
      select: {
        id: true,
        date: true,
        content: true,
        moodScore: true,
      },
      orderBy: { date: "desc" },
      take: 20,
    }),
  ]);

  const startingBalance = account
    ? new Decimal(account.currentBalance?.toString() ?? account.startingBalance.toString()).toNumber()
    : 10000;
  const currency = account?.currency ?? user?.currency ?? "USD";
  const authorName = input.branding?.authorName ?? user?.name ?? null;

  const kpis = calculateKPIs(trades as unknown as Trade[], { startingBalance });
  const equity = buildEquityCurve(trades as unknown as Trade[], { startingBalance });

  const tradeRows = tradesToRows(trades);
  const journal: ReportJournalExcerpt[] = journalEntries.map((j) => ({
    id: j.id,
    date: j.date.toISOString().slice(0, 10),
    excerpt: j.content.slice(0, 320).trim(),
    moodScore: j.moodScore,
  }));

  const calendar = buildCalendar(
    trades,
    input.dateRangeStart,
    input.dateRangeEnd
  );

  const enabledTypes = new Set(
    input.sections.filter((s) => s.enabled).map((s) => s.type)
  );

  let aiCommentary: ReportAiCommentary | null = null;
  if (enabledTypes.has("AI_COMMENTARY")) {
    aiCommentary = await generateAiCommentary(
      kpisToPayload(kpis),
      tradeRows,
      journal,
      input.type
    );
  }

  const sectionPayloads: GeneratedReportData["sectionPayloads"] = {};
  for (const section of input.sections) {
    if (!section.enabled) {
      sectionPayloads[section.type] = null;
      continue;
    }
    switch (section.type) {
      case "EQUITY":
        sectionPayloads[section.type] = {
          points: equity.points,
          startingBalance: equity.startingBalance,
          endingBalance: equity.endingBalance,
          totalPnl: equity.totalPnl,
          totalR: equity.totalR,
          maxDrawdownPct: equity.maxDrawdownPct,
        } satisfies ReportEquityPayload;
        break;
      case "KPIS":
        sectionPayloads[section.type] = kpisToPayload(kpis) satisfies ReportKpiPayload;
        break;
      case "TRADES":
        sectionPayloads[section.type] = tradeRows satisfies ReportTradeRow[];
        break;
      case "JOURNAL":
        sectionPayloads[section.type] = journal satisfies ReportJournalExcerpt[];
        break;
      case "AI_COMMENTARY":
        sectionPayloads[section.type] = aiCommentary;
        break;
      case "CALENDAR":
        sectionPayloads[section.type] = calendar satisfies ReportCalendarDay[];
        break;
      default:
        sectionPayloads[section.type] = null;
    }
  }

  return {
    type: input.type,
    dateRangeStart: input.dateRangeStart,
    dateRangeEnd: input.dateRangeEnd,
    sections: input.sections,
    branding,
    filters,
    kpis: kpisToPayload(kpis),
    equity: {
      points: equity.points,
      startingBalance: equity.startingBalance,
      endingBalance: equity.endingBalance,
      totalPnl: equity.totalPnl,
      totalR: equity.totalR,
      maxDrawdownPct: equity.maxDrawdownPct,
    },
    trades: tradeRows,
    journal,
    aiCommentary,
    calendar,
    currency,
    authorName,
    sectionPayloads,
  };
}

export function defaultSectionsForType(
  type: GenerateReportInput["type"]
): ReportSection[] {
  const map: Record<GenerateReportInput["type"], ReportSection[]> = {
    DAILY: [
      { type: "KPIS", enabled: true, options: {} },
      { type: "EQUITY", enabled: true, options: {} },
      { type: "TRADES", enabled: true, options: {} },
      { type: "AI_COMMENTARY", enabled: true, options: {} },
    ],
    WEEKLY: [
      { type: "KPIS", enabled: true, options: {} },
      { type: "EQUITY", enabled: true, options: {} },
      { type: "TRADES", enabled: true, options: {} },
      { type: "JOURNAL", enabled: true, options: {} },
      { type: "AI_COMMENTARY", enabled: true, options: {} },
    ],
    MONTHLY: [
      { type: "KPIS", enabled: true, options: {} },
      { type: "EQUITY", enabled: true, options: {} },
      { type: "CALENDAR", enabled: true, options: {} },
      { type: "TRADES", enabled: true, options: {} },
      { type: "JOURNAL", enabled: true, options: {} },
      { type: "AI_COMMENTARY", enabled: true, options: {} },
    ],
    YEARLY: [
      { type: "EQUITY", enabled: true, options: {} },
      { type: "KPIS", enabled: true, options: {} },
      { type: "CALENDAR", enabled: true, options: {} },
      { type: "JOURNAL", enabled: true, options: {} },
      { type: "AI_COMMENTARY", enabled: true, options: {} },
    ],
    CUSTOM: [
      { type: "KPIS", enabled: true, options: {} },
      { type: "EQUITY", enabled: true, options: {} },
      { type: "TRADES", enabled: true, options: {} },
    ],
  };
  return map[type].map((s) => ({
    ...s,
    title: SECTION_LABELS[s.type],
  }));
}

export function dateRangeForType(
  type: GenerateReportInput["type"],
  reference: Date = new Date()
): { start: Date; end: Date } {
  const end = new Date(reference);
  end.setUTCHours(23, 59, 59, 999);
  switch (type) {
    case "DAILY": {
      const start = new Date(reference);
      start.setUTCHours(0, 0, 0, 0);
      return { start, end };
    }
    case "WEEKLY": {
      const start = new Date(reference);
      start.setUTCDate(start.getUTCDate() - 6);
      start.setUTCHours(0, 0, 0, 0);
      return { start, end };
    }
    case "MONTHLY": {
      const start = new Date(reference);
      start.setUTCDate(1);
      start.setUTCHours(0, 0, 0, 0);
      return { start, end };
    }
    case "YEARLY": {
      const start = new Date(Date.UTC(reference.getUTCFullYear(), 0, 1));
      return { start, end };
    }
    default: {
      const start = new Date(reference);
      start.setUTCDate(start.getUTCDate() - 30);
      start.setUTCHours(0, 0, 0, 0);
      return { start, end };
    }
  }
}
