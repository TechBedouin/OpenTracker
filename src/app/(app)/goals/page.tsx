import Link from 'next/link';
import { CalendarDays, Plus, Target, TrendingUp } from 'lucide-react';

import { auth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { getGoalsOverview } from '@/lib/queries/goals';
import { ProcessScoreCard } from '@/components/goals/process-score-card';
import { StreakCounter } from '@/components/goals/streak-counter';
import { HabitTracker, type HabitGoal } from '@/components/goals/habit-tracker';
import { GoalCard } from '@/components/goals/goal-card';
import { GoalFormDialog } from '@/components/goals/goal-form';
import { GoalsEmpty } from '@/components/goals/goals-empty';
import { SmallAccountLibrary } from '@/components/goals/small-account-library';
import { MilestonePath } from '@/components/goals/milestone-path';
import { CalendarHeatmap } from '@/components/goals/calendar-heatmap';
import { HabitCorrelationSection } from '@/components/goals/habit-correlation';
import { PersonalRecords } from '@/components/goals/personal-records';
import { AntiGoalBanner } from '@/components/goals/anti-goal-banner';

export const dynamic = 'force-dynamic';

export default async function GoalsPage() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const overview = await getGoalsOverview();
  const { goals, score, streaks, milestones, violations, heatmap, records, correlations } =
    overview;

  const accountBalance = milestones.currentBalance;
  const hasGoals = goals.length > 0;
  const habitGoals = goals as HabitGoal[];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <Target className="h-3.5 w-3.5" />
            Goals &amp; Habits
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Process over P&amp;L.</h1>
          <p className="text-sm text-muted-foreground">
            The leading indicator lives here. Score it, repeat it, become inevitable.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/goals/ritual">
              <CalendarDays className="h-4 w-4" /> Daily ritual
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/goals/milestones">
              <TrendingUp className="h-4 w-4" /> Milestones
            </Link>
          </Button>
          <GoalFormDialog
            trigger={
              <Button size="sm">
                <Plus className="h-4 w-4" /> New goal
              </Button>
            }
          />
        </div>
      </header>

      {violations.count >= violations.threshold ? (
        <AntiGoalBanner count={violations.count} threshold={violations.threshold} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
        <ProcessScoreCard data={score} />
        <div className="space-y-4">
          <StreakCounter streak={streaks.universal} />
          <PersonalRecords
            longestStreak={records.longestStreak}
            bestWeekScore={records.bestWeekScore}
            bestWeekStart={records.bestWeekStart}
            fastestMilestoneDays={records.fastestMilestoneDays}
            fastestMilestoneLabel={records.fastestMilestoneLabel}
            milestonesUnlocked={records.milestonesUnlocked}
          />
        </div>
      </div>

      <MilestonePath
        rows={milestones.rows}
        currentBalance={milestones.currentBalance}
        next={milestones.next}
      />

      <HabitTracker goals={habitGoals} />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            All goals
          </h2>
          <span className="text-xs text-muted-foreground">{goals.length} active</span>
        </div>
        {hasGoals ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {goals.map((goal) => (
              <GoalCard key={goal.id} goal={goal as HabitGoal} />
            ))}
          </div>
        ) : (
          <GoalsEmpty accountBalance={accountBalance} />
        )}
      </section>

      {accountBalance < 2500 ? (
        <SmallAccountLibrary
          accountBalance={accountBalance}
          existingGoalTitles={goals.map((g) => g.title)}
        />
      ) : null}

      <CalendarHeatmap days={heatmap} />

      <HabitCorrelationSection correlations={correlations} />
    </div>
  );
}
