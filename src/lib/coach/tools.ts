import { prisma } from "@/lib/db";
import type { AITool } from "@/lib/ai";

export const COACH_TOOLS: AITool[] = [
  {
    name: "queryTrades",
    description:
      "Query the user's closed trades by filters. Returns compact summaries suitable for citations.",
    parameters: {
      type: "object",
      properties: {
        accountId: { type: "string" },
        dateFrom: { type: "string", format: "date" },
        dateTo: { type: "string", format: "date" },
        pair: { type: "string" },
        direction: { type: "string", enum: ["LONG", "SHORT"] },
        setupId: { type: "string" },
        grade: { type: "string", enum: ["A_PLUS", "A", "B", "C", "D", "F"] },
        minRR: { type: "number" },
        limit: { type: "number", default: 20 },
      },
    },
  },
  {
    name: "getTradeContext",
    description:
      "Get full context for a single trade including pre-flight check-in, post-trade check-in, risk events, setup adherence, and why-I-took-this text.",
    parameters: {
      type: "object",
      properties: { tradeId: { type: "string" } },
      required: ["tradeId"],
    },
  },
  {
    name: "getGoals",
    description:
      "Get the user's active process goals (e.g., 'max 2% risk', 'no FOMO entries'). Returns id, title, type, frequency, category.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "getRules",
    description:
      "Get the user's active rules from Playbook setups (setup conditions, anti-bad-habit rules).",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "flagRuleBreak",
    description:
      "Flag that a trade broke a specific rule. Creates a TradeEditLog entry with the rule and an optional explanation.",
    parameters: {
      type: "object",
      properties: {
        tradeId: { type: "string" },
        rule: { type: "string" },
        explanation: { type: "string" },
      },
      required: ["tradeId", "rule"],
    },
  },
  {
    name: "createGoal",
    description: "Create a new process goal for the user. Returns the created goal.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string" },
        description: { type: "string" },
        type: { type: "string", enum: ["BOOLEAN", "COUNT", "DURATION", "VALUE"] },
        target: { type: "number" },
        unit: { type: "string" },
        frequency: { type: "string", enum: ["DAILY", "WEEKLY", "MONTHLY"] },
        category: {
          type: "string",
          enum: ["PROCESS", "ANTI_BAD_HABIT", "MILESTONE", "CUSTOM"],
        },
      },
      required: ["title", "type", "frequency"],
    },
  },
  {
    name: "runProjection",
    description:
      "Run a Monte Carlo / projection from the user's actual R distribution. Returns p10/p50/p90 ending balance and risk of ruin.",
    parameters: {
      type: "object",
      properties: {
        paths: { type: "number", default: 1000 },
        trades: { type: "number", default: 100 },
        ruinThresholdPct: { type: "number", default: 50 },
      },
    },
  },
  {
    name: "detectPatterns",
    description:
      "Run the pattern detection engine over the user's last 30+ trades. Returns ranked patterns with confidence scores and evidence.",
    parameters: { type: "object", properties: {} },
  },
];

export interface ToolCallContext {
  userId: string;
}

export async function executeCoachTool(
  ctx: ToolCallContext,
  name: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  switch (name) {
    case "queryTrades":
      return runQueryTrades(ctx.userId, args);
    case "getTradeContext":
      return runGetTradeContext(ctx.userId, args);
    case "getGoals":
      return runGetGoals(ctx.userId);
    case "getRules":
      return runGetRules(ctx.userId);
    case "flagRuleBreak":
      return runFlagRuleBreak(ctx.userId, args);
    case "createGoal":
      return runCreateGoal(ctx.userId, args);
    case "runProjection":
      return runProjection(ctx.userId, args);
    case "detectPatterns":
      return runDetectPatterns(ctx.userId);
    default:
      return { error: `Unknown tool: ${name}` };
  }
}

async function runQueryTrades(userId: string, args: Record<string, unknown>) {
  const where: Record<string, unknown> = { userId, status: "CLOSED" };
  if (typeof args.accountId === "string") where.accountId = args.accountId;
  if (typeof args.pair === "string") where.pair = args.pair;
  if (typeof args.direction === "string") where.direction = args.direction;
  if (typeof args.setupId === "string") where.setupId = args.setupId;
  if (typeof args.grade === "string") where.grade = args.grade;
  if (typeof args.minRR === "number") {
    where.pnlR = { gte: args.minRR.toString() };
  }
  if (args.dateFrom || args.dateTo) {
    const range: Record<string, Date> = {};
    if (typeof args.dateFrom === "string") {
      range.gte = new Date(args.dateFrom);
    }
    if (typeof args.dateTo === "string") {
      range.lte = new Date(args.dateTo);
    }
    where.entryTime = range;
  }
  const limit = Math.min(Math.max(Number(args.limit ?? 20), 1), 100);
  const trades = await prisma.trade.findMany({
    where,
    orderBy: { entryTime: "desc" },
    take: limit,
    select: {
      id: true,
      pair: true,
      direction: true,
      session: true,
      status: true,
      pnl: true,
      pnlR: true,
      entryTime: true,
      exitTime: true,
      grade: true,
      confidenceEntry: true,
      emotionEntry: true,
      whyITookThis: true,
    },
  });
  return trades.map((t) => ({
    id: t.id,
    pair: t.pair,
    direction: t.direction,
    session: t.session,
    pnl: t.pnl ? Number(t.pnl.toString()) : 0,
    pnlR: t.pnlR ? Number(t.pnlR.toString()) : 0,
    entryTime: t.entryTime.toISOString(),
    exitTime: t.exitTime?.toISOString() ?? null,
    grade: t.grade,
    confidence: t.confidenceEntry,
    emotion: t.emotionEntry,
    whySnippet: (t.whyITookThis ?? "").slice(0, 120),
  }));
}

async function runGetTradeContext(
  userId: string,
  args: Record<string, unknown>,
) {
  const tradeId = String(args.tradeId ?? "");
  if (!tradeId) return { error: "tradeId required" };
  const trade = await prisma.trade.findFirst({
    where: { id: tradeId, userId },
    include: {
      checkIn: true,
      account: { select: { name: true, currency: true } },
      setup: { select: { id: true, name: true } },
    },
  });
  if (!trade) return { error: "Trade not found" };
  return {
    id: trade.id,
    pair: trade.pair,
    direction: trade.direction,
    session: trade.session,
    pnl: trade.pnl ? Number(trade.pnl.toString()) : 0,
    pnlR: trade.pnlR ? Number(trade.pnlR.toString()) : 0,
    riskPct: Number(trade.riskPct.toString()),
    rrPlanned: trade.rrPlanned ? Number(trade.rrPlanned.toString()) : null,
    grade: trade.grade,
    confidenceEntry: trade.confidenceEntry,
    emotionEntry: trade.emotionEntry,
    whyITookThis: trade.whyITookThis,
    lessonsLearned: trade.lessonsLearned,
    tags: trade.tags,
    preFlightPassed: trade.preFlightPassed,
    account: trade.account.name,
    setup: trade.setup?.name ?? null,
    entryTime: trade.entryTime.toISOString(),
    exitTime: trade.exitTime?.toISOString() ?? null,
    preCheckIn: trade.checkIn
      ? {
          mood: trade.checkIn.mood,
          energy: trade.checkIn.energy,
          fomo: trade.checkIn.fomo,
          hesitation: trade.checkIn.hesitation,
          dqs: trade.checkIn.dqs,
          gutFeel: trade.checkIn.gutFeel,
        }
      : null,
  };
}

async function runGetGoals(userId: string) {
  const goals = await prisma.goal.findMany({
    where: { userId, isActive: true },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      title: true,
      description: true,
      type: true,
      target: true,
      unit: true,
      frequency: true,
      category: true,
    },
  });
  return goals.map((g) => ({
    id: g.id,
    title: g.title,
    description: g.description,
    type: g.type,
    target: g.target ? Number(g.target.toString()) : null,
    unit: g.unit,
    frequency: g.frequency,
    category: g.category,
  }));
}

async function runGetRules(userId: string) {
  const setups = await prisma.setup.findMany({
    where: { userId, status: { not: "RETIRED" } },
    orderBy: { name: "asc" },
    include: {
      rules: {
        orderBy: { order: "asc" },
        take: 20,
      },
    },
  });
  return setups.map((s) => ({
    setupId: s.id,
    setupName: s.name,
    market: s.market,
    rules: s.rules.map((r) => ({
      category: r.category,
      field: r.field,
      operator: r.operator,
      humanText: r.humanText,
      required: r.required,
      weight: r.weight,
    })),
  }));
}

async function runFlagRuleBreak(
  userId: string,
  args: Record<string, unknown>,
) {
  const tradeId = String(args.tradeId ?? "");
  const rule = String(args.rule ?? "");
  if (!tradeId || !rule) {
    return { error: "tradeId and rule required" };
  }
  const trade = await prisma.trade.findFirst({
    where: { id: tradeId, userId },
    select: { id: true },
  });
  if (!trade) return { error: "Trade not found" };
  const log = await prisma.tradeEditLog.create({
    data: {
      tradeId: trade.id,
      userId,
      diff: {
        ruleBreak: { rule, explanation: String(args.explanation ?? "") },
      },
      reason: `Coach flagged rule break: ${rule}`,
    },
  });
  return { ok: true, logId: log.id };
}

async function runCreateGoal(
  userId: string,
  args: Record<string, unknown>,
) {
  const title = String(args.title ?? "").trim();
  if (!title) return { error: "title required" };
  const type = String(args.type ?? "BOOLEAN") as
    | "BOOLEAN"
    | "COUNT"
    | "DURATION"
    | "VALUE";
  const frequency = String(args.frequency ?? "DAILY") as
    | "DAILY"
    | "WEEKLY"
    | "MONTHLY";
  const category = String(args.category ?? "PROCESS") as
    | "PROCESS"
    | "ANTI_BAD_HABIT"
    | "MILESTONE"
    | "CUSTOM";
  const goal = await prisma.goal.create({
    data: {
      userId,
      title,
      description: typeof args.description === "string" ? args.description : null,
      type,
      target:
        typeof args.target === "number"
          ? args.target.toFixed(4)
          : null,
      unit: typeof args.unit === "string" ? args.unit : null,
      frequency,
      category,
      startDate: new Date(),
      isAiSuggested: true,
    },
  });
  return { id: goal.id, title: goal.title };
}

async function runProjection(
  userId: string,
  args: Record<string, unknown>,
) {
  const paths = Math.min(Math.max(Number(args.paths ?? 200), 50), 1000);
  const trades = Math.min(Math.max(Number(args.trades ?? 100), 20), 500);
  const closed = await prisma.trade.findMany({
    where: { userId, status: "CLOSED" },
    orderBy: { entryTime: "desc" },
    take: 200,
    select: { pnlR: true, pnl: true, riskAmount: true, account: { select: { startingBalance: true } } },
  });
  if (closed.length < 10) {
    return { error: "Insufficient history to project. Need at least 10 closed trades." };
  }
  const rs: number[] = [];
  for (const t of closed) {
    if (t.pnlR !== null) rs.push(Number(t.pnlR.toString()));
  }
  if (rs.length === 0) return { error: "No R-multiples found" };
  const wins = rs.filter((r) => r > 0);
  const losses = rs.filter((r) => r < 0);
  const winRate = wins.length / rs.length;
  const avgWin = wins.length
    ? wins.reduce((a, b) => a + b, 0) / wins.length
    : 0;
  const avgLoss = losses.length
    ? Math.abs(losses.reduce((a, b) => a + b, 0) / losses.length)
    : 0;
  const avgRR = avgLoss > 0 ? avgWin / avgLoss : 1;
  const ruinThresholdPct = Math.min(
    Math.max(Number(args.ruinThresholdPct ?? 50), 10),
    90,
  );
  const startingBalance = closed[0]?.account?.startingBalance
    ? Number(closed[0].account.startingBalance.toString())
    : 10000;
  const riskPct = 2;
  const finals: number[] = [];
  let ruined = 0;
  for (let i = 0; i < paths; i += 1) {
    let equity = startingBalance;
    let dead = false;
    for (let t = 0; t < trades; t += 1) {
      if (dead) break;
      const win = Math.random() < winRate;
      const r = win
        ? Math.max(0.3, avgWin + (Math.random() - 0.5) * avgWin * 0.4)
        : -Math.max(0.3, avgLoss + (Math.random() - 0.5) * avgLoss * 0.4);
      equity += equity * (riskPct / 100) * r;
      if (equity <= startingBalance * (1 - ruinThresholdPct / 100)) {
        dead = true;
        ruined += 1;
        break;
      }
    }
    finals.push(equity);
  }
  finals.sort((a, b) => a - b);
  const pct = (p: number) => finals[Math.floor((finals.length - 1) * p)];
  return {
    kind: "MONTE_CARLO_ROR",
    pathsRun: paths,
    survivalProbability: (paths - ruined) / paths,
    ruinProbability: ruined / paths,
    winRate,
    avgRR,
    p10EndingBalance: pct(0.1),
    p50EndingBalance: pct(0.5),
    p90EndingBalance: pct(0.9),
    meanEndingBalance:
      finals.reduce((a, b) => a + b, 0) / Math.max(finals.length, 1),
  };
}

async function runDetectPatterns(userId: string) {
  const trades = await prisma.trade.findMany({
    where: { userId, status: "CLOSED" },
    orderBy: { entryTime: "desc" },
    take: 100,
    select: {
      id: true,
      entryTime: true,
      pair: true,
      session: true,
      pnlR: true,
      emotionEntry: true,
      confidenceEntry: true,
      riskPct: true,
      checkIn: {
        select: { mood: true, fomo: true, hesitation: true, dqs: true },
      },
    },
  });
  if (trades.length < 20) {
    return { patterns: [], message: "Need at least 20 trades for pattern detection." };
  }
  const byDay: Record<number, { wins: number; total: number }> = {};
  const bySession: Record<string, { wins: number; total: number }> = {};
  const byPair: Record<string, { wins: number; total: number }> = {};
  let postLossWins = 0;
  let postLossTotal = 0;
  let postWinWins = 0;
  let postWinTotal = 0;
  let fomoLosses = 0;
  let fomoTotal = 0;
  let lowMoodLosses = 0;
  let lowMoodTotal = 0;
  let sizeCreep = 0;
  let lastSize = 0;
  let sizeCreepAfterWin = 0;
  let lastResult = 0;
  let lastEntry = new Date(0);
  for (let i = trades.length - 1; i >= 0; i -= 1) {
    const t = trades[i];
    if (!t) continue;
    const r = t.pnlR ? Number(t.pnlR.toString()) : 0;
    const win = r > 0;
    const day = new Date(t.entryTime).getUTCDay();
    const dayStats = byDay[day] ?? { wins: 0, total: 0 };
    dayStats.total += 1;
    if (win) dayStats.wins += 1;
    byDay[day] = dayStats;
    if (t.session) {
      const s = bySession[t.session] ?? { wins: 0, total: 0 };
      s.total += 1;
      if (win) s.wins += 1;
      bySession[t.session] = s;
    }
    const p = byPair[t.pair] ?? { wins: 0, total: 0 };
    p.total += 1;
    if (win) p.wins += 1;
    byPair[t.pair] = p;
    if (lastEntry.getTime() > 0) {
      const gapMin = (t.entryTime.getTime() - lastEntry.getTime()) / 60000;
      if (gapMin < 30 && lastResult < 0) {
        postLossTotal += 1;
        if (win) postLossWins += 1;
      } else if (lastResult > 0) {
        postWinTotal += 1;
        if (win) postWinWins += 1;
      }
    }
    if (t.checkIn?.fomo) {
      fomoTotal += 1;
      if (!win) fomoLosses += 1;
    }
    if (t.checkIn?.mood !== null && t.checkIn?.mood !== undefined && t.checkIn.mood < 5) {
      lowMoodTotal += 1;
      if (!win) lowMoodLosses += 1;
    }
    const size = Number(t.riskPct.toString());
    if (lastSize > 0 && size > lastSize * 1.3) {
      sizeCreep += 1;
      if (lastResult > 0) sizeCreepAfterWin += 1;
    }
    lastSize = size;
    lastResult = r;
    lastEntry = t.entryTime;
  }
  const patterns: Array<{ title: string; description: string; confidence: number; evidence: unknown }> = [];
  for (const [dayStr, stats] of Object.entries(byDay)) {
    if (stats.total >= 5) {
      const wr = stats.wins / stats.total;
      if (wr < 0.4) {
        patterns.push({
          title: `Loss-heavy day: ${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][Number(dayStr)] ?? dayStr}`,
          description: `You win only ${(wr * 100).toFixed(0)}% of trades on this day (${stats.total} trades).`,
          confidence: Math.min(0.95, 0.4 + stats.total * 0.05),
          evidence: { dayOfWeek: dayStr, total: stats.total, wins: stats.wins, winRate: wr },
        });
      } else if (wr > 0.7) {
        patterns.push({
          title: `Strong day: ${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][Number(dayStr)] ?? dayStr}`,
          description: `You win ${(wr * 100).toFixed(0)}% of trades on this day. Protect it.`,
          confidence: Math.min(0.95, 0.4 + stats.total * 0.05),
          evidence: { dayOfWeek: dayStr, total: stats.total, wins: stats.wins, winRate: wr },
        });
      }
    }
  }
  for (const [session, stats] of Object.entries(bySession)) {
    if (stats.total >= 5) {
      const wr = stats.wins / stats.total;
      if (wr < 0.4) {
        patterns.push({
          title: `Loss-heavy session: ${session}`,
          description: `Win rate in ${session} is ${(wr * 100).toFixed(0)}% across ${stats.total} trades.`,
          confidence: Math.min(0.9, 0.4 + stats.total * 0.04),
          evidence: { session, total: stats.total, winRate: wr },
        });
      }
    }
  }
  if (postLossTotal >= 5) {
    const wr = postLossWins / postLossTotal;
    const comparisonWR = postWinTotal > 0 ? postWinWins / postWinTotal : 0;
    if (wr < comparisonWR * 0.75) {
      patterns.push({
        title: "Tilt signal: poor results after a loss",
        description: `Win rate within 30 min of a loss is ${(wr * 100).toFixed(0)}% vs ${(comparisonWR * 100).toFixed(0)}% after a win.`,
        confidence: Math.min(0.85, 0.4 + postLossTotal * 0.05),
        evidence: { postLoss: { wins: postLossWins, total: postLossTotal }, postWin: { wins: postWinWins, total: postWinTotal } },
      });
    }
  }
  if (fomoTotal >= 3) {
    const lossRate = fomoLosses / fomoTotal;
    if (lossRate > 0.6) {
      patterns.push({
        title: "FOMO = loss",
        description: `When FOMO is on, you lose ${(lossRate * 100).toFixed(0)}% of the time.`,
        confidence: Math.min(0.9, 0.4 + fomoTotal * 0.05),
        evidence: { fomoTrades: fomoTotal, losses: fomoLosses },
      });
    }
  }
  if (lowMoodTotal >= 3) {
    const lossRate = lowMoodLosses / lowMoodTotal;
    if (lossRate > 0.6) {
      patterns.push({
        title: "Low mood = loss",
        description: `Trades taken when pre-flight mood < 5 lose ${(lossRate * 100).toFixed(0)}% of the time.`,
        confidence: Math.min(0.85, 0.4 + lowMoodTotal * 0.05),
        evidence: { lowMoodTrades: lowMoodTotal, losses: lowMoodLosses },
      });
    }
  }
  if (sizeCreep >= 3 && sizeCreepAfterWin >= 2) {
    patterns.push({
      title: "Size creep after wins",
      description: `You size up after winning trades. Detected ${sizeCreepAfterWin} such size-ups in the last ${trades.length} trades.`,
      confidence: Math.min(0.8, 0.4 + sizeCreepAfterWin * 0.1),
      evidence: { sizeCreepCount: sizeCreep, afterWinCount: sizeCreepAfterWin },
    });
  }
  return { patterns, sampleSize: trades.length };
}
