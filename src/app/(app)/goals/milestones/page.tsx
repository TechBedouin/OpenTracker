import Link from 'next/link';
import { ArrowLeft, TrendingUp, Trophy } from 'lucide-react';

import { auth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { GlassCard } from '@/components/ui/glass';
import { MilestonePath } from '@/components/goals/milestone-path';
import { MilestoneCard } from '@/components/goals/milestone-card';
import { PersonalRecords } from '@/components/goals/personal-records';
import { getMilestones, getPersonalRecords } from '@/lib/queries/goals';
import { formatCurrency } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function MilestonesPage() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const [milestones, records] = await Promise.all([getMilestones(), getPersonalRecords()]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <TrendingUp className="h-3.5 w-3.5" />
            Milestone path
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            From ${formatCurrency(milestones.currentBalance, 'USD', { maximumFractionDigits: 0 })}{' '}
            to inevitable.
          </h1>
          <p className="text-sm text-muted-foreground">
            Balance growth is downstream of behavior. Each gate is real — you cannot buy your way
            past it.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/goals">
            <ArrowLeft className="h-4 w-4" /> Back to goals
          </Link>
        </Button>
      </header>

      <MilestonePath
        rows={milestones.rows}
        currentBalance={milestones.currentBalance}
        next={milestones.next}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Every checkpoint
          </h2>
          <div className="space-y-3">
            {milestones.rows.map((row) => (
              <GlassCard
                key={row.id ?? row.balanceTarget}
                className="flex items-center gap-4 p-4"
                glow={row.isNext ? 'emerald' : 'none'}
              >
                <MilestoneCard row={row} currentBalance={milestones.currentBalance} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">{row.label}</p>
                    {row.isUnlocked ? (
                      <Badge variant="grade-a" size="sm">
                        <Trophy className="h-3 w-3" />
                        Unlocked
                      </Badge>
                    ) : row.isNext ? (
                      <Badge variant="success" size="sm">
                        Next · {row.progress}%
                      </Badge>
                    ) : (
                      <Badge variant="outline" size="sm">
                        Locked
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {row.subtitle} · est. {row.estimatedWeeks} weeks
                  </p>
                  <p className="mt-1 text-xs text-foreground/80">
                    {row.processGate.description ?? 'Balance growth is downstream of behavior.'}
                  </p>
                  {row.gateResult && row.gateResult.remaining.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {row.gateResult.remaining.map((r) => (
                        <span
                          key={r}
                          className="rounded-md border border-warning/20 bg-warning/10 px-1.5 py-0.5 text-[10px] text-warning"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </GlassCard>
            ))}
          </div>
        </section>

        <aside className="space-y-3">
          <PersonalRecords
            longestStreak={records.longestStreak}
            bestWeekScore={records.bestWeekScore}
            bestWeekStart={records.bestWeekStart}
            fastestMilestoneDays={records.fastestMilestoneDays}
            fastestMilestoneLabel={records.fastestMilestoneLabel}
            milestonesUnlocked={records.milestonesUnlocked}
          />
          <GlassCard className="p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              The rule
            </p>
            <p className="mt-2 text-sm text-foreground">
              You cannot unlock a milestone by depositing. You unlock it by demonstrating the
              process the next tier requires.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              A $5K bankroll with a 41 Process Score is a future blow-up. A $500 account with a 92
              Process Score is a future career.
            </p>
          </GlassCard>
        </aside>
      </div>
    </div>
  );
}
