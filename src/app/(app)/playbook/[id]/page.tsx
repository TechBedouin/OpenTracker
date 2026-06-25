import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { SetupDetail } from "@/components/playbook/setup-detail";
import { getSetup, getSetupPerformance } from "@/lib/queries/playbook";
import {
  calculateSetupPerformance,
  normalizeTrades,
  type SetupPerformanceKpis,
} from "@/lib/playbook/performance";
import { detectDrift } from "@/lib/playbook/drift";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

interface PageProps {
  params: { id: string };
}

export default async function SetupDetailPage({ params }: PageProps) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const setup = await getSetup(params.id);
  if (!setup) notFound();

  const perf = await getSetupPerformance(params.id);

  const trades = await prisma.trade.findMany({
    where: { userId, setupId: setup.id, status: "CLOSED" },
    select: { pnl: true, pnlR: true, entryTime: true, exitTime: true },
    orderBy: { entryTime: "asc" },
  });

  const baselineN = Math.min(50, Math.floor(trades.length / 2));
  const baselineSlice = trades.slice(0, baselineN);
  const baselineWins = baselineSlice.filter((t) =>
    t.pnlR ? Number(t.pnlR) > 0 : t.pnl ? Number(t.pnl) > 0 : false
  ).length;
  const baselineWR = baselineSlice.length > 0 ? baselineWins / baselineSlice.length : 0;
  const baselineAvgR =
    baselineSlice.length > 0
      ? baselineSlice.reduce(
          (s, t) => s + (t.pnlR ? Number(t.pnlR) : 0),
          0
        ) / baselineSlice.length
      : 0;
  const recentN = Math.min(30, Math.max(0, trades.length - baselineN));
  const recentSlice = trades.slice(Math.max(0, trades.length - recentN));
  const recentWins = recentSlice.filter((t) =>
    t.pnlR ? Number(t.pnlR) > 0 : t.pnl ? Number(t.pnl) > 0 : false
  ).length;
  const recentWR = recentSlice.length > 0 ? recentWins / recentSlice.length : 0;
  const drift = detectDrift({
    baselineWR,
    baselineN: baselineSlice.length,
    recentWR,
    recentN: recentSlice.length,
  });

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
  const adherenceScores = setup.adherence.map((a) => a.score);
  const kpis: SetupPerformanceKpis = calculateSetupPerformance({
    trades: normalized,
    adherenceScores,
    adherenceThreshold: 80,
  });

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/playbook">
          <ArrowLeft className="h-4 w-4" /> Back to Playbook
        </Link>
      </Button>
      <SetupDetail
        setup={{
          id: setup.id,
          name: setup.name,
          description: setup.description,
          market: setup.market,
          session: setup.session,
          htfTimeframe: setup.htfTimeframe,
          ltfTimeframe: setup.ltfTimeframe,
          rrTarget: setup.rrTarget,
          status: setup.status,
          currentVersion: setup.currentVersion,
          retiredReason: setup.retiredReason,
          retiredAt: setup.retiredAt ? setup.retiredAt.toISOString() : null,
          createdAt: setup.createdAt.toISOString(),
          updatedAt: setup.updatedAt.toISOString(),
          tags: setup.tags,
          rules: setup.rules.map((r) => ({
            id: r.id,
            category: r.category,
            order: r.order,
            field: r.field,
            operator: r.operator,
            value: r.value,
            humanText: r.humanText,
            required: r.required,
            weight: r.weight,
          })),
          checklist: setup.checklist.map((c) => ({
            id: c.id,
            order: c.order,
            text: c.text,
            type: c.type,
            weight: c.weight,
            required: c.required,
            groupLabel: c.groupLabel,
          })),
          examples: setup.examples.map((e) => ({
            id: e.id,
            chartId: e.chartId,
            outcome: e.outcome,
            grade: e.grade,
            notes: e.notes,
            takenAt: e.takenAt.toISOString(),
          })),
          notes: setup.notes.map((n) => ({
            id: n.id,
            body: n.body,
            createdAt: n.createdAt.toISOString(),
          })),
          versions: setup.versions.map((v) => ({
            id: v.id,
            version: v.version,
            changeNote: v.changeNote,
            createdAt: v.createdAt.toISOString(),
            snapshot: v.snapshot as never,
          })),
        }}
        performance={{
          kpis,
          drift,
          baseline: { n: baselineSlice.length, winRate: baselineWR, avgR: baselineAvgR },
          recent: { n: recentN, winRate: recentWR, trades: adherenceScores.length },
        }}
      />
      {/* suppress */}
      <span className="hidden">{perf ? "" : ""}</span>
    </div>
  );
}
