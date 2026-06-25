import Link from "next/link";
import { CalendarDays, Sparkles, TrendingUp } from "lucide-react";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { VerifyEmailBanner } from "@/components/auth/verify-email-banner";

export const dynamic = "force-dynamic";

function formatGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatDate(now: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(now);
}

async function getDbUser(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      emailVerified: true,
      twoFactorEnabled: true,
      accounts: { select: { type: true } },
    },
  });
}

export default async function DashboardPage() {
  const session = await auth();
  const user = session?.user;
  const firstName = user?.name?.split(" ")[0] ?? "Trader";
  const now = new Date();

  const dbUser = user?.id ? await getDbUser(user.id).catch(() => null) : null;
  const needsVerification = !!user?.email && !dbUser?.emailVerified;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden />
            {formatDate(now)}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            {formatGreeting()}, {firstName}
          </h1>
          <p className="text-sm text-muted-foreground">
            Here&apos;s your trading cockpit. OpenTracker will be in shape by Week 2.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/risk">Risk engine</Link>
          </Button>
          <Button asChild>
            <Link href="/trades/new">
              <Sparkles className="mr-2 h-4 w-4" aria-hidden />
              Log a trade
            </Link>
          </Button>
        </div>
      </header>

      {needsVerification && user?.email ? (
        <VerifyEmailBanner email={user.email} />
      ) : null}

      <Card className="border-dashed">
        <CardHeader>
          <CardTitle>Add your first trade</CardTitle>
          <CardDescription>
            OpenTracker learns from your data. The more honest you are with the
            &quot;why&quot; field, the sharper the AI Coach becomes.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button asChild>
            <Link href="/trades/new">
              <TrendingUp className="mr-2 h-4 w-4" aria-hidden />
              Log your first trade
            </Link>
          </Button>
          <Button variant="ghost" asChild>
            <Link href="/playbook">Browse playbook templates</Link>
          </Button>
        </CardContent>
      </Card>

      <section
        aria-label="Decision card placeholder"
        className="grid grid-cols-1 gap-4 lg:grid-cols-2"
      >
        <Card className="border-border/60 bg-card/60 backdrop-blur">
          <CardHeader>
            <CardTitle className="text-base">Command Center</CardTitle>
            <CardDescription>
              The 4-quadrant decision card (ENGAGE / WAIT / PROTECT / STAND
              DOWN) lands in Week 2.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              {["Engage", "Wait", "Protect", "Stand down"].map((label) => (
                <div
                  key={label}
                  className="flex h-24 flex-col items-center justify-center rounded-lg border border-dashed border-border/60 bg-muted/20 text-sm text-muted-foreground"
                >
                  {label}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/60 bg-card/60 backdrop-blur">
          <CardHeader>
            <CardTitle className="text-base">Today&apos;s focus</CardTitle>
            <CardDescription>
              A daily ritual card, set up in Week 2 alongside Goals &amp; Habits.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>Pre-market routine, process score, and one priority setup.</p>
            <p>OpenTracker will preload these once the data agents ship.</p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
