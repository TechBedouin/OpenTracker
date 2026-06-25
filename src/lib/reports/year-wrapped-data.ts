import { Decimal } from "decimal.js";

import { prisma } from "@/lib/db";

export interface WrappedOverviewSlide {
  totalR: number;
  totalPnl: number;
  startingBalance: number;
  endingBalance: number;
  equityPoints: Array<{ date: string; cumR: number; equity: number }>;
}

export interface WrappedVolumeSlide {
  tradeCount: number;
  pairsCount: number;
  pairs: Array<{ pair: string; count: number }>;
  sessionsCount: number;
  sessions: Array<{ session: string; count: number }>;
  timezonesTouched: number;
}

export interface WrappedPatternSlide {
  byDayOfWeek: Array<{
    day: string;
    label: string;
    trades: number;
    winRate: number;
    totalR: number;
  }>;
  bestDay: { day: string; label: string; winRate: number; trades: number } | null;
  surprise: string;
}

export interface WrappedBreakthroughSlide {
  date: string;
  excerpt: string;
  rule: string;
  beforeWinRate: number;
  afterWinRate: number;
  source: "journal" | "trade";
}

export interface WrappedSetbackSlide {
  worstMonth: { month: number; label: string; totalR: number; trades: number } | null;
  drawdownSeries: Array<{ date: string; cumR: number }>;
  maxDrawdownR: number;
  recovery: { recovered: boolean; recoveredDate: string | null };
}

export interface WrappedHabitSlide {
  journalDays: number;
  journalTotal: number;
  missDays: number;
  longestStreak: number;
  weeklyReviews: number;
}

export interface WrappedPairsSlide {
  byPair: Array<{ pair: string; totalR: number; trades: number; winRate: number }>;
  bestPair: { pair: string; totalR: number; trades: number } | null;
  worstPair: { pair: string; totalR: number; trades: number } | null;
}

export interface WrappedSurprise {
  title: string;
  detail: string;
}

export interface WrappedLetterSlide {
  letter: string;
  wordCount: number;
  signOff: string;
  date: string;
}

export interface WrappedOutroSlide {
  cards: Array<{
    statKey: string;
    statValue: string;
    subtitle: string;
    caption: string;
  }>;
  shareUrl: string | null;
}

export interface YearWrappedData {
  year: number;
  userId: string;
  displayName: string;
  showDollarAmounts?: boolean;
  overview: WrappedOverviewSlide;
  volume: WrappedVolumeSlide;
  pattern: WrappedPatternSlide;
  breakthrough: WrappedBreakthroughSlide | null;
  setback: WrappedSetbackSlide;
  habit: WrappedHabitSlide;
  pairs: WrappedPairsSlide;
  letter: WrappedLetterSlide;
  outro: WrappedOutroSlide;
  surprises: WrappedSurprise[];
  generatedAt: string;
}

const DAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const MONTH_LABELS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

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

function yearRange(year: number): { start: Date; end: Date } {
  const start = new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));
  return { start, end };
}

function detectRule(text: string): string | null {
  if (!text) return null;
  const lower = text.toLowerCase();
  const patterns = [
    /(?:no|don't|won't)\s+(?:trade|take trades?|enter)[^.]{0,60}(?:after|before|past)\s+\d{1,2}\s*(?:pm|am|:)/,
    /(?:one|max(?:imum)?|limit of)\s+(?:trade|entry|setup)[^.]{0,40}(?:a|per)\s+day/,
    /(?:stop|end)\s+(?:trading|for the day)[^.]{0,40}(?:after|once|if)\s/i,
    /(?:rule|rule for|commit(?:ment)?):[^.]{10,120}/i,
    /(?:cut|no more)\s+(?:losses?|revenge)[^.]{0,60}/i,
    /(?:only|just)\s+trade[^.]{0,60}(?:london|ny|asia|morning|open)/i,
  ];
  for (const pattern of patterns) {
    const match = lower.match(pattern);
    if (match) {
      const original = text.slice(
        Math.max(0, (match.index ?? 0)),
        (match.index ?? 0) + match[0].length
      );
      return original.replace(/\s+/g, " ").trim().slice(0, 120);
    }
  }
  return null;
}

function extractExcerpt(text: string, rule: string, maxLen = 220): string {
  const ruleLower = rule.toLowerCase();
  const textLower = text.toLowerCase();
  const idx = textLower.indexOf(ruleLower.split(" ").slice(0, 3).join(" "));
  if (idx >= 0) {
    const start = Math.max(0, idx - 40);
    const end = Math.min(text.length, idx + maxLen);
    return text.slice(start, end).trim();
  }
  return text.slice(0, maxLen).trim();
}

function computeSurprises(opts: {
  byHour: Array<{ hour: number; trades: number; winRate: number; totalR: number }>;
  byDayOfWeek: WrappedPatternSlide["byDayOfWeek"];
  sessionStats: Array<{ session: string; winRate: number; totalR: number; trades: number }>;
  sleepCorrelation: { hours: number; winRateDelta: number } | null;
  preFlightStats: { passedWinRate: number; failedWinRate: number };
}): WrappedSurprise[] {
  const surprises: WrappedSurprise[] = [];

  if (opts.sleepCorrelation) {
    const { hours, winRateDelta } = opts.sleepCorrelation;
    if (Math.abs(winRateDelta) >= 8) {
      const direction = winRateDelta > 0 ? "higher" : "lower";
      surprises.push({
        title: `Sleep moved your win rate`,
        detail: `On days you logged ${hours.toFixed(1)}+ hours of sleep, your win rate was ${Math.abs(
          winRateDelta
        ).toFixed(0)}% ${direction} than your sleep-deprived days.`,
      });
    }
  }

  const bestHour = [...opts.byHour]
    .filter((h) => h.trades >= 5)
    .sort((a, b) => b.totalR - a.totalR)[0];
  if (bestHour && bestHour.totalR > 0) {
    surprises.push({
      title: `Your golden hour`,
      detail: `Trades opened around ${bestHour.hour}:00 UTC carried ${bestHour.totalR.toFixed(
        1
      )}R — your most profitable hour of the year.`,
    });
  }

  if (opts.preFlightStats.passedWinRate > 0) {
    const delta =
      opts.preFlightStats.passedWinRate - opts.preFlightStats.failedWinRate;
    if (Math.abs(delta) >= 10) {
      surprises.push({
        title: `Your pre-flight was load-bearing`,
        detail: `When you ran your full pre-flight checklist, your win rate was ${opts.preFlightStats.passedWinRate.toFixed(
          0
        )}% vs ${opts.preFlightStats.failedWinRate.toFixed(
          0
        )}% when you skipped it. That gap is ${Math.abs(delta).toFixed(0)} points.`,
      });
    }
  }

  const worstSession = [...opts.sessionStats]
    .filter((s) => s.trades >= 8)
    .sort((a, b) => a.totalR - b.totalR)[0];
  if (worstSession && worstSession.totalR < -2) {
    surprises.push({
      title: `The session that bled`,
      detail: `${worstSession.session} cost you ${worstSession.totalR.toFixed(
        1
      )}R across ${worstSession.trades} trades. Cutting it earlier would have changed your year.`,
    });
  }

  return surprises.slice(0, 4);
}

export async function buildYearWrappedData(params: {
  userId: string;
  year: number;
}): Promise<YearWrappedData> {
  const { userId } = params;
  const year = params.year;
  const { start, end } = yearRange(year);

  const [trades, journalEntries, weeklyReviews, user, accounts] =
    await Promise.all([
      prisma.trade.findMany({
        where: {
          userId,
          status: "CLOSED",
          exitTime: { gte: start, lte: end },
        },
        select: {
          id: true,
          pair: true,
          direction: true,
          session: true,
          pnl: true,
          pnlR: true,
          entryTime: true,
          exitTime: true,
          preFlightPassed: true,
          grade: true,
        },
        orderBy: { exitTime: "asc" },
      }),
      prisma.journalEntry.findMany({
        where: { userId, date: { gte: start, lte: end } },
        select: { id: true, date: true, content: true, sleepHours: true },
        orderBy: { date: "asc" },
      }),
      prisma.weeklyReview.findMany({
        where: {
          userId,
          weekStartDate: { gte: start, lte: end },
        },
        select: { id: true, weekStartDate: true },
      }),
      prisma.user.findUnique({
        where: { id: userId },
        select: { name: true, handle: true },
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

  const startingBalance = accounts
    ? new Decimal(accounts.startingBalance.toString()).toNumber()
    : 10000;
  const currency = accounts?.currency ?? "USD";
  const displayName =
    user?.name ?? user?.handle ?? "trader";

  let cumR = new Decimal(0);
  let cumPnl = new Decimal(0);
  const equityPoints: WrappedOverviewSlide["equityPoints"] = [];
  const monthlyBuckets: Array<{ month: number; totalR: Decimal; trades: number }> =
    Array.from({ length: 12 }, (_, i) => ({
      month: i,
      totalR: new Decimal(0),
      trades: 0,
    }));
  const pairMap = new Map<string, { totalR: Decimal; trades: number; wins: number }>();
  const sessionMap = new Map<
    string,
    { totalR: Decimal; trades: number; wins: number }
  >();
  const dowBuckets: Array<{
    day: number;
    label: string;
    trades: number;
    wins: number;
    totalR: Decimal;
  }> = Array.from({ length: 7 }, (_, i) => ({
    day: i,
    label: DAY_LABELS[i] ?? `Day ${i}`,
    trades: 0,
    wins: 0,
    totalR: new Decimal(0),
  }));
  const hourBuckets = new Map<number, { trades: number; wins: number; totalR: number }>();
  const preFlight = { passed: { wins: 0, total: 0 }, failed: { wins: 0, total: 0 } };

  for (const trade of trades) {
    const r = toNumber(trade.pnlR) ?? 0;
    const pnl = toNumber(trade.pnl) ?? 0;
    cumR = cumR.plus(r);
    cumPnl = cumPnl.plus(pnl);
    const exitDate = trade.exitTime ?? trade.entryTime;
    const dateStr = exitDate.toISOString().slice(0, 10);
    equityPoints.push({
      date: dateStr,
      cumR: cumR.toNumber(),
      equity: startingBalance + cumPnl.toNumber(),
    });

    const month = exitDate.getUTCMonth();
    const bucket = monthlyBuckets[month];
    if (bucket) {
      bucket.totalR = bucket.totalR.plus(r);
      bucket.trades += 1;
    }

    const pairEntry = pairMap.get(trade.pair) ?? {
      totalR: new Decimal(0),
      trades: 0,
      wins: 0,
    };
    pairEntry.totalR = pairEntry.totalR.plus(r);
    pairEntry.trades += 1;
    if (r > 0) pairEntry.wins += 1;
    pairMap.set(trade.pair, pairEntry);

    const sessionEntry = sessionMap.get(trade.session) ?? {
      totalR: new Decimal(0),
      trades: 0,
      wins: 0,
    };
    sessionEntry.totalR = sessionEntry.totalR.plus(r);
    sessionEntry.trades += 1;
    if (r > 0) sessionEntry.wins += 1;
    sessionMap.set(trade.session, sessionEntry);

    const dow = exitDate.getUTCDay();
    const dowBucket = dowBuckets[dow];
    if (dowBucket) {
      dowBucket.trades += 1;
      if (r > 0) dowBucket.wins += 1;
      dowBucket.totalR = dowBucket.totalR.plus(r);
    }

    const hour = trade.entryTime.getUTCHours();
    const hourEntry = hourBuckets.get(hour) ?? {
      trades: 0,
      wins: 0,
      totalR: 0,
    };
    hourEntry.trades += 1;
    if (r > 0) hourEntry.wins += 1;
    hourEntry.totalR += r;
    hourBuckets.set(hour, hourEntry);

    if (trade.preFlightPassed) {
      preFlight.passed.total += 1;
      if (r > 0) preFlight.passed.wins += 1;
    } else {
      preFlight.failed.total += 1;
      if (r > 0) preFlight.failed.wins += 1;
    }
  }

  const totalR = cumR.toNumber();
  const totalPnl = cumPnl.toNumber();
  const endingBalance = startingBalance + totalPnl;

  const overview: WrappedOverviewSlide = {
    totalR,
    totalPnl,
    startingBalance,
    endingBalance,
    equityPoints: downsample(equityPoints, 120),
  };

  const pairsArray = Array.from(pairMap.entries()).map(([pair, v]) => ({
    pair,
    count: v.trades,
  }));
  const sessionsArray = Array.from(sessionMap.entries()).map(([session, v]) => ({
    session,
    count: v.trades,
  }));
  const volume: WrappedVolumeSlide = {
    tradeCount: trades.length,
    pairsCount: pairMap.size,
    pairs: pairsArray.sort((a, b) => b.count - a.count),
    sessionsCount: sessionMap.size,
    sessions: sessionsArray.sort((a, b) => b.count - a.count),
    timezonesTouched: 1,
  };

  const byDayOfWeek: WrappedPatternSlide["byDayOfWeek"] = dowBuckets
    .filter((d) => d.trades > 0)
    .map((d) => ({
      day: String(d.day),
      label: d.label,
      trades: d.trades,
      winRate: (d.wins / d.trades) * 100,
      totalR: d.totalR.toNumber(),
    }))
    .sort((a, b) => Number(a.day) - Number(b.day));
  const bestDow = [...byDayOfWeek].sort((a, b) => b.winRate - a.winRate)[0];
  const bestDay = bestDow
    ? {
        day: bestDow.day,
        label: bestDow.label,
        winRate: bestDow.winRate,
        trades: bestDow.trades,
      }
    : null;

  const breakthrough = detectBreakthrough({
    journalEntries,
    trades,
    preFlight,
  });

  const setback = buildSetback(monthlyBuckets, equityPoints);

  const journalDaysSet = new Set(
    journalEntries.map((j) => j.date.toISOString().slice(0, 10))
  );
  const habit: WrappedHabitSlide = {
    journalDays: journalDaysSet.size,
    journalTotal: isLeapYear(year) ? 366 : 365,
    missDays: Math.max(0, (isLeapYear(year) ? 366 : 365) - journalDaysSet.size),
    longestStreak: computeLongestStreak(journalDaysSet, year),
    weeklyReviews: weeklyReviews.length,
  };

  const byPair: WrappedPairsSlide["byPair"] = Array.from(pairMap.entries())
    .map(([pair, v]) => ({
      pair,
      totalR: v.totalR.toNumber(),
      trades: v.trades,
      winRate: v.trades > 0 ? (v.wins / v.trades) * 100 : 0,
    }))
    .sort((a, b) => b.totalR - a.totalR);
  const bestPairEntry = byPair[0];
  const bestPair = bestPairEntry
    ? { pair: bestPairEntry.pair, totalR: bestPairEntry.totalR, trades: bestPairEntry.trades }
    : null;
  const worstPairEntry = byPair[byPair.length - 1];
  const worstPair = worstPairEntry
    ? {
        pair: worstPairEntry.pair,
        totalR: worstPairEntry.totalR,
        trades: worstPairEntry.trades,
      }
    : null;
  const pairs: WrappedPairsSlide = { byPair, bestPair, worstPair };

  const sleepCorrelation = computeSleepCorrelation(journalEntries, trades);
  const sessionStats = sessionsArray.map((s) => {
    const entry = sessionMap.get(s.session);
    return {
      session: s.session,
      winRate:
        entry && entry.trades > 0 ? (entry.wins / entry.trades) * 100 : 0,
      totalR: entry ? entry.totalR.toNumber() : 0,
      trades: s.count,
    };
  });
  const byHour = Array.from(hourBuckets.entries())
    .map(([hour, v]) => ({
      hour,
      trades: v.trades,
      winRate: v.trades > 0 ? (v.wins / v.trades) * 100 : 0,
      totalR: v.totalR,
    }))
    .sort((a, b) => a.hour - b.hour);
  const surprises = computeSurprises({
    byHour,
    byDayOfWeek,
    sessionStats,
    sleepCorrelation,
    preFlightStats: {
      passedWinRate:
        preFlight.passed.total > 0
          ? (preFlight.passed.wins / preFlight.passed.total) * 100
          : 0,
      failedWinRate:
        preFlight.failed.total > 0
          ? (preFlight.failed.wins / preFlight.failed.total) * 100
          : 0,
    },
  });

  const outroCards = buildOutroCards({
    year,
    totalR,
    tradeCount: trades.length,
    pairsCount: pairMap.size,
    bestDay,
    bestPair,
    journalDays: habit.journalDays,
    journalTotal: habit.journalTotal,
    breakthrough,
  });

  const outro: WrappedOutroSlide = {
    cards: outroCards,
    shareUrl: null,
  };

  void currency;

  return {
    year,
    userId,
    displayName,
    overview,
    volume,
    pattern: {
      byDayOfWeek,
      bestDay,
      surprise:
        bestDay && bestDay.winRate > 0
          ? `You traded best on ${bestDay.label}s (${Math.round(
              bestDay.winRate
            )}% win rate).`
          : "The pattern needs more data.",
    },
    breakthrough,
    setback,
    habit,
    pairs,
    letter: {
      letter: "",
      wordCount: 0,
      signOff: `— You, December 31`,
      date: `December 31, ${year}`,
    },
    outro,
    surprises,
    generatedAt: new Date().toISOString(),
  };
}

function downsample<T>(items: T[], target: number): T[] {
  if (items.length <= target) return items;
  const step = items.length / target;
  const out: T[] = [];
  for (let i = 0; i < target; i += 1) {
    const idx = Math.floor(i * step);
    out.push(items[idx] as T);
  }
  out.push(items[items.length - 1] as T);
  return out;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function computeLongestStreak(
  days: Set<string>,
  year: number
): number {
  if (days.size === 0) return 0;
  const sorted = Array.from(days).sort();
  let longest = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = new Date(sorted[i - 1] as string);
    const curr = new Date(sorted[i] as string);
    const diff = Math.round((curr.getTime() - prev.getTime()) / 86_400_000);
    if (diff === 1) {
      current += 1;
      if (current > longest) longest = current;
    } else {
      current = 1;
    }
  }
  void year;
  return longest;
}

function detectBreakthrough(opts: {
  journalEntries: Array<{ id: string; date: Date; content: string }>;
  trades: Array<{
    id: string;
    pnlR: unknown;
    preFlightPassed: boolean;
    exitTime: Date | null;
    entryTime: Date;
  }>;
  preFlight: {
    passed: { wins: number; total: number };
    failed: { wins: number; total: number };
  };
}): WrappedBreakthroughSlide | null {
  for (const entry of opts.journalEntries) {
    const rule = detectRule(entry.content);
    if (!rule) continue;
    const entryDate = entry.date;
    const before = opts.trades.filter(
      (t) => (t.exitTime ?? t.entryTime) < entryDate
    );
    const after = opts.trades.filter(
      (t) => (t.exitTime ?? t.entryTime) >= entryDate
    );
    if (after.length < 10) continue;
    const beforeWinRate =
      before.length > 0
        ? (before.filter((t) => (toNumber(t.pnlR) ?? 0) > 0).length /
            before.length) *
          100
        : 0;
    const afterWinRate =
      after.length > 0
        ? (after.filter((t) => (toNumber(t.pnlR) ?? 0) > 0).length /
            after.length) *
          100
        : 0;
    return {
      date: entryDate.toISOString().slice(0, 10),
      excerpt: extractExcerpt(entry.content, rule),
      rule,
      beforeWinRate,
      afterWinRate,
      source: "journal",
    };
  }

  if (opts.preFlight.passed.total >= 20 && opts.preFlight.failed.total >= 20) {
    const passedWinRate =
      (opts.preFlight.passed.wins / opts.preFlight.passed.total) * 100;
    const failedWinRate =
      (opts.preFlight.failed.wins / opts.preFlight.failed.total) * 100;
    if (passedWinRate - failedWinRate >= 12) {
      return {
        date: new Date().toISOString().slice(0, 10),
        excerpt:
          "Running the pre-flight checklist before every entry became the dividing line of your year.",
        rule: "Run the pre-flight checklist on every trade",
        beforeWinRate: failedWinRate,
        afterWinRate: passedWinRate,
        source: "trade",
      };
    }
  }
  return null;
}

function buildSetback(
  monthly: Array<{ month: number; totalR: Decimal; trades: number }>,
  equity: Array<{ date: string; cumR: number }>
): WrappedSetbackSlide {
  const worstMonthBucket = [...monthly]
    .filter((m) => m.trades > 0)
    .sort((a, b) => a.totalR.minus(b.totalR).toNumber())[0];

  const worstMonth = worstMonthBucket
    ? {
        month: worstMonthBucket.month,
        label: MONTH_LABELS[worstMonthBucket.month] ?? `Month ${worstMonthBucket.month + 1}`,
        totalR: worstMonthBucket.totalR.toNumber(),
        trades: worstMonthBucket.trades,
      }
    : null;

  let peak = 0;
  let maxDD = 0;
  for (const point of equity) {
    if (point.cumR > peak) peak = point.cumR;
    const dd = peak - point.cumR;
    if (dd > maxDD) maxDD = dd;
  }

  const drawdownSeries = equity.map((p) => ({
    date: p.date,
    cumR: p.cumR - peak,
  }));

  const troughIdx = drawdownSeries.reduce(
    (minIdx, p, i, arr) =>
      p.cumR < (arr[minIdx]?.cumR ?? 0) ? i : minIdx,
    0
  );
  let recoveredDate: string | null = null;
  for (let i = troughIdx + 1; i < equity.length; i += 1) {
    const point = equity[i];
    if (point && point.cumR >= peak) {
      recoveredDate = point.date;
      break;
    }
  }

  return {
    worstMonth,
    drawdownSeries,
    maxDrawdownR: maxDD,
    recovery: {
      recovered: recoveredDate !== null,
      recoveredDate,
    },
  };
}

function computeSleepCorrelation(
  journal: Array<{ date: Date; sleepHours: number | null }>,
  trades: Array<{ entryTime: Date; pnlR: unknown }>
): { hours: number; winRateDelta: number } | null {
  const sleepByDay = new Map<string, number>();
  for (const j of journal) {
    if (j.sleepHours === null) continue;
    sleepByDay.set(j.date.toISOString().slice(0, 10), j.sleepHours);
  }
  if (sleepByDay.size < 20) return null;
  const rested: number[] = [];
  const tired: number[] = [];
  const medianSleep = Array.from(sleepByDay.values()).sort((a, b) => a - b)[
    Math.floor(sleepByDay.size / 2)
  ];
  if (medianSleep === undefined) return null;
  for (const trade of trades) {
    const day = trade.entryTime.toISOString().slice(0, 10);
    const sleep = sleepByDay.get(day);
    if (sleep === undefined) continue;
    const r = toNumber(trade.pnlR);
    if (r === null) continue;
    if (sleep >= medianSleep) rested.push(r);
    else tired.push(r);
  }
  if (rested.length < 10 || tired.length < 10) return null;
  const restedWr =
    (rested.filter((r) => r > 0).length / rested.length) * 100;
  const tiredWr = (tired.filter((r) => r > 0).length / tired.length) * 100;
  return {
    hours: medianSleep,
    winRateDelta: restedWr - tiredWr,
  };
}

function buildOutroCards(opts: {
  year: number;
  totalR: number;
  tradeCount: number;
  pairsCount: number;
  bestDay: { label: string; winRate: number } | null;
  bestPair: { pair: string; totalR: number } | null;
  journalDays: number;
  journalTotal: number;
  breakthrough: WrappedBreakthroughSlide | null;
}): WrappedOutroSlide["cards"] {
  const fmt = (n: number) => (n >= 0 ? `+${n.toFixed(1)}R` : `${n.toFixed(1)}R`);
  return [
    {
      statKey: "year-r",
      statValue: fmt(opts.totalR),
      subtitle: `${opts.year} in R`,
      caption: `${opts.tradeCount} trades · ${opts.pairsCount} pairs`,
    },
    {
      statKey: "best-day",
      statValue: opts.bestDay ? `${Math.round(opts.bestDay.winRate)}%` : "—",
      subtitle: opts.bestDay ? `Best day · ${opts.bestDay.label}s` : "Best day",
      caption: `${opts.year} win rate`,
    },
    {
      statKey: "best-pair",
      statValue: opts.bestPair ? fmt(opts.bestPair.totalR) : "—",
      subtitle: opts.bestPair ? `Your pair · ${opts.bestPair.pair}` : "Your pair",
      caption: `${opts.year} P&L by instrument`,
    },
    {
      statKey: "journal-habit",
      statValue: `${opts.journalDays}/${opts.journalTotal}`,
      subtitle: "Journaling days",
      caption: `You showed up ${Math.round(
        (opts.journalDays / Math.max(1, opts.journalTotal)) * 100
      )}% of the year`,
    },
    {
      statKey: "volume",
      statValue: String(opts.tradeCount),
      subtitle: "Trades taken",
      caption: `Across ${opts.pairsCount} pairs`,
    },
    {
      statKey: "breakthrough",
      statValue: opts.breakthrough ? "1 rule" : "1 year",
      subtitle: opts.breakthrough
        ? `Breakthrough · ${opts.breakthrough.date}`
        : "Breakthrough",
      caption: opts.breakthrough
        ? `"${opts.breakthrough.rule}"`
        : "You kept showing up",
    },
  ];
}

export { MONTH_LABELS, DAY_LABELS };
