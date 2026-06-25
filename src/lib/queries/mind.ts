import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { auth } from "@/lib/auth";
import { computeAsymmetry, type AsymmetryResult } from "@/lib/mind/asymmetry";
import {
  computeMoodDrift,
  loadEmotionalBaseline,
  loadMoodTimeline,
  type EmotionalBaselineSummary,
  type MoodTimelinePoint,
} from "@/lib/mind/mood";
import type { CheckInFilters } from "@/lib/validators/mind";

export type CheckInRecord = Prisma.CheckInGetPayload<{
  include: typeof CHECK_IN_INCLUDE;
}>;

export const CHECK_IN_INCLUDE = {
  voiceNote: {
    select: {
      id: true,
      durationSec: true,
      audioUrl: true,
      transcript: true,
      toneScore: true,
      pitchVar: true,
      rateWPM: true,
      sentiment: true,
    },
  },
} satisfies Prisma.CheckInInclude;

function ensureUserId(userId: string | undefined): string {
  if (!userId) throw new Error("Unauthorized");
  return userId;
}

export async function getCheckIns(
  filters: CheckInFilters = {}
): Promise<CheckInRecord[]> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.checkIn.findMany({
    where: {
      userId,
      ...(filters.type ? { type: filters.type } : {}),
      ...(filters.from || filters.to
        ? {
            createdAt: {
              ...(filters.from ? { gte: filters.from } : {}),
              ...(filters.to ? { lte: filters.to } : {}),
            },
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: filters.take ?? 50,
    skip: filters.skip ?? 0,
    include: CHECK_IN_INCLUDE,
  });
}

export async function getCheckInById(id: string): Promise<CheckInRecord | null> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.checkIn.findFirst({
    where: { id, userId },
    include: CHECK_IN_INCLUDE,
  });
}

export async function getMorningCheckIn(): Promise<CheckInRecord | null> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return prisma.checkIn.findFirst({
    where: {
      userId,
      type: "MORNING",
      createdAt: { gte: start, lte: end },
    },
    orderBy: { createdAt: "desc" },
    include: CHECK_IN_INCLUDE,
  });
}

export async function getBehavioralPatterns(limit = 12) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.behavioralPattern.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function getMoodTimeline(days: number = 90): Promise<MoodTimelinePoint[]> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return loadMoodTimeline(userId, days);
}

export async function getEmotionalBaseline(): Promise<EmotionalBaselineSummary | null> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return loadEmotionalBaseline(userId);
}

export async function getAsymmetry(): Promise<AsymmetryResult> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return computeAsymmetry({ userId });
}

export async function getDQSForTrade(tradeId: string): Promise<number | null> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const trade = await prisma.trade.findFirst({
    where: { id: tradeId, userId },
    include: { checkIn: { select: { dqs: true } } },
  });
  return trade?.checkIn?.dqs ?? null;
}

export async function getFutureSelfLetters(limit = 10) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.futureSelfLetter.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function getMindOverview() {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [latestCheckIn, recentMoods, patterns, baseline, recentDqs, asymmetry] =
    await Promise.all([
      prisma.checkIn.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" },
        include: CHECK_IN_INCLUDE,
      }),
      prisma.moodEntry.findMany({
        where: { userId, createdAt: { gte: since } },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.behavioralPattern.findMany({
        where: { userId, createdAt: { gte: since } },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      loadEmotionalBaseline(userId),
      prisma.checkIn.aggregate({
        where: {
          userId,
          type: "PRE_TRADE",
          dqs: { not: null },
          createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        },
        _avg: { dqs: true },
        _count: { _all: true },
      }),
      computeAsymmetry({ userId }),
    ]);

  const currentMood = recentMoods[0];
  const drift = currentMood
    ? computeMoodDrift(
        { mood: currentMood.mood, energy: currentMood.energy },
        baseline
      )
    : null;

  return {
    latestCheckIn,
    recentMoods,
    patterns,
    baseline,
    drift,
    averageDqs: recentDqs._avg.dqs ?? null,
    dqsSampleSize: recentDqs._count._all,
    asymmetry,
  };
}
