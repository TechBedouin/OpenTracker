import { prisma } from "@/lib/db";
import type { PatternType } from "@prisma/client";

export interface PatternEvidence {
  metric: string;
  value: number | string;
  threshold: number | string;
  windowMin: number;
}

export interface DetectedPattern {
  type: PatternType;
  severity: 1 | 2 | 3;
  message: string;
  evidence: PatternEvidence;
}

const FIFTEEN_MIN = 15 * 60 * 1000;
const THIRTY_MIN = 30 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;
const TWO_HOUR = 2 * 60 * 60 * 1000;

interface TradeLite {
  id: string;
  pair: string;
  direction: "LONG" | "SHORT";
  pnl: number | null;
  lotSize: number;
  entryTime: Date;
  exitTime: Date | null;
  preFlightPassed: boolean;
  checkIn: { fomo: boolean; hesitation: boolean; mood: number | null; dqs: number | null } | null;
}

function toLite(trade: {
  id: string;
  pair: string;
  direction: string;
  pnl: { toNumber: () => number } | null;
  lotSize: { toNumber: () => number };
  entryTime: Date;
  exitTime: Date | null;
  preFlightPassed: boolean;
  checkIn: { fomo: boolean; hesitation: boolean; mood: number | null; dqs: number | null } | null;
}): TradeLite {
  return {
    id: trade.id,
    pair: trade.pair,
    direction: trade.direction as "LONG" | "SHORT",
    pnl: trade.pnl ? trade.pnl.toNumber() : null,
    lotSize: trade.lotSize.toNumber(),
    entryTime: trade.entryTime,
    exitTime: trade.exitTime,
    preFlightPassed: trade.preFlightPassed,
    checkIn: trade.checkIn
      ? {
          fomo: trade.checkIn.fomo,
          hesitation: trade.checkIn.hesitation,
          mood: trade.checkIn.mood,
          dqs: trade.checkIn.dqs,
        }
      : null,
  };
}

export async function loadRecentTradeContext(
  userId: string,
  now: Date = new Date()
): Promise<TradeLite[]> {
  const since = new Date(now.getTime() - TWO_HOUR);
  const rows = await prisma.trade.findMany({
    where: { userId, entryTime: { gte: since } },
    orderBy: { entryTime: "desc" },
    take: 50,
    include: {
      checkIn: {
        select: { fomo: true, hesitation: true, mood: true, dqs: true },
      },
    },
  });
  return rows.map(toLite);
}

export async function detectOvertrading(
  userId: string,
  now: Date = new Date()
): Promise<DetectedPattern | null> {
  const since = new Date(now.getTime() - ONE_HOUR);
  const trades = await prisma.trade.findMany({
    where: { userId, entryTime: { gte: since } },
    select: { id: true, entryTime: true, pnl: true },
  });
  const count = trades.length;
  if (count >= 6) {
    return {
      type: "OVERTRADING",
      severity: 3,
      message: `${count} trades in the last hour. Quality over quantity — take a break.`,
      evidence: { metric: "tradesPerHour", value: count, threshold: 6, windowMin: 60 },
    };
  }
  if (count >= 4) {
    return {
      type: "OVERTRADING",
      severity: 2,
      message: `${count} trades in the last hour. Are you hunting or executing?`,
      evidence: { metric: "tradesPerHour", value: count, threshold: 4, windowMin: 60 },
    };
  }
  if (count >= 3) {
    return {
      type: "OVERTRADING",
      severity: 1,
      message: `${count} trades in the last hour. Pace is accelerating.`,
      evidence: { metric: "tradesPerHour", value: count, threshold: 3, windowMin: 60 },
    };
  }
  return null;
}

export async function detectRevenge(
  userId: string,
  now: Date = new Date()
): Promise<DetectedPattern | null> {
  const trades = await loadRecentTradeContext(userId, now);
  if (trades.length < 2) return null;
  const ordered = [...trades].sort((a, b) => a.entryTime.getTime() - b.entryTime.getTime());
  let revengeStreak = 0;
  for (let i = 1; i < ordered.length; i += 1) {
    const prev = ordered[i - 1];
    const curr = ordered[i];
    if (!prev || !curr) continue;
    if ((prev.pnl ?? 0) < 0) {
      const gap = curr.entryTime.getTime() - (prev.exitTime?.getTime() ?? prev.entryTime.getTime());
      if (gap < FIFTEEN_MIN) {
        revengeStreak += 1;
        if (revengeStreak >= 3) {
          return {
            type: "REVENGE",
            severity: 3,
            message: `${revengeStreak + 1} re-entries within 15min of a loss. Lock the broker tab.`,
            evidence: {
              metric: "reentryAfterLoss",
              value: revengeStreak + 1,
              threshold: 3,
              windowMin: 30,
            },
          };
        }
      }
    }
  }
  if (revengeStreak >= 2) {
    return {
      type: "REVENGE",
      severity: 2,
      message: `${revengeStreak + 1} re-entries within 15min of a loss.`,
      evidence: {
        metric: "reentryAfterLoss",
        value: revengeStreak + 1,
        threshold: 2,
        windowMin: 30,
      },
    };
  }
  if (revengeStreak === 1) {
    return {
      type: "REVENGE",
      severity: 1,
      message: "Re-entered within 15 minutes of a loss. Pause and assess.",
      evidence: {
        metric: "reentryAfterLoss",
        value: 1,
        threshold: 1,
        windowMin: 15,
      },
    };
  }
  return null;
}

export async function detectFomoCluster(
  userId: string,
  now: Date = new Date()
): Promise<DetectedPattern | null> {
  const since = new Date(now.getTime() - THIRTY_MIN);
  const trades = await prisma.trade.findMany({
    where: {
      userId,
      entryTime: { gte: since },
    },
    include: {
      checkIn: { select: { fomo: true } },
    },
  });
  const fomoCount = trades.filter((t) => t.checkIn?.fomo === true).length;
  if (fomoCount >= 3) {
    return {
      type: "FOMO_CLUSTER",
      severity: 3,
      message: `${fomoCount} FOMO-tagged trades in 30 minutes. Step away from the screen.`,
      evidence: { metric: "fomoTrades", value: fomoCount, threshold: 3, windowMin: 30 },
    };
  }
  if (fomoCount >= 2) {
    return {
      type: "FOMO_CLUSTER",
      severity: 2,
      message: `${fomoCount} FOMO-tagged trades in 30 minutes. Are you trading your plan?`,
      evidence: { metric: "fomoTrades", value: fomoCount, threshold: 2, windowMin: 30 },
    };
  }
  return null;
}

export async function detectSizeCreep(
  userId: string,
  now: Date = new Date()
): Promise<DetectedPattern | null> {
  const since = new Date(now.getTime() - ONE_HOUR);
  const trades = await prisma.trade.findMany({
    where: { userId, entryTime: { gte: since } },
    select: { lotSize: true, entryTime: true },
    orderBy: { entryTime: "asc" },
  });
  if (trades.length < 3) return null;
  const sizes = trades.map((t) => Number(t.lotSize));
  const firstThird = sizes.slice(0, Math.max(1, Math.floor(sizes.length / 3)));
  const lastThird = sizes.slice(-Math.max(1, Math.floor(sizes.length / 3)));
  const firstAvg = average(firstThird);
  const lastAvg = average(lastThird);
  if (firstAvg <= 0) return null;
  const ratio = lastAvg / firstAvg;
  if (ratio >= 2) {
    return {
      type: "SIZE_CREEP",
      severity: 3,
      message: `Size doubled in the last hour (${ratio.toFixed(2)}x). Reduce to base.`,
      evidence: { metric: "sizeRatio", value: ratio, threshold: 2, windowMin: 60 },
    };
  }
  if (ratio >= 1.5) {
    return {
      type: "SIZE_CREEP",
      severity: 2,
      message: `Size increased ${((ratio - 1) * 100).toFixed(0)}% in the last hour.`,
      evidence: { metric: "sizeRatio", value: ratio, threshold: 1.5, windowMin: 60 },
    };
  }
  return null;
}

export async function detectHesitationIgnored(
  userId: string,
  now: Date = new Date()
): Promise<DetectedPattern | null> {
  const since = new Date(now.getTime() - THIRTY_MIN);
  const trades = await prisma.trade.findMany({
    where: { userId, entryTime: { gte: since } },
    include: { checkIn: { select: { hesitation: true, dqs: true } } },
  });
  const hesTrades = trades.filter((t) => t.checkIn?.hesitation === true);
  if (hesTrades.length < 2) return null;
  if (hesTrades.length >= 2) {
    return {
      type: "HESITATION_IGNORED",
      severity: 2,
      message: `Hesitated on ${hesTrades.length} trades in 30 minutes and traded anyway. Review whether the setup is really there.`,
      evidence: { metric: "hesitationTrades", value: hesTrades.length, threshold: 2, windowMin: 30 },
    };
  }
  return null;
}

export async function detectAllBehavioralPatterns(
  userId: string,
  now: Date = new Date()
): Promise<DetectedPattern[]> {
  const detectors = [
    await detectOvertrading(userId, now),
    await detectRevenge(userId, now),
    await detectFomoCluster(userId, now),
    await detectSizeCreep(userId, now),
    await detectHesitationIgnored(userId, now),
  ];
  return detectors.filter((p): p is DetectedPattern => p !== null);
}

export async function persistBehavioralPatterns(
  userId: string,
  patterns: DetectedPattern[]
): Promise<void> {
  if (patterns.length === 0) return;
  await prisma.behavioralPattern.createMany({
    data: patterns.map((p) => ({
      userId,
      type: p.type,
      severity: p.severity,
      message: p.message,
      evidence: p.evidence as unknown as object,
    })),
  });
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export const PATTERN_LABELS: Record<PatternType, string> = {
  OVERTRADING: "Overtrading",
  REVENGE: "Revenge trading",
  TILT: "Tilt",
  SESSION_CREEP: "Session creep",
  FOMO_CLUSTER: "FOMO cluster",
  SIZE_CREEP: "Size creep",
  HESITATION_IGNORED: "Hesitation ignored",
};
