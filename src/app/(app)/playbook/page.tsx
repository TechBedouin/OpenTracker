import Link from "next/link";
import { BookOpen, Plus, Sparkles } from "lucide-react";

import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { setupFiltersSchema, type SetupFilters } from "@/lib/validators/playbook";
import {
  SetupLibrary,
  type SetupCardData,
} from "@/components/playbook/setup-library";
import { SetupTemplates } from "@/components/playbook/setup-templates";
import { AdherenceStreak } from "@/components/playbook/adherence-streak";
import { DecayWarning } from "@/components/playbook/decay-warning";
import { listSetups, getAdherenceDashboard, getDriftFlags } from "@/lib/queries/playbook";
import { calculateSetupPerformance, normalizeTrades } from "@/lib/playbook/performance";
import { detectDrift } from "@/lib/playbook/drift";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Record<string, string | string[] | undefined>;
}

function parseFilters(params: PageProps["searchParams"]): SetupFilters {
  const get = (key: string): string | undefined => {
    const v = params[key];
    return typeof v === "string" ? v : undefined;
  };
  const partial: Record<string, string> = {};
  const market = get("market");
  const status = get("status");
  const session = get("session");
  const search = get("search");
  const sort = get("sort");
  if (market) partial.market = market;
  if (status) partial.status = status;
  if (session) partial.session = session;
  if (search) partial.search = search;
  if (sort) partial.sort = sort;
  const parsed = setupFiltersSchema.safeParse(partial);
  return parsed.success ? parsed.data : {};
}

export default async function PlaybookPage({ searchParams }: PageProps) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return null;
  }

  const filters = parseFilters(searchParams);

  const [rawSetups, driftFlags, adherenceRecords] = await Promise.all([
    listSetups({ status: undefined }),
    getDriftFlags(),
    getAdherenceDashboard(),
  ]);

  const setups: SetupCardData[] = [];
  for (const s of rawSetups) {
    const trades = await prisma.trade.findMany({
      where: { userId, setupId: s.id, status: "CLOSED" },
      select: {
        id: true,
        pnl: true,
        pnlR: true,
        entryTime: true,
        exitTime: true,
      },
      orderBy: { entryTime: "asc" },
    });
    const adherenceByTradeTime = new Map<string, number>();
    for (const record of s.adherence) {
      adherenceByTradeTime.set(record.tradeId, record.score);
    }
    const scores: number[] = [];
    for (const t of trades) {
      const score = adherenceByTradeTime.get(t.id);
      if (typeof score === "number") scores.push(score);
    }
    const normalized = normalizeTrades(
      trades.map((t) => ({
        pnl: t.pnl ? Number(t.pnl) : null,
        pnlR: t.pnlR ? Number(t.pnlR) : null,
        entryTime: t.entryTime,
        exitTime: t.exitTime,
        isWin: t.pnl ? Number(t.pnl) > 0 : false,
        isLoss: t.pnl ? Number(t.pnl) < 0 : false,
      }))
    );
    const kpis = calculateSetupPerformance({
      trades: normalized,
      adherenceScores: scores,
      adherenceThreshold: 80,
    });

    let driftState: SetupCardData["drift"] = null;
    if (trades.length >= 5) {
      const baselineN = Math.min(50, Math.floor(trades.length / 2));
      const baseline = trades.slice(0, baselineN);
      const baselineWins = baseline.filter((t) =>
        t.pnlR ? Number(t.pnlR) > 0 : t.pnl ? Number(t.pnl) > 0 : false
      ).length;
      const recentN = Math.max(5, Math.min(30, trades.length - baselineN));
      const recent = trades.slice(trades.length - recentN);
      const recentWins = recent.filter((t) =>
        t.pnlR ? Number(t.pnlR) > 0 : t.pnl ? Number(t.pnl) > 0 : false
      ).length;
      const drift = detectDrift({
        baselineWR: baseline.length > 0 ? baselineWins / baseline.length : 0,
        baselineN: baseline.length,
        recentWR: recent.length > 0 ? recentWins / recent.length : 0,
        recentN: recent.length,
      });
      driftState = {
        driftState: drift.driftState,
        confidence: drift.confidence,
        message: drift.message,
      };
    }

    setups.push({
      id: s.id,
      name: s.name,
      description: s.description,
      market: s.market,
      session: s.session,
      htfTimeframe: s.htfTimeframe,
      ltfTimeframe: s.ltfTimeframe,
      rrTarget: s.rrTarget,
      status: s.status as SetupCardData["status"],
      currentVersion: s.currentVersion,
      ruleCount: s.rules.length,
      checklistCount: s.checklist.length,
      exampleCount: s.examples.length,
      tradeCount: s._count.trades,
      tags: s.tags,
      kpis: {
        trades: kpis.trades,
        wins: kpis.wins,
        losses: kpis.losses,
        breakeven: kpis.breakeven,
        winRate: kpis.winRate,
        avgR: kpis.avgR,
        expectancy: kpis.expectancy,
        profitFactor: kpis.profitFactor,
        maxDrawdown: kpis.maxDrawdown,
        adherenceAvg: kpis.adherenceAvg,
        adherenceAdjustedR: kpis.adherenceAdjustedR,
        totalR: kpis.totalR,
        bestR: kpis.bestR,
        worstR: kpis.worstR,
        longestWinStreak: kpis.longestWinStreak,
        longestLossStreak: kpis.longestLossStreak,
        lastTradeAt: kpis.lastTradeAt
          ? kpis.lastTradeAt.toISOString()
          : null,
      },
      drift: driftState,
    });
  }

  let currentStreak = 0;
  let longestStreak = 0;
  let qualifiedDays = 0;
  if (adherenceRecords.length > 0) {
    const dailyScores = new Map<string, { sum: number; count: number }>();
    for (const r of adherenceRecords) {
      const dateKey = new Date(r.createdAt).toISOString().slice(0, 10);
      const existing = dailyScores.get(dateKey) ?? { sum: 0, count: 0 };
      existing.sum += r.score;
      existing.count += 1;
      dailyScores.set(dateKey, existing);
    }
    const dayMap = new Map<string, number>();
    for (const [date, { sum, count }] of dailyScores.entries()) {
      const avg = count > 0 ? sum / count : 0;
      dayMap.set(date, avg);
    }
    qualifiedDays = Array.from(dayMap.values()).filter((v) => v >= 80).length;

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const cursor = new Date(today);
    while (true) {
      const key = cursor.toISOString().slice(0, 10);
      const score = dayMap.get(key);
      if (score !== undefined && score >= 80) {
        currentStreak += 1;
        cursor.setUTCDate(cursor.getUTCDate() - 1);
      } else {
        break;
      }
    }

    const sortedDays = Array.from(dayMap.entries())
      .filter(([, score]) => score >= 80)
      .map(([d]) => new Date(d))
      .sort((a, b) => a.getTime() - b.getTime());
    let run = 0;
    let bestRun = 0;
    let lastDate: Date | null = null;
    for (const d of sortedDays) {
      if (lastDate === null) {
        run = 1;
      } else {
        const diff = (d.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24);
        run = diff === 1 ? run + 1 : 1;
      }
      if (run > bestRun) bestRun = run;
      lastDate = d;
    }
    longestStreak = bestRun;
  }

  const setupSummaries = setups.map((s) => ({ id: s.id, name: s.name }));

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Playbook
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <BookOpen className="h-5 w-5" /> Your edge, documented.
          </h1>
          <p className="text-sm text-muted-foreground">
            Every setup you trade lives here — with rules, checklist, and
            adherence. Losing while following rules is celebrated more than
            winning while breaking them.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/playbook/adherence">
              <Sparkles className="h-4 w-4" /> Adherence dashboard
            </Link>
          </Button>
          <Button asChild>
            <Link href="/playbook/new">
              <Plus className="h-4 w-4" /> New setup
            </Link>
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          {driftFlags.length > 0 ? (
            <DecayWarning flags={driftFlags} />
          ) : null}
          <SetupLibrary setups={setups} filters={filters} />
        </div>
        <aside className="space-y-3">
          <AdherenceStreak
            currentStreak={currentStreak}
            longestStreak={longestStreak}
            qualifiedDays={qualifiedDays}
          />
          <SetupTemplates />
        </aside>
      </div>
      {/* suppress unused */}
      <span className="hidden">
        {setupSummaries.length} setup{setupSummaries.length === 1 ? "" : "s"} ·{" "}
        {setups.length} total
      </span>
    </div>
  );
}
