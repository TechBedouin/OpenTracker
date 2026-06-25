export interface TradeLite {
  pnlR: number | null;
  pnl: number | null;
  isWin: boolean;
  isLoss: boolean;
  entryTime: Date;
  exitTime: Date | null;
}

export interface SetupPerformanceKpis {
  trades: number;
  wins: number;
  losses: number;
  breakeven: number;
  winRate: number;
  avgR: number;
  totalR: number;
  profitFactor: number;
  expectancy: number;
  maxDrawdown: number;
  bestR: number;
  worstR: number;
  longestWinStreak: number;
  longestLossStreak: number;
  adherenceAvg: number;
  adherenceAdjustedR: number;
  lastTradeAt: Date | null;
}

function safeNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }
  if (value && typeof value === "object" && "toString" in value) {
    const n = Number((value as { toString(): string }).toString());
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function safeDate(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === "string") {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export function normalizeTrades<T extends Record<string, unknown>>(
  rows: T[]
): TradeLite[] {
  const out: TradeLite[] = [];
  for (const row of rows) {
    const pnlR = safeNumber(row.pnlR);
    const pnl = safeNumber(row.pnl);
    const entryTime = safeDate(row.entryTime);
    if (!entryTime) continue;
    const isWin = pnl > 0 || pnlR > 0;
    const isLoss = pnl < 0 || pnlR < 0;
    out.push({
      pnlR,
      pnl,
      isWin,
      isLoss,
      entryTime,
      exitTime: safeDate(row.exitTime),
    });
  }
  return out;
}

export function calculateSetupPerformance(input: {
  trades: TradeLite[];
  adherenceScores?: number[];
  adherenceThreshold?: number;
}): SetupPerformanceKpis {
  const { trades } = input;
  const adherenceScores = input.adherenceScores ?? [];
  const threshold = input.adherenceThreshold ?? 80;

  let wins = 0;
  let losses = 0;
  let breakeven = 0;
  let totalR = 0;
  let sumR = 0;
  let bestR = -Infinity;
  let worstR = Infinity;
  let grossWins = 0;
  let grossLosses = 0;
  let peak = 0;
  let maxDrawdown = 0;
  let currentEquity = 0;
  let lastTradeAt: Date | null = null;
  let longestWinStreak = 0;
  let longestLossStreak = 0;
  let currentStreak = 0;
  let currentStreakKind: "win" | "loss" | null = null;

  trades.forEach((trade, index) => {
    const r = trade.pnlR ?? 0;
    sumR += r;
    totalR += r;
    if (r > bestR) bestR = r;
    if (r < worstR) worstR = r;
    if (trade.isWin) {
      wins += 1;
      grossWins += r;
    } else if (trade.isLoss) {
      losses += 1;
      grossLosses += Math.abs(r);
    } else {
      breakeven += 1;
    }
    currentEquity += r;
    if (currentEquity > peak) peak = currentEquity;
    const drawdown = peak - currentEquity;
    if (drawdown > maxDrawdown) maxDrawdown = drawdown;

    if (trade.isWin) {
      if (currentStreakKind === "win") {
        currentStreak += 1;
      } else {
        currentStreak = 1;
        currentStreakKind = "win";
      }
      if (currentStreak > longestWinStreak) longestWinStreak = currentStreak;
    } else if (trade.isLoss) {
      if (currentStreakKind === "loss") {
        currentStreak += 1;
      } else {
        currentStreak = 1;
        currentStreakKind = "loss";
      }
      if (currentStreak > longestLossStreak) longestLossStreak = currentStreak;
    } else {
      currentStreak = 0;
      currentStreakKind = null;
    }

    if (lastTradeAt === null || trade.entryTime > lastTradeAt) {
      lastTradeAt = trade.entryTime;
    }

    if (index < adherenceScores.length) {
      const score = adherenceScores[index] ?? 0;
      if (score >= threshold) {
        // counted in adherence-adjusted below
      }
    }
  });

  const n = trades.length;
  const winRate = n > 0 ? wins / n : 0;
  const avgR = n > 0 ? sumR / n : 0;
  const expectancy = avgR;
  const profitFactor =
    grossLosses > 0 ? grossWins / grossLosses : grossWins > 0 ? Infinity : 0;

  const adherenceAvg =
    adherenceScores.length > 0
      ? adherenceScores.reduce((a, b) => a + b, 0) / adherenceScores.length
      : 0;

  let adherenceAdjustedR = 0;
  trades.forEach((trade, index) => {
    const score = adherenceScores[index];
    if (typeof score === "number" && score >= threshold) {
      adherenceAdjustedR += trade.pnlR ?? 0;
    }
  });

  if (n === 0) {
    bestR = 0;
    worstR = 0;
  }

  return {
    trades: n,
    wins,
    losses,
    breakeven,
    winRate,
    avgR,
    totalR,
    profitFactor: Number.isFinite(profitFactor) ? profitFactor : 0,
    expectancy,
    maxDrawdown,
    bestR: bestR === -Infinity ? 0 : bestR,
    worstR: worstR === Infinity ? 0 : worstR,
    longestWinStreak,
    longestLossStreak,
    adherenceAvg,
    adherenceAdjustedR,
    lastTradeAt,
  };
}

export function performanceBand(winRate: number): {
  label: string;
  variant: "success" | "warning" | "destructive" | "muted";
} {
  if (winRate >= 0.55) return { label: "Strong", variant: "success" };
  if (winRate >= 0.45) return { label: "Fair", variant: "warning" };
  if (winRate > 0) return { label: "Weak", variant: "destructive" };
  return { label: "No data", variant: "muted" };
}

export function expectancyBand(expectancy: number): {
  label: string;
  variant: "success" | "warning" | "destructive" | "muted";
} {
  if (expectancy > 0.2) return { label: "Positive edge", variant: "success" };
  if (expectancy > 0) return { label: "Marginal", variant: "warning" };
  if (expectancy < 0) return { label: "Negative edge", variant: "destructive" };
  return { label: "Flat", variant: "muted" };
}
