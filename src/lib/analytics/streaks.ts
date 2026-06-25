import type { Trade } from "@prisma/client";

export interface StreakSummary {
  currentStreak: number;
  currentStreakType: "win" | "loss" | "none";
  longestWinStreak: number;
  longestLossStreak: number;
  streakConditionalWinRate: number;
  streakHistory: Array<{
    type: "win" | "loss";
    length: number;
    start: string;
    end: string;
    pnlSum: number;
  }>;
  streakDistribution: Array<{
    length: number;
    wins: number;
    losses: number;
  }>;
}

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

export function findStreaks(trades: Trade[]): StreakSummary {
  const closed = trades
    .filter((t) => t.status === "CLOSED" && t.exitTime !== null)
    .sort(
      (a, b) =>
        (a.exitTime as Date).getTime() - (b.exitTime as Date).getTime()
    );

  if (closed.length === 0) {
    return {
      currentStreak: 0,
      currentStreakType: "none",
      longestWinStreak: 0,
      longestLossStreak: 0,
      streakConditionalWinRate: 0,
      streakHistory: [],
      streakDistribution: [],
    };
  }

  const history: Array<{
    type: "win" | "loss";
    length: number;
    start: string;
    end: string;
    pnlSum: number;
  }> = [];
  const distMap = new Map<
    number,
    { length: number; wins: number; losses: number }
  >();

  let longestWinStreak = 0;
  let longestLossStreak = 0;
  let runType: "win" | "loss" | "none" = "none";
  let runStart: Date | null = null;
  let runLength = 0;
  let runPnl = 0;

  const flushRun = (endTime: Date) => {
    if (runType === "none" || runLength === 0) return;
    history.push({
      type: runType,
      length: runLength,
      start: (runStart as Date).toISOString(),
      end: endTime.toISOString(),
      pnlSum: runPnl,
    });
    const slot = distMap.get(runLength) ?? { length: runLength, wins: 0, losses: 0 };
    if (runType === "win") slot.wins += 1;
    else slot.losses += 1;
    distMap.set(runLength, slot);
  };

  for (const t of closed) {
    const r = toNumber(t.pnlR);
    if (r === null || r === 0) {
      if (runLength > 0) {
        flushRun(t.exitTime as Date);
        runType = "none";
        runLength = 0;
        runPnl = 0;
        runStart = null;
      }
      continue;
    }
    const type: "win" | "loss" = r > 0 ? "win" : "loss";
    if (type !== runType) {
      if (runLength > 0 && runStart) {
        flushRun(t.exitTime as Date);
      }
      runType = type;
      runStart = t.exitTime;
      runLength = 1;
      runPnl = toNumber(t.pnl) ?? 0;
    } else {
      runLength += 1;
      runPnl += toNumber(t.pnl) ?? 0;
    }
    if (type === "win" && runLength > longestWinStreak) {
      longestWinStreak = runLength;
    } else if (type === "loss" && runLength > longestLossStreak) {
      longestLossStreak = runLength;
    }
  }
  if (runLength > 0 && runStart) {
    flushRun(closed[closed.length - 1]!.exitTime as Date);
  }

  const last = closed[closed.length - 1]!;
  const lastR = toNumber(last.pnlR) ?? 0;
  const currentStreakType: "win" | "loss" | "none" =
    lastR > 0 ? "win" : lastR < 0 ? "loss" : "none";
  const currentStreak =
    currentStreakType === "none"
      ? 0
      : history.length > 0
        ? history[history.length - 1]!.length
        : 0;

  let condWins = 0;
  let condTotal = 0;
  let prev: "win" | "loss" | "none" = "none";
  for (const t of closed) {
    const r = toNumber(t.pnlR);
    if (prev === "loss" && r !== null && r !== 0) {
      condTotal += 1;
      if (r > 0) condWins += 1;
    }
    if (r !== null && r > 0) prev = "win";
    else if (r !== null && r < 0) prev = "loss";
  }
  const streakConditionalWinRate =
    condTotal > 0 ? (condWins / condTotal) * 100 : 0;

  const streakDistribution = Array.from(distMap.values()).sort(
    (a, b) => a.length - b.length
  );

  return {
    currentStreak,
    currentStreakType,
    longestWinStreak,
    longestLossStreak,
    streakConditionalWinRate,
    streakHistory: history.slice(-20),
    streakDistribution,
  };
}
