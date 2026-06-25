import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";

export type TiltTier = 0 | 1 | 2 | 3;

export interface TiltSignals {
  lossesLast30Min: number;
  reentryAfterLoss: boolean;
  moodDelta: number;
  timeOfDayCreep: boolean;
}

export interface TiltIntervention {
  tier: TiltTier;
  score: number;
  label: string;
  cooldownSec: number;
  sizeMultiplier: number;
  tradeLockout: boolean;
  message: string;
  cta: string;
}

const TIER_LABELS: Record<TiltTier, string> = {
  0: "Calm",
  1: "Soft warning",
  2: "Firm intervention",
  3: "Session lockout",
};

const TIER_CTA: Record<TiltTier, string> = {
  0: "Continue",
  1: "Acknowledge",
  2: "Breathe & continue",
  3: "Lock out & journal",
};

export function detectTiltTier(signals: TiltSignals): TiltTier {
  let score = 0;
  if (signals.lossesLast30Min >= 2) score += 2;
  else if (signals.lossesLast30Min === 1) score += 1;
  if (signals.reentryAfterLoss) score += 2;
  if (Math.abs(signals.moodDelta) > 2) score += 1;
  if (signals.timeOfDayCreep) score += 1;

  if (score >= 4) return 3;
  if (score >= 2) return 2;
  if (score >= 1) return 1;
  return 0;
}

export function buildIntervention(tier: TiltTier, signals: TiltSignals): TiltIntervention {
  const score =
    (signals.lossesLast30Min >= 2 ? 2 : signals.lossesLast30Min === 1 ? 1 : 0) +
    (signals.reentryAfterLoss ? 2 : 0) +
    (Math.abs(signals.moodDelta) > 2 ? 1 : 0) +
    (signals.timeOfDayCreep ? 1 : 0);

  if (tier === 3) {
    return {
      tier,
      score,
      label: TIER_LABELS[tier],
      cooldownSec: 1800,
      sizeMultiplier: 0,
      tradeLockout: true,
      message:
        "Session lockout: too many signals tripped. Trading paused for the rest of this session. Write a journal entry to unlock.",
      cta: TIER_CTA[tier],
    };
  }

  if (tier === 2) {
    return {
      tier,
      score,
      label: TIER_LABELS[tier],
      cooldownSec: 60,
      sizeMultiplier: 0.25,
      tradeLockout: false,
      message:
        "Mandatory 60-second breathing exercise. Position size will be capped at 25% for the next trade.",
      cta: TIER_CTA[tier],
    };
  }

  if (tier === 1) {
    return {
      tier,
      score,
      label: TIER_LABELS[tier],
      cooldownSec: 10,
      sizeMultiplier: 0.5,
      tradeLockout: false,
      message:
        "Caution: tilt signals are elevated. Position size reduced to 50% for the next trade.",
      cta: TIER_CTA[tier],
    };
  }

  return {
    tier,
    score,
    label: TIER_LABELS[tier],
    cooldownSec: 0,
    sizeMultiplier: 1,
    tradeLockout: false,
    message: "All clear. No tilt signals tripped.",
    cta: TIER_CTA[tier],
  };
}

export async function loadRecentTradesForTilt(
  userId: string,
  now: Date = new Date()
): Promise<
  Array<{
    id: string;
    pair: string;
    direction: "LONG" | "SHORT";
    pnl: number | null;
    pnlR: number | null;
    entryTime: Date;
    exitTime: Date | null;
  }>
> {
  const since = new Date(now.getTime() - 30 * 60 * 1000);
  const trades = await prisma.trade.findMany({
    where: {
      userId,
      entryTime: { gte: since },
    },
    orderBy: { entryTime: "desc" },
    take: 20,
    select: {
      id: true,
      pair: true,
      direction: true,
      pnl: true,
      pnlR: true,
      entryTime: true,
      exitTime: true,
    },
  });
  return trades.map((t) => ({
    id: t.id,
    pair: t.pair,
    direction: t.direction as "LONG" | "SHORT",
    pnl: t.pnl ? Number(t.pnl) : null,
    pnlR: t.pnlR ? Number(t.pnlR) : null,
    entryTime: t.entryTime,
    exitTime: t.exitTime,
  }));
}

export async function loadEmotionalBaseline(userId: string) {
  return prisma.emotionalBaseline.findUnique({
    where: { userId },
  });
}

export async function loadRecentMood(userId: string, since: Date) {
  return prisma.moodEntry.findMany({
    where: {
      userId,
      createdAt: { gte: since },
    },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: { mood: true, energy: true, createdAt: true },
  });
}

export interface TiltCheckInput {
  userId: string;
  now?: Date;
  plannedStop?: Date | null;
  currentMood?: number | null;
}

export async function evaluateTilt(
  input: TiltCheckInput
): Promise<{ signals: TiltSignals; intervention: TiltIntervention }> {
  const now = input.now ?? new Date();
  const windowStart = new Date(now.getTime() - 30 * 60 * 1000);
  const [trades, baseline, recentMoods] = await Promise.all([
    loadRecentTradesForTilt(input.userId, now),
    loadEmotionalBaseline(input.userId),
    loadRecentMood(input.userId, windowStart),
  ]);

  const lossesLast30Min = trades.filter((t) => (t.pnl ?? 0) < 0).length;
  const lastTrade = trades[0];
  const reentryAfterLoss = (() => {
    if (!lastTrade) return false;
    if ((lastTrade.pnl ?? 0) >= 0) return false;
    const msSinceEntry = now.getTime() - lastTrade.entryTime.getTime();
    return msSinceEntry < 15 * 60 * 1000;
  })();

  const timeOfDayCreep = (() => {
    if (!input.plannedStop) return false;
    return now.getTime() > input.plannedStop.getTime();
  })();

  const meanRecentMood =
    recentMoods.length > 0
      ? recentMoods.reduce((sum, m) => sum + m.mood, 0) / recentMoods.length
      : null;
  const fallbackMood = input.currentMood ?? meanRecentMood ?? 5;
  const baselineMood = baseline?.moodMean ?? 5;
  const moodDelta = fallbackMood - baselineMood;

  const signals: TiltSignals = {
    lossesLast30Min,
    reentryAfterLoss,
    moodDelta,
    timeOfDayCreep,
  };

  const tier = detectTiltTier(signals);
  const intervention = buildIntervention(tier, signals);

  return { signals, intervention };
}

export type BehavioralPatternRecord = Prisma.BehavioralPatternGetPayload<{
  select: {
    id: true;
    type: true;
    severity: true;
    message: true;
    evidence: true;
    createdAt: true;
    acknowledgedAt: true;
  };
}>;
