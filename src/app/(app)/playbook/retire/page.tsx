import Link from "next/link";
import { ArrowLeft, Archive, Flame } from "lucide-react";

import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { getRetirementCandidates } from "@/lib/queries/playbook";
import { RetirementList } from "@/components/playbook/retirement-list";

export const dynamic = "force-dynamic";

export default async function RetirePage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const candidates = await getRetirementCandidates();

  const retireCount = candidates.filter((c) => c.severity === "retire").length;
  const watchCount = candidates.filter((c) => c.severity === "watch").length;

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/playbook">
          <ArrowLeft className="h-4 w-4" /> Back to Playbook
        </Link>
      </Button>
      <header>
        <p className="text-xs uppercase tracking-wider text-muted-foreground">
          Retirement
        </p>
        <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Archive className="h-5 w-5" /> Clean the dead weight.
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Setups with persistent negative expectancy, sub-40% win rate over 50+
          trades, or 90+ days of inactivity. Retirement is a learning artifact,
          not a failure.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Retire now
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-destructive">
            {retireCount}
          </p>
        </div>
        <div className="rounded-2xl border border-warning/30 bg-warning/5 p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Watch
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-warning">
            {watchCount}
          </p>
        </div>
        <div className="rounded-2xl border border-white/[0.05] bg-zinc-950/40 p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Total flagged
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-2xl font-semibold tracking-tight">
            <Flame className="h-4 w-4 text-warning" /> {candidates.length}
          </p>
        </div>
      </div>

      <RetirementList
        candidates={candidates.map((c) => ({
          ...c,
          stats: c.stats
            ? {
                trades: c.stats.trades,
                wins: c.stats.wins,
                losses: c.stats.losses,
                winRate: c.stats.winRate,
                expectancy: c.stats.expectancy,
                avgR: c.stats.avgR,
                profitFactor: c.stats.profitFactor,
                adherenceAvg: c.stats.adherenceAvg,
              }
            : null,
        }))}
      />
    </div>
  );
}
