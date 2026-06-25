import { CalendarDays, Moon, Sunrise } from 'lucide-react';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GlassCard } from '@/components/ui/glass';
import { Badge } from '@/components/ui/badge';
import { DailyRitualForm } from '@/components/goals/daily-ritual-form';
import { EveningRitualForm } from '@/components/goals/evening-ritual-form';
import { StreakCounter } from '@/components/goals/streak-counter';
import { getTodayRitual, getStreaks } from '@/lib/queries/goals';

export const dynamic = 'force-dynamic';

function sessionGreeting(): string {
  const hour = new Date().getUTCHours();
  if (hour < 5) return 'Pre-market stillness';
  if (hour < 12) return 'Morning prep';
  if (hour < 17) return 'Mid-session';
  return 'Evening reflection';
}

function formatDate(): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date());
}

export default async function RitualPage() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const [ritual, streaks, account] = await Promise.all([
    getTodayRitual(),
    getStreaks(),
    prisma.account.findFirst({
      where: { userId: session.user.id, archivedAt: null },
      orderBy: { updatedAt: 'desc' },
      select: { currentBalance: true, startingBalance: true },
    }),
  ]);

  const balance =
    account?.currentBalance !== null && account?.currentBalance !== undefined
      ? Number(account.currentBalance)
      : account
        ? Number(account.startingBalance)
        : 0;
  const smallAccount = balance < 1000;

  const morningDone = Boolean(ritual.morning?.completedAt);
  const eveningDone = Boolean(ritual.evening?.completedAt);
  const defaultTab = morningDone && !eveningDone ? 'evening' : 'morning';

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5" />
            {formatDate()}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{sessionGreeting()}</h1>
          <p className="text-sm text-muted-foreground">
            Five minutes before the open. Lock the plan, then trade the process.
          </p>
        </div>
        <StreakCounter streak={streaks.universal} variant="compact" />
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
        <Tabs defaultValue={defaultTab} className="w-full">
          <TabsList variant="glass" className="w-full">
            <TabsTrigger variant="glass" value="morning" className="flex-1">
              <Sunrise className="h-3.5 w-3.5" />
              Morning
              {morningDone ? (
                <Badge variant="success" size="sm" className="ml-1">
                  Locked
                </Badge>
              ) : null}
            </TabsTrigger>
            <TabsTrigger variant="glass" value="evening" className="flex-1">
              <Moon className="h-3.5 w-3.5" />
              Evening
              {eveningDone ? (
                <Badge variant="success" size="sm" className="ml-1">
                  Done
                </Badge>
              ) : null}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="morning">
            <DailyRitualForm initial={ritual.morning} smallAccount={smallAccount} />
          </TabsContent>
          <TabsContent value="evening">
            <EveningRitualForm initial={ritual.evening} />
          </TabsContent>
        </Tabs>

        <aside className="space-y-3">
          <GlassCard className="p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Why the ritual
            </p>
            <p className="mt-2 text-sm text-foreground">
              The ritual is the only thing standing between you and impulse. Traders who lock a plan
              before the open break fewer rules and hold longer winners.
            </p>
            <div className="mt-3 space-y-2 text-xs text-muted-foreground">
              <p>
                <span className="text-foreground">Sleep</span> — tired traders lose more. Log it
                honestly.
              </p>
              <p>
                <span className="text-foreground">Bias</span> — commit before the chart talks you
                out of it.
              </p>
              <p>
                <span className="text-foreground">Max trades</span> — cap activity before the open,
                not after a loss.
              </p>
              <p>
                <span className="text-foreground">No-trade day</span> — celebrated the same as a
                winning day.
              </p>
            </div>
          </GlassCard>
        </aside>
      </div>
    </div>
  );
}
