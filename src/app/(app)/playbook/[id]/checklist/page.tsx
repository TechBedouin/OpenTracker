import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { getSetup } from "@/lib/queries/playbook";
import { detectDrift } from "@/lib/playbook/drift";
import { PreTradeChecklistClient } from "@/components/playbook/pre-trade-checklist";

export const dynamic = "force-dynamic";

interface PageProps {
  params: { id: string };
  searchParams: { tradeId?: string };
}

export default async function ChecklistPage({ params, searchParams }: PageProps) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const setup = await getSetup(params.id);
  if (!setup) notFound();

  const trades = await prisma.trade.findMany({
    where: { userId, setupId: setup.id, status: "CLOSED" },
    select: { pnl: true, pnlR: true },
    orderBy: { entryTime: "desc" },
    take: 30,
  });
  const baselineN = Math.min(50, Math.floor(trades.length / 2));
  const baseline = trades.slice(baselineN);
  const recentN = Math.min(30, trades.length - baseline.length);
  const recent = trades.slice(0, recentN);
  const baselineWins = baseline.filter((t) =>
    t.pnlR ? Number(t.pnlR) > 0 : t.pnl ? Number(t.pnl) > 0 : false
  ).length;
  const recentWins = recent.filter((t) =>
    t.pnlR ? Number(t.pnlR) > 0 : t.pnl ? Number(t.pnl) > 0 : false
  ).length;
  const drift = detectDrift({
    baselineWR: baseline.length > 0 ? baselineWins / baseline.length : 0,
    baselineN: baseline.length,
    recentWR: recent.length > 0 ? recentWins / recent.length : 0,
    recentN: recent.length,
  });

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href={`/playbook/${setup.id}`}>
          <ArrowLeft className="h-4 w-4" /> Back to setup
        </Link>
      </Button>
      <PreTradeChecklistClient
        setupId={setup.id}
        setup={{
          id: setup.id,
          name: setup.name,
          market: setup.market,
          session: setup.session,
          htfTimeframe: setup.htfTimeframe,
          ltfTimeframe: setup.ltfTimeframe,
          rrTarget: setup.rrTarget,
          currentVersion: setup.currentVersion,
          drift: { driftState: drift.driftState, message: drift.message },
          recentTrades: recentN,
        }}
        items={setup.checklist.map((c) => ({
          id: c.id,
          setupId: c.setupId,
          order: c.order,
          text: c.text,
          type: c.type,
          weight: c.weight,
          required: c.required,
          groupLabel: c.groupLabel,
        }))}
        tradeId={searchParams.tradeId ?? null}
      />
    </div>
  );
}
