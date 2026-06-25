import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";

export interface MoodPoint {
  at: Date;
  mood: number;
  energy: number;
  source: "check_in" | "mood_entry";
}

export interface MoodTimelinePoint {
  at: Date;
  score: number;
  energy: number;
  tradeId: string | null;
  tradePnl: number | null;
  tradeDirection: "LONG" | "SHORT" | null;
  dqs: number | null;
}

export interface EmotionalBaselineSummary {
  moodMean: number;
  moodStd: number;
  energyMean: number;
  energyStd: number | null;
  sampleSize: number;
}

export async function loadCheckInSeries(
  userId: string,
  from: Date,
  to: Date
): Promise<MoodPoint[]> {
  const rows = await prisma.checkIn.findMany({
    where: {
      userId,
      createdAt: { gte: from, lte: to },
      mood: { not: null },
    },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true, mood: true, energy: true },
  });
  return rows
    .filter((row): row is { createdAt: Date; mood: number; energy: number | null } => row.mood !== null)
    .map((row) => ({
      at: row.createdAt,
      mood: row.mood,
      energy: row.energy ?? row.mood,
      source: "check_in",
    }));
}

export async function loadMoodEntries(
  userId: string,
  from: Date,
  to: Date
): Promise<MoodPoint[]> {
  const rows = await prisma.moodEntry.findMany({
    where: {
      userId,
      createdAt: { gte: from, lte: to },
    },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true, mood: true, energy: true },
  });
  return rows.map((row) => ({
    at: row.createdAt,
    mood: row.mood,
    energy: row.energy,
    source: "mood_entry",
  }));
}

export async function loadMoodTimeline(
  userId: string,
  days: number = 90
): Promise<MoodTimelinePoint[]> {
  const to = new Date();
  const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);
  const [checkIns, moods, trades] = await Promise.all([
    loadCheckInSeries(userId, from, to),
    loadMoodEntries(userId, from, to),
    prisma.trade.findMany({
      where: {
        userId,
        entryTime: { gte: from, lte: to },
      },
      orderBy: { entryTime: "asc" },
      select: {
        id: true,
        entryTime: true,
        pnl: true,
        direction: true,
        checkIn: {
          select: { dqs: true, mood: true, energy: true, createdAt: true },
        },
      },
    }),
  ]);

  const combined: Array<{
    at: Date;
    score: number;
    energy: number;
    tradeId: string | null;
    tradePnl: number | null;
    tradeDirection: "LONG" | "SHORT" | null;
    dqs: number | null;
  }> = [];

  for (const point of [...checkIns, ...moods].sort(
    (a, b) => a.at.getTime() - b.at.getTime()
  )) {
    const trade = trades.find((t) => Math.abs(t.entryTime.getTime() - point.at.getTime()) < 90_000);
    combined.push({
      at: point.at,
      score: (point.mood + point.energy) / 2,
      energy: point.energy,
      tradeId: trade?.id ?? null,
      tradePnl: trade?.pnl ? Number(trade.pnl) : null,
      tradeDirection: trade ? (trade.direction as "LONG" | "SHORT") : null,
      dqs: trade?.checkIn?.dqs ?? null,
    });
  }

  for (const trade of trades) {
    if (combined.some((c) => c.tradeId === trade.id)) continue;
    if (trade.checkIn?.mood != null) {
      const ci = trade.checkIn;
      combined.push({
        at: trade.entryTime,
        score: ((ci.mood ?? 5) + (ci.energy ?? 5)) / 2,
        energy: ci.energy ?? 5,
        tradeId: trade.id,
        tradePnl: trade.pnl ? Number(trade.pnl) : null,
        tradeDirection: trade.direction as "LONG" | "SHORT",
        dqs: ci.dqs,
      });
    }
  }

  combined.sort((a, b) => a.at.getTime() - b.at.getTime());
  return combined;
}

export async function loadEmotionalBaseline(
  userId: string
): Promise<EmotionalBaselineSummary | null> {
  const row = await prisma.emotionalBaseline.findUnique({ where: { userId } });
  if (!row) return null;
  return {
    moodMean: row.moodMean,
    moodStd: row.moodStd,
    energyMean: row.energyMean,
    energyStd: row.energyStd ?? null,
    sampleSize: 0,
  };
}

export async function recomputeEmotionalBaseline(
  userId: string,
  windowDays: number = 30
): Promise<EmotionalBaselineSummary> {
  const to = new Date();
  const from = new Date(to.getTime() - windowDays * 24 * 60 * 60 * 1000);
  const [checkIns, moods] = await Promise.all([
    loadCheckInSeries(userId, from, to),
    loadMoodEntries(userId, from, to),
  ]);
  const all = [...checkIns, ...moods];
  if (all.length === 0) {
    const fallback: EmotionalBaselineSummary = {
      moodMean: 5,
      moodStd: 1.5,
      energyMean: 5,
      energyStd: 1.5,
      sampleSize: 0,
    };
    return fallback;
  }
  const moodValues = all.map((p) => p.mood);
  const energyValues = all.map((p) => p.energy);
  const moodMean = mean(moodValues);
  const energyMean = mean(energyValues);
  const moodStd = std(moodValues, moodMean);
  const energyStd = std(energyValues, energyMean);
  const summary: EmotionalBaselineSummary = {
    moodMean,
    moodStd,
    energyMean,
    energyStd,
    sampleSize: all.length,
  };
  await prisma.emotionalBaseline.upsert({
    where: { userId },
    create: {
      userId,
      moodMean,
      moodStd,
      energyMean,
      energyStd,
    },
    update: {
      moodMean,
      moodStd,
      energyMean,
      energyStd,
    },
  });
  return summary;
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return sum / values.length;
}

function std(values: number[], avg: number): number {
  if (values.length < 2) return 0;
  const variance =
    values.reduce((acc, v) => acc + (v - avg) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

export interface DriftSignal {
  level: "calm" | "elevated" | "significant";
  message: string;
  delta: number;
  zScore: number | null;
}

export function computeMoodDrift(
  current: { mood: number; energy: number },
  baseline: EmotionalBaselineSummary | null
): DriftSignal {
  if (!baseline || baseline.sampleSize === 0) {
    return {
      level: "calm",
      message: "Building your baseline. Keep logging.",
      delta: 0,
      zScore: null,
    };
  }
  const delta = (current.mood + current.energy) / 2 - (baseline.moodMean + baseline.energyMean) / 2;
  const std = (baseline.moodStd + (baseline.energyStd ?? baseline.moodStd)) / 2 || 1.5;
  const z = delta / std;
  if (z <= -1.5) {
    return {
      level: "significant",
      message: "Well below baseline. Pause, breathe, journal.",
      delta,
      zScore: z,
    };
  }
  if (z <= -0.75) {
    return {
      level: "elevated",
      message: "Sliding below baseline. Tilt risk rising.",
      delta,
      zScore: z,
    };
  }
  if (z >= 1.5) {
    return {
      level: "significant",
      message: "Far above baseline. Don't let euphoria push size up.",
      delta,
      zScore: z,
    };
  }
  return {
    level: "calm",
    message: "Within range. Stay process-driven.",
    delta,
    zScore: z,
  };
}

export async function persistMoodEntry(input: {
  userId: string;
  mood: number;
  energy: number;
  context?: string;
  source?: string;
}): Promise<void> {
  await prisma.moodEntry.create({
    data: {
      userId: input.userId,
      mood: input.mood,
      energy: input.energy,
      context: input.context,
      source: input.source ?? "check_in",
    },
  });
}

export type { Prisma };
