import { redirect } from "next/navigation";
import { ShieldHalf } from "lucide-react";

import { auth } from "@/lib/auth";
import { getRiskOverview } from "@/lib/queries/risk";
import { RiskWorkbench } from "@/components/risk/risk-workbench";
import { RiskSummaryCard } from "@/components/risk/risk-summary-card";
import { DDTracker } from "@/components/risk/dd-tracker";
import { AccountHealthScore } from "@/components/risk/account-health-score";
import { RiskEventLog } from "@/components/risk/risk-event-log";
import { DayCapitalMeter } from "@/components/risk/day-capital-meter";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function RiskPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  const overview = await getRiskOverview(session.user.id);

  if (!overview.account) {
    return (
      <div className="space-y-6">
        <header className="space-y-1">
          <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <ShieldHalf className="h-3.5 w-3.5" aria-hidden />
            Risk Engine
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">Risk Cockpit</h1>
          <p className="text-sm text-muted-foreground">
            Position size calculator, drawdown tracking, and pre-trade validation.
          </p>
        </header>
        <EmptyState
          icon={<ShieldHalf className="h-6 w-6" aria-hidden />}
          title="Add an account to unlock the Risk Engine"
          description="The calculator, drawdown tracker, and pre-trade validation need at least one trading account."
          action={
            <Button asChild>
              <Link href="/account">Add account</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const healthScore = computeHealthScore(overview);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <ShieldHalf className="h-3.5 w-3.5" aria-hidden />
            Risk Engine · {overview.account.name}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Risk Cockpit</h1>
          <p className="text-sm text-muted-foreground">
            Position size calculator, drawdown tracking, Kelly sizing, and pre-trade validation.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Live</span>
          <span className="inline-flex h-1.5 w-1.5 rounded-full bg-success shadow-glow-emerald" aria-hidden />
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <RiskSummaryCard
          account={{
            name: overview.account.name,
            currency: overview.account.currency,
            startingBalance: overview.account.startingBalance,
            currentEquity: overview.account.currentEquity,
            todayPnl: overview.todayPnl,
          }}
          riskProfile={overview.riskProfile}
          daily={overview.dailyDrawdown}
          openPositionCount={overview.openPositionCount}
          openRiskAmount={overview.openRiskAmount}
        />
        <DDTracker
          daily={overview.dailyDrawdown}
          weekly={overview.weeklyDrawdown}
          max={overview.maxDrawdown}
        />
        <AccountHealthScore
          score={healthScore.total}
          riskDiscipline={healthScore.riskDiscipline}
          ddControl={healthScore.ddControl}
          rrConsistency={healthScore.rrConsistency}
        />
      </div>

      <RiskWorkbench data={overview} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <DayCapitalSection overview={overview} />
        <RiskEventLog
          events={overview.recentEvents.map((event) => ({
            id: event.id,
            type: event.type,
            amount: event.amount,
            pctOfEquity: event.pctOfEquity,
            payload: event.payload,
            occurredAt: event.occurredAt,
          }))}
        />
      </div>
    </div>
  );
}

function DayCapitalSection({ overview }: { overview: Awaited<ReturnType<typeof getRiskOverview>> }) {
  return (
    <div className="rounded-2xl border border-white/[0.06] bg-zinc-950/60 p-6 shadow-2xl shadow-black/20 backdrop-blur-xl">
      <h2 className="text-base font-semibold text-foreground">Day Capital</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Daily loss budget. Depletes as trades close. Locks at 0.
      </p>
      <div className="mt-5">
        <DayCapitalMeter state={overview.dailyDrawdown} />
      </div>
    </div>
  );
}

interface HealthScoreBreakdown {
  total: number;
  riskDiscipline: number;
  ddControl: number;
  rrConsistency: number;
}

function computeHealthScore(overview: Awaited<ReturnType<typeof getRiskOverview>>): HealthScoreBreakdown {
  const riskDiscipline = clampScore(
    100 - Math.min(100, Math.abs(overview.openRiskAmount / Math.max(1, overview.account?.currentBalance ?? 1)) * 100 * 5),
  );
  const ddControl = clampScore(
    100 -
      overview.dailyDrawdown.consumedPct * 0.6 -
      overview.weeklyDrawdown.consumedPct * 0.3 -
      overview.maxDrawdown.consumedPct * 0.2,
  );
  const rrConsistency = clampScore(70);
  const total = Math.round(
    riskDiscipline * 0.4 + ddControl * 0.3 + rrConsistency * 0.3,
  );
  return { total, riskDiscipline, ddControl, rrConsistency };
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(Math.round(value), 0), 100);
}
