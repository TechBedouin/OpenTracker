import type { Prisma, DailyRitual } from '@prisma/client';

import { prisma } from '@/lib/db';
import { auth } from '@/lib/auth';
import {
  calculateProcessScoreBreakdown,
  type ProcessScoreBreakdown,
} from '@/lib/goals/process-score';
import { calculateStreak, type StreakLog, type StreakResult } from '@/lib/goals/streaks';
import {
  DEFAULT_MILESTONES,
  checkProcessGate,
  buildMilestoneRows,
  findNextMilestone,
  findCurrentMilestone,
  milestoneProgress,
  type ProcessGate,
  type ProcessGateContext,
} from '@/lib/goals/milestones';
import {
  findHabitCorrelations,
  type HabitCorrelation,
  type HabitLogPoint,
  type TradeDayPoint,
} from '@/lib/goals/correlation';
import type {
  CreateGoalInput,
  UpdateGoalInput,
  MorningRitualInput,
  EveningRitualInput,
  WeeklyReviewInput,
  HabitLogInput,
  GoalFilters,
} from '@/lib/validators/goals';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const FREEZES_PER_MONTH = 2;

function ensureUserId(userId: string | undefined): string {
  if (!userId) throw new Error('Unauthorized');
  return userId;
}

function toUtcMidnight(date: Date): Date {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

function dateKey(date: Date): string {
  return toUtcMidnight(date).toISOString().slice(0, 10);
}

function daysAgoUtc(n: number): Date {
  const d = toUtcMidnight(new Date());
  d.setUTCDate(d.getUTCDate() - n);
  return d;
}

export const GOAL_INCLUDE = {
  habitLogs: {
    orderBy: { date: 'desc' as const },
    take: 400,
  },
  streaks: true,
  _count: { select: { habitLogs: true } },
} satisfies Prisma.GoalInclude;

export type GoalWithRelations = Prisma.GoalGetPayload<{
  include: typeof GOAL_INCLUDE;
}>;

export function serializeGoal(goal: GoalWithRelations) {
  return {
    id: goal.id,
    title: goal.title,
    description: goal.description,
    type: goal.type,
    target: goal.target !== null ? Number(goal.target) : null,
    unit: goal.unit,
    frequency: goal.frequency,
    category: goal.category,
    isAiSuggested: goal.isAiSuggested,
    isActive: goal.isActive,
    color: goal.color,
    icon: goal.icon,
    successCriteria: goal.successCriteria,
    startDate: goal.startDate.toISOString(),
    endDate: goal.endDate ? goal.endDate.toISOString() : null,
    createdAt: goal.createdAt.toISOString(),
    logCount: goal._count.habitLogs,
    streak: goal.streaks[0]
      ? {
          current: goal.streaks[0].currentLength,
          longest: goal.streaks[0].longestLength,
          freezesAvailable: goal.streaks[0].freezesAvailable,
          freezesUsed: goal.streaks[0].freezesUsed,
        }
      : null,
    recentLogs: goal.habitLogs.slice(0, 60).map((log) => ({
      id: log.id,
      date: log.date.toISOString(),
      value: log.value !== null ? Number(log.value) : null,
      completed: log.completed,
      isFreezeDay: log.isFreezeDay,
      notes: log.notes,
    })),
  };
}

function buildGoalWhere(userId: string, filters: GoalFilters): Prisma.GoalWhereInput {
  const where: Prisma.GoalWhereInput = { userId };
  if (filters.category) where.category = filters.category;
  if (filters.active === 'true') where.isActive = true;
  if (filters.active === 'false') where.isActive = false;
  if (filters.search && filters.search.length > 0) {
    where.OR = [
      { title: { contains: filters.search, mode: 'insensitive' } },
      { description: { contains: filters.search, mode: 'insensitive' } },
    ];
  }
  return where;
}

export async function listGoals(filters: GoalFilters = {}) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const goals = await prisma.goal.findMany({
    where: buildGoalWhere(userId, filters),
    include: GOAL_INCLUDE,
    orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
  });
  return goals.map(serializeGoal);
}

export async function getGoal(id: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const goal = await prisma.goal.findFirst({
    where: { id, userId },
    include: GOAL_INCLUDE,
  });
  return goal ? serializeGoal(goal) : null;
}

export async function createGoalRecord(userId: string, data: CreateGoalInput) {
  const startDate = data.startDate ?? new Date();
  const goal = await prisma.goal.create({
    data: {
      userId,
      title: data.title,
      description: data.description ?? null,
      type: data.type,
      target: data.target ?? null,
      unit: data.unit ?? null,
      frequency: data.frequency,
      category: data.category,
      isAiSuggested: data.isAiSuggested ?? false,
      isActive: true,
      startDate,
      endDate: data.endDate ?? null,
      successCriteria: data.successCriteria ?? null,
      color: data.color,
      icon: data.icon ?? null,
    },
  });
  await prisma.streak
    .create({
      data: {
        userId,
        goalId: goal.id,
        freezesAvailable: FREEZES_PER_MONTH,
        freezeMonth: new Date().toISOString().slice(0, 7),
      },
    })
    .catch(() => undefined);
  return goal;
}

export async function updateGoalRecord(userId: string, goalId: string, data: UpdateGoalInput) {
  const existing = await prisma.goal.findFirst({
    where: { id: goalId, userId },
    select: { id: true },
  });
  if (!existing) throw new Error('Goal not found');
  const updateData: Prisma.GoalUpdateInput = {};
  if (data.title !== undefined) updateData.title = data.title;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.type !== undefined) updateData.type = data.type;
  if (data.target !== undefined) updateData.target = data.target;
  if (data.unit !== undefined) updateData.unit = data.unit;
  if (data.frequency !== undefined) updateData.frequency = data.frequency;
  if (data.category !== undefined) updateData.category = data.category;
  if (data.successCriteria !== undefined) updateData.successCriteria = data.successCriteria;
  if (data.color !== undefined) updateData.color = data.color;
  if (data.icon !== undefined) updateData.icon = data.icon;
  if (data.isActive !== undefined) updateData.isActive = data.isActive;
  if (data.endDate !== undefined) updateData.endDate = data.endDate;
  return prisma.goal.update({ where: { id: existing.id }, data: updateData });
}

export async function deleteGoalRecord(userId: string, goalId: string) {
  const existing = await prisma.goal.findFirst({
    where: { id: goalId, userId },
    select: { id: true },
  });
  if (!existing) throw new Error('Goal not found');
  await prisma.goal.delete({ where: { id: existing.id } });
  return { id: existing.id };
}

export async function logHabitCompletion(userId: string, goalId: string, data: HabitLogInput) {
  const goal = await prisma.goal.findFirst({
    where: { id: goalId, userId },
    select: { id: true, type: true, target: true },
  });
  if (!goal) throw new Error('Goal not found');

  const date = data.date ? toUtcMidnight(data.date) : toUtcMidnight(new Date());
  const value = data.value ?? null;
  let completed = data.completed;
  if (goal.type === 'VALUE' && goal.target !== null && value !== null) {
    completed = value >= Number(goal.target);
  }
  if (goal.type === 'COUNT' && goal.target !== null && value !== null) {
    completed = value >= Number(goal.target);
  }
  if (goal.type === 'DURATION' && goal.target !== null && value !== null) {
    completed = value >= Number(goal.target);
  }

  const log = await prisma.habitLog.upsert({
    where: { goalId_date: { goalId, date } },
    create: {
      goalId,
      userId,
      date,
      value: value !== null ? value : undefined,
      completed,
      isFreezeDay: data.isFreezeDay ?? false,
      notes: data.notes ?? null,
    },
    update: {
      value: value !== null ? value : undefined,
      completed,
      isFreezeDay: data.isFreezeDay ?? false,
      notes: data.notes ?? null,
    },
  });

  await refreshGoalStreak(userId, goalId);
  return log;
}

async function refreshGoalStreak(userId: string, goalId: string) {
  const logs = await prisma.habitLog.findMany({
    where: { goalId, userId },
    select: { date: true, completed: true, isFreezeDay: true },
  });
  const streakRow = await prisma.streak.findFirst({
    where: { userId, goalId },
  });
  const freezesAvailable = streakRow?.freezesAvailable ?? FREEZES_PER_MONTH;
  const streakLogs: StreakLog[] = logs.map((l) => ({
    date: l.date,
    completed: l.completed,
    isFreezeDay: l.isFreezeDay,
  }));
  const result = calculateStreak({
    habitLogs: streakLogs,
    freezesAvailable,
  });
  if (streakRow) {
    await prisma.streak.update({
      where: { id: streakRow.id },
      data: {
        currentLength: result.current,
        longestLength: Math.max(result.longest, streakRow.longestLength),
        lastCompletedAt: result.lastCompletedAt,
        freezesUsed: result.freezesUsed,
      },
    });
  } else {
    await prisma.streak
      .create({
        data: {
          userId,
          goalId,
          currentLength: result.current,
          longestLength: result.longest,
          lastCompletedAt: result.lastCompletedAt,
          freezesAvailable,
          freezesUsed: result.freezesUsed,
          freezeMonth: new Date().toISOString().slice(0, 7),
        },
      })
      .catch(() => undefined);
  }
}

export async function getTodayRitual(accountId?: string | null) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const today = toUtcMidnight(new Date());
  const where: Prisma.DailyRitualWhereInput = {
    userId,
    date: today,
  };
  if (accountId) where.accountId = accountId;
  const rituals = await prisma.dailyRitual.findMany({ where });
  const morning = rituals.find((r) => r.ritualType === 'MORNING') ?? null;
  const evening = rituals.find((r) => r.ritualType === 'EVENING') ?? null;
  return {
    morning: morning ? serializeRitual(morning) : null,
    evening: evening ? serializeRitual(evening) : null,
  };
}

function serializeRitual(r: DailyRitual) {
  return {
    id: r.id,
    date: r.date.toISOString(),
    ritualType: r.ritualType,
    sleepHours: r.sleepHours,
    marketBias: r.marketBias,
    maxTrades: r.maxTrades,
    maxRiskPct: r.maxRiskPct,
    isNoTradeDay: r.isNoTradeDay,
    emotionScore: r.emotionScore,
    gratitude: r.gratitude,
    tomorrowFocus: r.tomorrowFocus,
    affirmation: r.affirmation,
    completedAt: r.completedAt ? r.completedAt.toISOString() : null,
  };
}

export async function saveMorningRitual(userId: string, data: MorningRitualInput) {
  const date = data.date ? toUtcMidnight(data.date) : toUtcMidnight(new Date());
  const accountId = data.accountId ?? null;
  const completedAt = new Date();
  const existing = await prisma.dailyRitual.findFirst({
    where: { userId, date, ritualType: 'MORNING', accountId },
  });
  if (existing) {
    return prisma.dailyRitual.update({
      where: { id: existing.id },
      data: {
        sleepHours: data.sleepHours ?? undefined,
        marketBias: data.marketBias ?? undefined,
        maxTrades: data.maxTrades ?? undefined,
        maxRiskPct: data.maxRiskPct ?? undefined,
        isNoTradeDay: data.isNoTradeDay,
        affirmation: data.affirmation ?? undefined,
        completedAt,
      },
    });
  }
  return prisma.dailyRitual.create({
    data: {
      userId,
      accountId,
      date,
      ritualType: 'MORNING',
      sleepHours: data.sleepHours ?? undefined,
      marketBias: data.marketBias ?? undefined,
      maxTrades: data.maxTrades ?? undefined,
      maxRiskPct: data.maxRiskPct ?? undefined,
      isNoTradeDay: data.isNoTradeDay,
      affirmation: data.affirmation ?? undefined,
      completedAt,
    },
  });
}

export async function saveEveningRitual(userId: string, data: EveningRitualInput) {
  const date = data.date ? toUtcMidnight(data.date) : toUtcMidnight(new Date());
  const accountId = data.accountId ?? null;
  const completedAt = new Date();
  const existing = await prisma.dailyRitual.findFirst({
    where: { userId, date, ritualType: 'EVENING', accountId },
  });
  if (existing) {
    return prisma.dailyRitual.update({
      where: { id: existing.id },
      data: {
        emotionScore: data.emotionScore ?? undefined,
        gratitude: data.gratitude ?? undefined,
        tomorrowFocus: data.tomorrowFocus ?? undefined,
        completedAt,
      },
    });
  }
  return prisma.dailyRitual.create({
    data: {
      userId,
      accountId,
      date,
      ritualType: 'EVENING',
      emotionScore: data.emotionScore ?? undefined,
      gratitude: data.gratitude ?? undefined,
      tomorrowFocus: data.tomorrowFocus ?? undefined,
      completedAt,
    },
  });
}

export async function getWeeklyReview(weekStartDate?: Date) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const start = weekStartDate ? toUtcMidnight(weekStartDate) : currentWeekStart();
  const review = await prisma.weeklyReview.findFirst({
    where: { userId, weekStartDate: start },
  });
  const recent = await prisma.weeklyReview.findMany({
    where: { userId },
    orderBy: { weekStartDate: 'desc' },
    take: 8,
  });
  return {
    current: review
      ? {
          id: review.id,
          weekStartDate: review.weekStartDate.toISOString(),
          wentWell: review.wentWell,
          brokeProcess: review.brokeProcess,
          adjustment: review.adjustment,
          gratitude: review.gratitude,
          weekRating: review.weekRating,
          createdAt: review.createdAt.toISOString(),
        }
      : null,
    recent: recent.map((r) => ({
      id: r.id,
      weekStartDate: r.weekStartDate.toISOString(),
      weekRating: r.weekRating,
    })),
  };
}

export function currentWeekStart(): Date {
  const now = new Date();
  const day = now.getUTCDay();
  const diff = day === 0 ? 0 : day;
  const start = toUtcMidnight(now);
  start.setUTCDate(start.getUTCDate() - diff);
  return start;
}

export async function saveWeeklyReview(userId: string, data: WeeklyReviewInput) {
  const weekStartDate = data.weekStartDate ? toUtcMidnight(data.weekStartDate) : currentWeekStart();
  const existing = await prisma.weeklyReview.findFirst({
    where: { userId, weekStartDate },
  });
  if (existing) {
    return prisma.weeklyReview.update({
      where: { id: existing.id },
      data: {
        wentWell: data.wentWell ?? undefined,
        brokeProcess: data.brokeProcess ?? undefined,
        adjustment: data.adjustment ?? undefined,
        gratitude: data.gratitude ?? undefined,
        weekRating: data.weekRating ?? undefined,
      },
    });
  }
  return prisma.weeklyReview.create({
    data: {
      userId,
      weekStartDate,
      wentWell: data.wentWell ?? undefined,
      brokeProcess: data.brokeProcess ?? undefined,
      adjustment: data.adjustment ?? undefined,
      gratitude: data.gratitude ?? undefined,
      weekRating: data.weekRating ?? undefined,
    },
  });
}

async function getPrimaryBalance(userId: string): Promise<number> {
  const account = await prisma.account.findFirst({
    where: { userId, archivedAt: null },
    orderBy: { updatedAt: 'desc' },
    select: { currentBalance: true, startingBalance: true },
  });
  if (!account) return 0;
  if (account.currentBalance !== null) return Number(account.currentBalance);
  return Number(account.startingBalance);
}

export async function getProcessScore(): Promise<ProcessScoreBreakdown> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);

  const sevenDaysAgo = daysAgoUtc(6);
  const thirtyDaysAgo = daysAgoUtc(29);
  const twentyEightDaysAgo = daysAgoUtc(27);

  const [morningRituals, adherenceRecords, noTradeRituals, weeklyReviews, trades] =
    await Promise.all([
      prisma.dailyRitual.findMany({
        where: {
          userId,
          ritualType: 'MORNING',
          completedAt: { not: null },
          date: { gte: sevenDaysAgo },
        },
        select: { date: true },
      }),
      prisma.adherenceRecord.findMany({
        where: {
          trade: { userId, entryTime: { gte: thirtyDaysAgo } },
        },
        select: { score: true },
      }),
      prisma.dailyRitual.findMany({
        where: {
          userId,
          ritualType: 'MORNING',
          isNoTradeDay: true,
          date: { gte: thirtyDaysAgo },
        },
        select: { date: true },
      }),
      prisma.weeklyReview.findMany({
        where: { userId, weekStartDate: { gte: twentyEightDaysAgo } },
        select: { id: true },
      }),
      prisma.trade.findMany({
        where: { userId, entryTime: { gte: thirtyDaysAgo } },
        select: { id: true, preFlightPassed: true, entryTime: true },
      }),
    ]);

  const ritualDates = new Set(morningRituals.map((r) => dateKey(r.date)));
  const ritualCompletion = Math.min(1, ritualDates.size / 7);

  let ruleAdherence: number;
  if (adherenceRecords.length > 0) {
    const sum = adherenceRecords.reduce((s, r) => s + r.score, 0);
    ruleAdherence = sum / adherenceRecords.length / 100;
  } else if (trades.length > 0) {
    const passed = trades.filter((t) => t.preFlightPassed).length;
    ruleAdherence = passed / trades.length;
  } else {
    ruleAdherence = 1;
  }

  let noTradeDaysRespected = 1;
  if (noTradeRituals.length > 0) {
    const tradeDates = new Set(trades.map((t) => dateKey(t.entryTime)));
    const respected = noTradeRituals.filter((r) => !tradeDates.has(dateKey(r.date))).length;
    noTradeDaysRespected = respected / noTradeRituals.length;
  }

  const weeklyReviewDone = Math.min(1, weeklyReviews.length / 4);

  return calculateProcessScoreBreakdown({
    ritualCompleted: ritualCompletion,
    ruleAdherence,
    noTradeDaysRespected,
    weeklyReviewDone,
  });
}

export async function getProcessScoreRaw(): Promise<ProcessScoreBreakdown> {
  return getProcessScore();
}

export interface StreakSummary {
  universal: StreakResult;
  perGoal: Array<{
    goalId: string;
    title: string;
    color: string;
    icon: string | null;
    streak: StreakResult;
  }>;
}

export async function getStreaks(): Promise<StreakSummary> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);

  const [morningRituals, riskEvents, goals, universalRow] = await Promise.all([
    prisma.dailyRitual.findMany({
      where: {
        userId,
        ritualType: 'MORNING',
        completedAt: { not: null },
      },
      select: { date: true },
    }),
    prisma.riskEvent.findMany({
      where: {
        account: { userId },
        type: 'RULE_DEVIATION',
      },
      select: { occurredAt: true },
    }),
    prisma.goal.findMany({
      where: { userId, isActive: true },
      include: {
        habitLogs: { select: { date: true, completed: true, isFreezeDay: true } },
        streaks: true,
      },
    }),
    prisma.streak.findFirst({ where: { userId, goalId: null } }),
  ]);

  const ritualDates = new Set(morningRituals.map((r) => dateKey(r.date)));
  const violationDates = new Set(riskEvents.map((e) => dateKey(e.occurredAt)));
  const universalLogs: StreakLog[] = Array.from(ritualDates).map((key) => ({
    date: new Date(key),
    completed: !violationDates.has(key),
    isFreezeDay: false,
  }));

  const universalFreezes = universalRow?.freezesAvailable ?? FREEZES_PER_MONTH;
  const universal = calculateStreak({
    habitLogs: universalLogs,
    freezesAvailable: universalFreezes,
  });

  const perGoal = goals.map((goal) => {
    const streakRow = goal.streaks[0];
    const freezesAvailable = streakRow?.freezesAvailable ?? FREEZES_PER_MONTH;
    const streak = calculateStreak({
      habitLogs: goal.habitLogs.map((l) => ({
        date: l.date,
        completed: l.completed,
        isFreezeDay: l.isFreezeDay,
      })),
      freezesAvailable,
      startDate: goal.startDate,
    });
    return {
      goalId: goal.id,
      title: goal.title,
      color: goal.color,
      icon: goal.icon,
      streak,
    };
  });

  return { universal, perGoal };
}

export interface MilestoneSummary {
  rows: Array<{
    id: string | null;
    balanceTarget: number;
    label: string;
    subtitle: string;
    estimatedWeeks: number;
    processGate: ProcessGate;
    isUnlocked: boolean;
    isNext: boolean;
    progress: number;
    unlockedAt: string | null;
    gateResult: {
      met: boolean;
      remaining: string[];
      completed: string[];
    } | null;
  }>;
  currentBalance: number;
  next: { label: string; balanceTarget: number; progress: number } | null;
  current: { label: string; balanceTarget: number } | null;
}

export async function getMilestones(): Promise<MilestoneSummary> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);

  const currentBalance = await getPrimaryBalance(userId);
  let milestones = await prisma.milestone.findMany({
    where: { userId },
    orderBy: { balanceTarget: 'asc' },
  });

  if (milestones.length === 0) {
    milestones = await prisma.$transaction(
      DEFAULT_MILESTONES.map((m) =>
        prisma.milestone.create({
          data: {
            userId,
            balanceTarget: m.balanceTarget,
            label: m.label,
            processGate: m.processGate as unknown as Prisma.InputJsonValue,
          },
        }),
      ),
    );
  }

  const score = await getProcessScore();
  const streaks = await getStreaks();

  const recentRisk = await prisma.trade.findFirst({
    where: { userId },
    orderBy: { entryTime: 'desc' },
    select: { riskPct: true },
  });
  const recentMaxRiskPct = recentRisk ? Number(recentRisk.riskPct) : 0;

  const ruleAdherenceDays = await countRuleAdherenceDays(userId);
  const preFlightTrades = await prisma.trade.count({
    where: { userId, preFlightPassed: true },
  });

  const gateContext: ProcessGateContext = {
    processScore: score.score,
    currentStreak: streaks.universal.current,
    recentMaxRiskPct,
    ruleAdherenceDays,
    preFlightTrades,
    currentBalance,
  };

  const rowsInput = milestones.map((m) => ({
    id: m.id,
    balanceTarget: Number(m.balanceTarget),
    label: m.label,
    subtitle:
      DEFAULT_MILESTONES.find((d) => d.balanceTarget === Number(m.balanceTarget))?.subtitle ?? '',
    processGate: m.processGate as ProcessGate,
    estimatedWeeks:
      DEFAULT_MILESTONES.find((d) => d.balanceTarget === Number(m.balanceTarget))?.estimatedWeeks ??
      0,
    isUnlocked: m.isUnlocked,
    unlockedAt: m.unlockedAt,
  }));

  const built = buildMilestoneRows(
    currentBalance,
    rowsInput.map((r) => ({
      balanceTarget: r.balanceTarget,
      label: r.label,
      subtitle: r.subtitle,
      processGate: r.processGate,
      estimatedWeeks: r.estimatedWeeks,
    })),
  );

  const rows = built.map((row, idx) => {
    const dbRow = rowsInput[idx]!;
    const gate = row.processGate;
    const isUnlocked = dbRow.isUnlocked || currentBalance >= row.balanceTarget;
    const gateResult = isUnlocked || !row.isNext ? null : checkProcessGate(gate, gateContext);
    return {
      id: dbRow.id,
      balanceTarget: row.balanceTarget,
      label: row.label,
      subtitle: row.subtitle,
      estimatedWeeks: row.estimatedWeeks,
      processGate: gate,
      isUnlocked,
      isNext: row.isNext,
      progress: row.progress,
      unlockedAt: dbRow.unlockedAt ? dbRow.unlockedAt.toISOString() : null,
      gateResult,
    };
  });

  const nextDefault = findNextMilestone(currentBalance);
  const currentDefault = findCurrentMilestone(currentBalance);
  const prevTarget = currentDefault ? currentDefault.balanceTarget : 0;

  return {
    rows,
    currentBalance,
    next: nextDefault
      ? {
          label: nextDefault.label,
          balanceTarget: nextDefault.balanceTarget,
          progress: milestoneProgress(currentBalance, nextDefault, prevTarget),
        }
      : null,
    current: currentDefault
      ? { label: currentDefault.label, balanceTarget: currentDefault.balanceTarget }
      : null,
  };
}

async function countRuleAdherenceDays(userId: string): Promise<number> {
  const trades = await prisma.trade.findMany({
    where: { userId, preFlightPassed: true },
    select: { entryTime: true },
  });
  const days = new Set(trades.map((t) => dateKey(t.entryTime)));
  return days.size;
}

export async function tryUnlockMilestone(
  userId: string,
  milestoneId: string,
): Promise<{ unlocked: boolean; reasons: string[] }> {
  const milestone = await prisma.milestone.findFirst({
    where: { id: milestoneId, userId },
  });
  if (!milestone) throw new Error('Milestone not found');
  if (milestone.isUnlocked) return { unlocked: true, reasons: [] };

  const currentBalance = await getPrimaryBalance(userId);
  if (currentBalance < Number(milestone.balanceTarget)) {
    return {
      unlocked: false,
      reasons: [`Balance ${currentBalance} < target ${Number(milestone.balanceTarget)}`],
    };
  }

  const score = await getProcessScore();
  const streaks = await getStreaks();
  const recentRisk = await prisma.trade.findFirst({
    where: { userId },
    orderBy: { entryTime: 'desc' },
    select: { riskPct: true },
  });
  const ruleAdherenceDays = await countRuleAdherenceDays(userId);
  const preFlightTrades = await prisma.trade.count({
    where: { userId, preFlightPassed: true },
  });

  const gateContext: ProcessGateContext = {
    processScore: score.score,
    currentStreak: streaks.universal.current,
    recentMaxRiskPct: recentRisk ? Number(recentRisk.riskPct) : 0,
    ruleAdherenceDays,
    preFlightTrades,
    currentBalance,
  };

  const result = checkProcessGate(milestone.processGate as unknown as ProcessGate, gateContext);
  if (!result.met) {
    return { unlocked: false, reasons: result.remaining };
  }

  await prisma.milestone.update({
    where: { id: milestone.id },
    data: { isUnlocked: true, unlockedAt: new Date() },
  });

  await prisma.personalRecord
    .create({
      data: {
        userId,
        type: 'MILESTONE_UNLOCK',
        value: Number(milestone.balanceTarget),
        metadata: { label: milestone.label, daysFromStart: 0 } as Prisma.InputJsonValue,
      },
    })
    .catch(() => undefined);

  return { unlocked: true, reasons: [] };
}

export async function getHabitCorrelations(): Promise<HabitCorrelation[]> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);

  const [goals, trades] = await Promise.all([
    prisma.goal.findMany({
      where: { userId, isActive: true },
      include: {
        habitLogs: {
          select: { date: true, value: true, completed: true },
          orderBy: { date: 'asc' },
        },
      },
    }),
    prisma.trade.findMany({
      where: { userId, status: 'CLOSED', pnl: { not: null } },
      select: { id: true, pnl: true, entryTime: true },
      orderBy: { entryTime: 'asc' },
    }),
  ]);

  const habitLogs: HabitLogPoint[] = [];
  for (const goal of goals) {
    for (const log of goal.habitLogs) {
      habitLogs.push({
        date: dateKey(log.date),
        goalId: goal.id,
        goalTitle: goal.title,
        goalType: goal.type,
        unit: goal.unit,
        value: log.value !== null ? Number(log.value) : null,
        completed: log.completed,
      });
    }
  }

  const tradeDayMap = new Map<string, TradeDayPoint>();
  for (const trade of trades) {
    const key = dateKey(trade.entryTime);
    const pnl = trade.pnl ? Number(trade.pnl) : 0;
    const existing = tradeDayMap.get(key) ?? {
      date: key,
      wins: 0,
      losses: 0,
      breakeven: 0,
      total: 0,
      pnl: 0,
    };
    existing.total += 1;
    existing.pnl += pnl;
    if (pnl > 0) existing.wins += 1;
    else if (pnl < 0) existing.losses += 1;
    else existing.breakeven += 1;
    tradeDayMap.set(key, existing);
  }

  return findHabitCorrelations({
    habitLogs,
    tradeDays: Array.from(tradeDayMap.values()),
  });
}

export interface HeatmapDay {
  date: string;
  status: 'full' | 'partial' | 'violation' | 'no-trade' | 'empty';
  score: number;
  ritualDone: boolean;
  violation: boolean;
  isNoTradeDay: boolean;
}

export async function getCalendarHeatmap(days = 365): Promise<HeatmapDay[]> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);

  const start = daysAgoUtc(days - 1);
  const [rituals, riskEvents, trades] = await Promise.all([
    prisma.dailyRitual.findMany({
      where: { userId, ritualType: 'MORNING', date: { gte: start } },
      select: { date: true, completedAt: true, isNoTradeDay: true },
    }),
    prisma.riskEvent.findMany({
      where: { account: { userId }, type: 'RULE_DEVIATION', occurredAt: { gte: start } },
      select: { occurredAt: true },
    }),
    prisma.trade.findMany({
      where: { userId, entryTime: { gte: start } },
      select: { entryTime: true, preFlightPassed: true },
    }),
  ]);

  const ritualByDate = new Map<string, { done: boolean; noTrade: boolean }>();
  for (const r of rituals) {
    ritualByDate.set(dateKey(r.date), {
      done: r.completedAt !== null,
      noTrade: r.isNoTradeDay,
    });
  }
  const violationDates = new Set(riskEvents.map((e) => dateKey(e.occurredAt)));
  const tradeDates = new Set(trades.map((t) => dateKey(t.entryTime)));

  const out: HeatmapDay[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = daysAgoUtc(i);
    const key = dateKey(date);
    const ritual = ritualByDate.get(key);
    const ritualDone = ritual?.done ?? false;
    const isNoTradeDay = ritual?.noTrade ?? false;
    const violation = violationDates.has(key);
    const traded = tradeDates.has(key);

    let status: HeatmapDay['status'] = 'empty';
    let score = 0;
    if (isNoTradeDay && !traded) {
      status = 'no-trade';
      score = 100;
    } else if (violation) {
      status = 'violation';
      score = 20;
    } else if (ritualDone && !violation) {
      status = 'full';
      score = 90;
    } else if (traded && !ritualDone) {
      status = 'partial';
      score = 45;
    }

    out.push({
      date: date.toISOString(),
      status,
      score,
      ritualDone,
      violation,
      isNoTradeDay,
    });
  }
  return out;
}

export interface PersonalRecordsSummary {
  longestStreak: number;
  bestWeekScore: number;
  bestWeekStart: string | null;
  fastestMilestoneDays: number | null;
  fastestMilestoneLabel: string | null;
  milestonesUnlocked: number;
  records: Array<{ type: string; value: number; achievedAt: string }>;
}

export async function getPersonalRecords(): Promise<PersonalRecordsSummary> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);

  const [records, streaks, milestones, reviews] = await Promise.all([
    prisma.personalRecord.findMany({
      where: { userId },
      orderBy: { achievedAt: 'desc' },
      take: 50,
    }),
    getStreaks(),
    prisma.milestone.findMany({
      where: { userId, isUnlocked: true, unlockedAt: { not: null } },
      select: { label: true, unlockedAt: true, createdAt: true },
      orderBy: { balanceTarget: 'asc' },
    }),
    prisma.weeklyReview.findMany({
      where: { userId },
      orderBy: { weekStartDate: 'desc' },
      take: 52,
      select: { weekStartDate: true, weekRating: true },
    }),
  ]);

  const longestStreak = Math.max(
    streaks.universal.longest,
    ...streaks.perGoal.map((g) => g.streak.longest),
    0,
  );

  let bestWeekScore = 0;
  let bestWeekStart: string | null = null;
  for (const review of reviews) {
    if (review.weekRating && review.weekRating > bestWeekScore) {
      bestWeekScore = review.weekRating;
      bestWeekStart = review.weekStartDate.toISOString();
    }
  }

  let fastestMilestoneDays: number | null = null;
  let fastestMilestoneLabel: string | null = null;
  for (const m of milestones) {
    if (m.unlockedAt) {
      const days = Math.max(
        1,
        Math.round((m.unlockedAt.getTime() - m.createdAt.getTime()) / MS_PER_DAY),
      );
      if (fastestMilestoneDays === null || days < fastestMilestoneDays) {
        fastestMilestoneDays = days;
        fastestMilestoneLabel = m.label;
      }
    }
  }

  return {
    longestStreak,
    bestWeekScore,
    bestWeekStart,
    fastestMilestoneDays,
    fastestMilestoneLabel,
    milestonesUnlocked: milestones.length,
    records: records.map((r) => ({
      type: r.type,
      value: r.value,
      achievedAt: r.achievedAt.toISOString(),
    })),
  };
}

export interface RuleViolationSummary {
  count: number;
  threshold: number;
  recent: Array<{ id: string; occurredAt: string; accountId: string }>;
}

export async function getRuleViolationsThisWeek(threshold = 3): Promise<RuleViolationSummary> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const weekStart = daysAgoUtc(6);

  const events = await prisma.riskEvent.findMany({
    where: {
      account: { userId },
      type: 'RULE_DEVIATION',
      occurredAt: { gte: weekStart },
    },
    select: { id: true, occurredAt: true, accountId: true },
    orderBy: { occurredAt: 'desc' },
    take: 20,
  });

  return {
    count: events.length,
    threshold,
    recent: events.map((e) => ({
      id: e.id,
      occurredAt: e.occurredAt.toISOString(),
      accountId: e.accountId,
    })),
  };
}

export async function getGoalsOverview() {
  const session = await auth();
  ensureUserId(session?.user?.id);

  const [goals, score, streaks, milestones, violations, heatmap, records, correlations] =
    await Promise.all([
      listGoals({ active: 'true' }),
      getProcessScore(),
      getStreaks(),
      getMilestones(),
      getRuleViolationsThisWeek(),
      getCalendarHeatmap(365),
      getPersonalRecords(),
      getHabitCorrelations(),
    ]);

  return {
    goals,
    score,
    streaks,
    milestones,
    violations,
    heatmap,
    records,
    correlations,
  };
}
