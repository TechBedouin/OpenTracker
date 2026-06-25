import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { auth } from "@/lib/auth";
import type { SetupFilters } from "@/lib/validators/playbook";
import { detectDrift } from "@/lib/playbook/drift";
import { shouldRetire } from "@/lib/playbook/retirement";
import {
  calculateSetupPerformance,
  normalizeTrades,
} from "@/lib/playbook/performance";
import type { SetupPerformanceKpis } from "@/lib/playbook/performance";

const SETUP_INCLUDE = {
  rules: { orderBy: [{ category: "asc" as const }, { order: "asc" as const }] },
  checklist: { orderBy: { order: "asc" as const } },
  tags: true,
  examples: { orderBy: { takenAt: "desc" as const } },
  notes: { orderBy: { createdAt: "desc" as const } },
  performance: true,
  versions: { orderBy: { version: "desc" as const } },
  adherence: {
    select: { id: true, score: true, tradeId: true, createdAt: true },
    orderBy: { createdAt: "desc" as const },
  },
  _count: {
    select: {
      trades: true,
      adherence: true,
      versions: true,
      examples: true,
    },
  },
} satisfies Prisma.SetupInclude;

export type SetupWithRelations = Prisma.SetupGetPayload<{
  include: typeof SETUP_INCLUDE;
}>;

function ensureUserId(userId: string | undefined): string {
  if (!userId) throw new Error("Unauthorized");
  return userId;
}

function buildWhere(
  userId: string,
  filters: SetupFilters
): Prisma.SetupWhereInput {
  const where: Prisma.SetupWhereInput = { userId };
  if (filters.market) where.market = filters.market;
  if (filters.status) where.status = filters.status;
  if (filters.session) where.session = filters.session;
  if (filters.search && filters.search.length > 0) {
    where.OR = [
      { name: { contains: filters.search, mode: "insensitive" } },
      { description: { contains: filters.search, mode: "insensitive" } },
    ];
  }
  return where;
}

function buildOrderBy(
  sort: SetupFilters["sort"]
): Prisma.SetupOrderByWithRelationInput {
  switch (sort) {
    case "name:asc":
      return { name: "asc" };
    case "name:desc":
      return { name: "desc" };
    case "createdAt:asc":
      return { createdAt: "asc" };
    case "createdAt:desc":
      return { createdAt: "desc" };
    default:
      return { createdAt: "desc" };
  }
}

export async function listSetups(filters: SetupFilters = {}) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const setups = await prisma.setup.findMany({
    where: buildWhere(userId, filters),
    include: SETUP_INCLUDE,
    orderBy: buildOrderBy(filters.sort),
  });
  return setups;
}

export async function listActiveSetups() {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.setup.findMany({
    where: { userId, status: { not: "RETIRED" } },
    select: { id: true, name: true, market: true, status: true },
    orderBy: { name: "asc" },
  });
}

export async function getSetup(id: string): Promise<SetupWithRelations | null> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.setup.findFirst({
    where: { id, userId },
    include: SETUP_INCLUDE,
  });
}

export async function createSetupRecord(
  userId: string,
  data: {
    name: string;
    description: string | null;
    market: string;
    session: string | null;
    htfTimeframe: string | null;
    ltfTimeframe: string | null;
    rrTarget: number | null;
    status: "ACTIVE" | "WATCHLIST" | "RETIRED";
    tagIds: string[];
    rules: Array<{
      category: string;
      order: number;
      field: string;
      operator: string;
      value: unknown;
      humanText: string;
      required: boolean;
      weight: number;
    }>;
    checklist: Array<{
      order: number;
      text: string;
      type: "YES_NO" | "SCALE_1_5" | "NOTE";
      weight: number;
      required: boolean;
      groupLabel: string | null;
    }>;
  }
) {
  return prisma.$transaction(async (tx) => {
    const setup = await tx.setup.create({
      data: {
        userId,
        name: data.name,
        description: data.description,
        market: data.market,
        session: data.session,
        htfTimeframe: data.htfTimeframe,
        ltfTimeframe: data.ltfTimeframe,
        rrTarget: data.rrTarget,
        status: data.status,
        currentVersion: 1,
        tags:
          data.tagIds.length > 0
            ? { connect: data.tagIds.map((id) => ({ id })) }
            : undefined,
      },
    });

    if (data.rules.length > 0) {
      await tx.setupRule.createMany({
        data: data.rules.map((r) => ({
          setupId: setup.id,
          category: r.category as "HTF" | "LTF" | "ENTRY" | "SL" | "TP" | "CONTEXT",
          order: r.order,
          field: r.field,
          operator: r.operator,
          value: r.value as Prisma.InputJsonValue,
          humanText: r.humanText,
          required: r.required,
          weight: r.weight,
        })),
      });
    }

    if (data.checklist.length > 0) {
      await tx.checklistItem.createMany({
        data: data.checklist.map((c) => ({
          setupId: setup.id,
          order: c.order,
          text: c.text,
          type: c.type,
          weight: c.weight,
          required: c.required,
          groupLabel: c.groupLabel,
        })),
      });
    }

    const snapshot = {
      name: data.name,
      description: data.description,
      market: data.market,
      session: data.session,
      htfTimeframe: data.htfTimeframe,
      ltfTimeframe: data.ltfTimeframe,
      rrTarget: data.rrTarget,
      status: data.status,
      rules: data.rules,
      checklist: data.checklist,
    };

    const version = await tx.setupVersion.create({
      data: {
        setupId: setup.id,
        version: 1,
        snapshot: snapshot as Prisma.InputJsonValue,
        changeNote: "Initial version",
      },
    });

    return { setup, version };
  });
}

export async function updateSetupRecord(
  userId: string,
  setupId: string,
  data: {
    name?: string;
    description?: string | null;
    market?: string;
    session?: string | null;
    htfTimeframe?: string | null;
    ltfTimeframe?: string | null;
    rrTarget?: number | null;
    status?: "ACTIVE" | "WATCHLIST" | "RETIRED";
    retiredReason?: string | null;
    tagIds?: string[];
    rules?: Array<{
      category: string;
      order: number;
      field: string;
      operator: string;
      value: unknown;
      humanText: string;
      required: boolean;
      weight: number;
    }>;
    checklist?: Array<{
      order: number;
      text: string;
      type: "YES_NO" | "SCALE_1_5" | "NOTE";
      weight: number;
      required: boolean;
      groupLabel: string | null;
    }>;
    changeNote?: string;
  }
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.setup.findFirst({
      where: { id: setupId, userId },
      include: {
        rules: true,
        checklist: true,
      },
    });
    if (!existing) throw new Error("Setup not found");

    const updateData: Prisma.SetupUpdateInput = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined)
      updateData.description = data.description;
    if (data.market !== undefined) updateData.market = data.market;
    if (data.session !== undefined) updateData.session = data.session;
    if (data.htfTimeframe !== undefined)
      updateData.htfTimeframe = data.htfTimeframe;
    if (data.ltfTimeframe !== undefined)
      updateData.ltfTimeframe = data.ltfTimeframe;
    if (data.rrTarget !== undefined) updateData.rrTarget = data.rrTarget;
    if (data.status !== undefined) {
      updateData.status = data.status;
      if (data.status === "RETIRED") {
        updateData.retiredAt = new Date();
      } else {
        updateData.retiredAt = null;
        updateData.retiredReason = null;
      }
    }
    if (data.retiredReason !== undefined)
      updateData.retiredReason = data.retiredReason;

    if (data.tagIds !== undefined) {
      updateData.tags = {
        set: data.tagIds.map((id) => ({ id })),
      };
    }

    const updated = await tx.setup.update({
      where: { id: setupId },
      data: updateData,
    });

    const rulesChanged =
      data.rules !== undefined &&
      (data.rules.length !== existing.rules.length ||
        data.rules.some(
          (r, idx) =>
            existing.rules[idx]?.field !== r.field ||
            existing.rules[idx]?.operator !== r.operator ||
            JSON.stringify(existing.rules[idx]?.value) !== JSON.stringify(r.value)
        ));

    const checklistChanged =
      data.checklist !== undefined &&
      (data.checklist.length !== existing.checklist.length ||
        data.checklist.some(
          (c, idx) => existing.checklist[idx]?.text !== c.text
        ));

    if (rulesChanged && data.rules) {
      await tx.setupRule.deleteMany({ where: { setupId } });
      if (data.rules.length > 0) {
        await tx.setupRule.createMany({
          data: data.rules.map((r) => ({
            setupId,
            category: r.category as "HTF" | "LTF" | "ENTRY" | "SL" | "TP" | "CONTEXT",
            order: r.order,
            field: r.field,
            operator: r.operator,
            value: r.value as Prisma.InputJsonValue,
            humanText: r.humanText,
            required: r.required,
            weight: r.weight,
          })),
        });
      }
    }

    if (checklistChanged && data.checklist) {
      await tx.checklistItem.deleteMany({ where: { setupId } });
      if (data.checklist.length > 0) {
        await tx.checklistItem.createMany({
          data: data.checklist.map((c) => ({
            setupId,
            order: c.order,
            text: c.text,
            type: c.type,
            weight: c.weight,
            required: c.required,
            groupLabel: c.groupLabel,
          })),
        });
      }
    }

    if (rulesChanged || checklistChanged) {
      const newVersion = existing.currentVersion + 1;
      const rules = data.rules ?? existing.rules;
      const checklist = data.checklist ?? existing.checklist;
      const snapshot = {
        name: data.name ?? existing.name,
        description: data.description ?? existing.description,
        market: data.market ?? existing.market,
        session: data.session ?? existing.session,
        htfTimeframe: data.htfTimeframe ?? existing.htfTimeframe,
        ltfTimeframe: data.ltfTimeframe ?? existing.ltfTimeframe,
        rrTarget: data.rrTarget ?? existing.rrTarget,
        status: data.status ?? existing.status,
        rules: rules.map((r) => ({
          category: r.category,
          order: r.order,
          field: r.field,
          operator: r.operator,
          value: r.value,
          humanText: r.humanText,
          required: r.required,
          weight: r.weight,
        })),
        checklist: checklist.map((c) => ({
          order: c.order,
          text: c.text,
          type: c.type,
          weight: c.weight,
          required: c.required,
          groupLabel: c.groupLabel,
        })),
      };
      await tx.setupVersion.create({
        data: {
          setupId,
          version: newVersion,
          snapshot: snapshot as Prisma.InputJsonValue,
          changeNote: data.changeNote ?? "Updated rules/checklist",
        },
      });
      await tx.setup.update({
        where: { id: setupId },
        data: { currentVersion: newVersion },
      });
    }

    return updated;
  });
}

export async function deleteSetupRecord(userId: string, setupId: string) {
  const existing = await prisma.setup.findFirst({
    where: { id: setupId, userId },
    select: { id: true },
  });
  if (!existing) throw new Error("Setup not found");
  await prisma.setup.delete({ where: { id: existing.id } });
  return { id: existing.id };
}

export async function retireSetupRecord(
  userId: string,
  setupId: string,
  reason: string
) {
  const existing = await prisma.setup.findFirst({
    where: { id: setupId, userId },
    select: { id: true, status: true },
  });
  if (!existing) throw new Error("Setup not found");
  return prisma.setup.update({
    where: { id: existing.id },
    data: {
      status: "RETIRED",
      retiredReason: reason,
      retiredAt: new Date(),
    },
  });
}

export async function getSetupPerformance(setupId: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const setup = await prisma.setup.findFirst({
    where: { id: setupId, userId },
    select: { id: true, userId: true },
  });
  if (!setup) throw new Error("Setup not found");

  const trades = await prisma.trade.findMany({
    where: { userId, setupId, status: "CLOSED" },
    select: {
      id: true,
      pnl: true,
      pnlR: true,
      entryTime: true,
      exitTime: true,
    },
    orderBy: { entryTime: "asc" },
  });

  const adherence = await prisma.adherenceRecord.findMany({
    where: { setupId, trade: { userId } },
    select: { score: true, trade: { select: { entryTime: true } } },
    orderBy: { createdAt: "asc" },
  });

  const adherenceByTradeTime = new Map<number, number>();
  for (const a of adherence) {
    const t = a.trade.entryTime.getTime();
    adherenceByTradeTime.set(t, a.score);
  }

  const alignedScores: number[] = [];
  const alignedTrades = trades.map((t) => {
    const score = adherenceByTradeTime.get(t.entryTime.getTime());
    if (typeof score === "number") alignedScores.push(score);
    return t;
  });

  const normalized = normalizeTrades(alignedTrades);
  const kpis = calculateSetupPerformance({
    trades: normalized,
    adherenceScores: alignedScores,
    adherenceThreshold: 80,
  });

  const baseline = await computeBaselineWindow(userId, setupId);
  const drift = computeDriftFromTrades(trades, baseline);

  const recentN = Math.max(0, trades.length - baseline.n);
  const recentSlice = trades.slice(Math.max(0, trades.length - 30));
  const recentWins = recentSlice.filter((t) =>
    t.pnlR ? Number(t.pnlR) > 0 : Number(t.pnl) > 0
  ).length;
  const recentWinRate =
    recentSlice.length > 0 ? recentWins / recentSlice.length : 0;

  return {
    kpis,
    drift,
    baseline,
    recent: {
      n: recentN,
      winRate: recentWinRate,
      trades: alignedScores.length,
    },
  };
}

async function computeBaselineWindow(userId: string, setupId: string) {
  const trades = await prisma.trade.findMany({
    where: { userId, setupId, status: "CLOSED" },
    select: {
      pnl: true,
      pnlR: true,
      entryTime: true,
      exitTime: true,
    },
    orderBy: { entryTime: "asc" },
  });
  if (trades.length === 0) {
    return { n: 0, winRate: 0, avgR: 0 };
  }
  const baselineN = Math.min(50, Math.floor(trades.length / 2));
  const baseline = trades.slice(0, baselineN);
  const wins = baseline.filter((t) => (t.pnlR ? Number(t.pnlR) > 0 : Number(t.pnl) > 0)).length;
  return {
    n: baseline.length,
    winRate: baseline.length > 0 ? wins / baseline.length : 0,
    avgR:
      baseline.length > 0
        ? baseline.reduce((s, t) => s + (t.pnlR ? Number(t.pnlR) : 0), 0) /
          baseline.length
        : 0,
  };
}

function computeDriftFromTrades(
  allTrades: Array<{ pnlR: Prisma.Decimal | null; pnl: Prisma.Decimal | null }>,
  baseline: { n: number; winRate: number; avgR: number }
) {
  if (baseline.n === 0 || allTrades.length < 5) {
    return detectDrift({
      baselineWR: 0,
      baselineN: 0,
      recentWR: 0,
      recentN: 0,
    });
  }
  const recentN = Math.min(30, allTrades.length - baseline.n);
  if (recentN < 5) {
    return detectDrift({
      baselineWR: baseline.winRate,
      baselineN: baseline.n,
      recentWR: baseline.winRate,
      recentN: baseline.n,
    });
  }
  const recentSlice = allTrades.slice(allTrades.length - recentN);
  const recentWins = recentSlice.filter((t) =>
    t.pnlR ? Number(t.pnlR) > 0 : Number(t.pnl) > 0
  ).length;
  const recentWR = recentWins / recentSlice.length;
  return detectDrift({
    baselineWR: baseline.winRate,
    baselineN: baseline.n,
    recentWR,
    recentN: recentSlice.length,
  });
}

export async function getAdherenceForSetup(setupId: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const records = await prisma.adherenceRecord.findMany({
    where: { setupId, trade: { userId } },
    select: {
      id: true,
      score: true,
      totalWeight: true,
      passedWeight: true,
      createdAt: true,
      trade: { select: { id: true, entryTime: true, pnlR: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 90,
  });
  return records;
}

export async function submitChecklist(input: {
  setupId: string;
  versionId?: string;
  responses: Record<string, boolean | number | string>;
  devilsAdvocate?: { points: { text: string; acknowledged: boolean }[] };
  totalWeight: number;
  passedWeight: number;
  score: number;
  violations: Array<{ itemId: string; text: string; weight: number; reason: string }>;
}) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);

  const setup = await prisma.setup.findFirst({
    where: { id: input.setupId, userId },
    select: { id: true, currentVersion: true },
  });
  if (!setup) throw new Error("Setup not found");

  const latestVersion = await prisma.setupVersion.findFirst({
    where: { setupId: input.setupId },
    orderBy: { version: "desc" },
    select: { id: true },
  });
  const versionId = input.versionId ?? latestVersion?.id;
  if (!versionId) throw new Error("No setup version available");

  return {
    setupId: setup.id,
    versionId,
    totalWeight: input.totalWeight,
    passedWeight: input.passedWeight,
    score: input.score,
    violations: input.violations,
    devilsAdvocate: input.devilsAdvocate ?? null,
  };
}

export async function getVersionHistory(setupId: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const setup = await prisma.setup.findFirst({
    where: { id: setupId, userId },
    select: { id: true },
  });
  if (!setup) throw new Error("Setup not found");
  return prisma.setupVersion.findMany({
    where: { setupId: setup.id },
    orderBy: { version: "desc" },
  });
}

export async function getDriftFlags() {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const setups = await prisma.setup.findMany({
    where: { userId, status: "ACTIVE" },
    select: { id: true, name: true, market: true },
  });
  const results: Array<{
    setupId: string;
    name: string;
    market: string;
    driftState: "HEALTHY" | "DRIFTING" | "BROKEN";
    confidence: number;
    message: string;
  }> = [];
  for (const s of setups) {
    try {
      const { drift, recent } = await getSetupPerformance(s.id);
      if (drift.driftState !== "HEALTHY" && recent.trades >= 5) {
        results.push({
          setupId: s.id,
          name: s.name,
          market: s.market,
          driftState: drift.driftState,
          confidence: drift.confidence,
          message: drift.message,
        });
      }
    } catch {
      // ignore
    }
  }
  return results;
}

export async function getRetirementCandidates() {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const setups = await prisma.setup.findMany({
    where: { userId, status: { not: "RETIRED" } },
    select: { id: true, name: true, market: true, createdAt: true },
  });
  const out: Array<{
    setupId: string;
    name: string;
    market: string;
    reason: string;
    confidence: number;
    severity: "none" | "watch" | "retire";
    drivers: string[];
    stats: SetupPerformanceKpis | null;
    daysSinceLastTrade: number;
  }> = [];
  const now = Date.now();
  for (const s of setups) {
    try {
      const { kpis } = await getSetupPerformance(s.id);
      const days = kpis.lastTradeAt
        ? Math.floor((now - kpis.lastTradeAt.getTime()) / (1000 * 60 * 60 * 24))
        : Math.floor((now - s.createdAt.getTime()) / (1000 * 60 * 60 * 24));
      const decision = shouldRetire({
        stats: {
          expectancy: kpis.expectancy,
          winRate: kpis.winRate,
          n: kpis.trades,
          profitFactor: kpis.profitFactor,
          avgR: kpis.avgR,
        },
        daysSinceLastTrade: days,
      });
      if (decision.severity !== "none") {
        out.push({
          setupId: s.id,
          name: s.name,
          market: s.market,
          reason: decision.reason,
          confidence: decision.confidence,
          severity: decision.severity,
          drivers: decision.drivers,
          stats: kpis,
          daysSinceLastTrade: days,
        });
      }
    } catch {
      // ignore
    }
  }
  return out.sort((a, b) => b.confidence - a.confidence);
}

export async function getAdherenceDashboard() {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const records = await prisma.adherenceRecord.findMany({
    where: { trade: { userId } },
    select: {
      score: true,
      createdAt: true,
      setup: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 1500,
  });
  return records;
}

export async function listSetupTags(userId: string) {
  return prisma.setupTag.findMany({
    where: { userId },
    orderBy: { name: "asc" },
  });
}

export async function createSetupTag(
  userId: string,
  data: { name: string; color: string }
) {
  return prisma.setupTag.create({
    data: { userId, name: data.name, color: data.color },
  });
}

export async function listSetupNotes(setupId: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.setupNote.findMany({
    where: { setupId, userId },
    orderBy: { createdAt: "desc" },
  });
}

export async function addSetupNote(
  userId: string,
  setupId: string,
  body: string
) {
  return prisma.setupNote.create({
    data: { userId, setupId, body },
  });
}

export async function deleteSetupNote(userId: string, noteId: string) {
  const note = await prisma.setupNote.findFirst({
    where: { id: noteId, userId },
    select: { id: true },
  });
  if (!note) throw new Error("Note not found");
  await prisma.setupNote.delete({ where: { id: note.id } });
  return { id: note.id };
}

export async function addExampleChart(
  userId: string,
  setupId: string,
  data: {
    chartId: string;
    outcome: string;
    grade?: string | null;
    notes?: string | null;
    takenAt: Date;
  }
) {
  const setup = await prisma.setup.findFirst({
    where: { id: setupId, userId },
    select: { id: true },
  });
  if (!setup) throw new Error("Setup not found");
  return prisma.exampleChart.create({
    data: {
      setupId: setup.id,
      chartId: data.chartId,
      outcome: data.outcome,
      grade: data.grade ?? null,
      notes: data.notes ?? null,
      takenAt: data.takenAt,
    },
  });
}

export async function listSetupExamples(setupId: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const setup = await prisma.setup.findFirst({
    where: { id: setupId, userId },
    select: { id: true },
  });
  if (!setup) throw new Error("Setup not found");
  return prisma.exampleChart.findMany({
    where: { setupId: setup.id },
    orderBy: { takenAt: "desc" },
  });
}

export async function removeExampleChart(
  userId: string,
  setupId: string,
  exampleId: string
) {
  const example = await prisma.exampleChart.findFirst({
    where: { id: exampleId, setup: { userId, id: setupId } },
    select: { id: true },
  });
  if (!example) throw new Error("Example not found");
  await prisma.exampleChart.delete({ where: { id: example.id } });
  return { id: example.id };
}
