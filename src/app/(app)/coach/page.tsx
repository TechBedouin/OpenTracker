import Link from "next/link";
import { redirect } from "next/navigation";
import { Activity, BarChart3, Brain, Flame, MessageCircle, Plus, Sparkles, Target, TrendingUp } from "lucide-react";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard, StatLabel, StatNumber, StatDelta } from "@/components/ui/stat";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { listConversations } from "@/lib/queries/coach";
import { buildCoachContext } from "@/lib/coach/context-builder";
import { detectPatterns } from "@/lib/coach/pattern-detector";
import { generateWeeklyReview, getCurrentWeekPeriod } from "@/lib/coach/weekly-review";
import { ConversationList } from "@/components/coach/conversation-list";
import { CoachEmpty } from "@/components/coach/coach-empty";
import { WeeklyReviewReader } from "@/components/coach/weekly-review-reader";
import { CoachingPlanCard } from "@/components/coach/coaching-plan-card";
import { CitationChip } from "@/components/coach/citation-chip";
import { QuickPromptRedirectBar } from "@/components/coach/quick-prompt-redirect-bar";
import { COACH_TONE_LABELS } from "@/lib/coach/system-prompts";
import type { Citation } from "@/lib/validators/coach";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface CoachingPlanRecord {
  id: string;
  weekOf: string;
  focusArea: string;
  actions: {
    days: Array<{ day: string; actions: Array<{ title: string; detail: string; measure: string }> }>;
    rationale: string;
    fridayReview: string;
  };
  review: string | null;
  createdAt: string;
}

export default async function CoachLandingPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    redirect("/sign-in");
  }

  const [conversations, ctx, patternsResult, latestReview, latestPlan, tradeCount, recentGrades] =
    await Promise.all([
      listConversations(),
      buildCoachContext(userId),
      detectPatterns(userId, { persist: false, minConfidence: 0.45 }),
      prisma.aIReview.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.coachingPlan.findFirst({
        where: { userId },
        orderBy: { weekOf: "desc" },
      }),
      prisma.trade.count({ where: { userId, status: "CLOSED" } }),
      prisma.tradeGrade.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 3,
        include: { trade: { select: { id: true, pair: true, direction: true } } },
      }),
    ]);

  let reviewData: Awaited<ReturnType<typeof generateWeeklyReview>> | null = null;
  if (!latestReview) {
    try {
      reviewData = await generateWeeklyReview(userId, { persist: true });
    } catch {
      reviewData = null;
    }
  }
  type StoredReview = {
    id: string;
    period: string;
    type: string;
    content: string;
    createdAt: Date;
    metrics: unknown;
    focusAreas: unknown;
  };
  const reviewForReader = (() => {
    if (latestReview) {
      const r = latestReview as StoredReview;
      return {
        id: r.id,
        period: r.period,
        type: r.type,
        content: r.content,
        createdAt: r.createdAt.toISOString(),
        metrics: (r.metrics as Record<string, unknown> | null) ?? null,
        focusAreas: Array.isArray(r.focusAreas) ? (r.focusAreas as string[]) : null,
      };
    }
    if (reviewData) {
      return {
        id: "draft",
        period: reviewData.period,
        type: "WEEKLY",
        content: reviewData.content,
        createdAt: new Date().toISOString(),
        metrics: (reviewData.metrics as Record<string, unknown>) ?? {},
        focusAreas: reviewData.focusAreas,
      };
    }
    return null;
  })();

  const patterns = patternsResult.patterns;
  const sampleSize = patternsResult.sampleSize;
  const hasConversations = conversations.length > 0;
  const plan: CoachingPlanRecord | null = latestPlan
    ? {
        id: latestPlan.id,
        weekOf: latestPlan.weekOf.toISOString(),
        focusArea: latestPlan.focusArea,
        actions: latestPlan.actions as CoachingPlanRecord["actions"],
        review: latestPlan.review,
        createdAt: latestPlan.createdAt.toISOString(),
      }
    : null;

  return (
    <div className="grid min-h-[calc(100vh-7rem)] grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
      <aside className="hidden min-h-0 overflow-hidden rounded-2xl border border-white/[0.06] bg-card/30 backdrop-blur-xl lg:flex lg:flex-col">
        <ConversationList initialConversations={conversations} />
      </aside>

      <main className="flex min-h-0 flex-col gap-4">
        <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
              <Brain className="h-3.5 w-3.5" aria-hidden /> AI Coach
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              Your trading co-founder
            </h1>
            <p className="text-sm text-muted-foreground">
              {hasConversations
                ? `${conversations.length} conversation${conversations.length === 1 ? "" : "s"} on record.`
                : "Start your first conversation to see it here."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline">
              <Link href="/coach/new?mode=REVIEW">Generate review</Link>
            </Button>
            <Button asChild>
              <Link href="/coach/new">
                <Plus className="h-4 w-4" aria-hidden /> New conversation
              </Link>
            </Button>
          </div>
        </header>

        {hasConversations ? (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard size="sm">
              <StatLabel icon={<TrendingUp className="h-3 w-3" />}>Win rate (30d)</StatLabel>
              <StatNumber value={parseWinRate(ctx.winRate)} format="percent" size="lg" />
              <StatDelta
                value={parseFloat(ctx.avgR.replace("R", "").trim())}
                format="raw"
                showIcon={false}
                size="sm"
              />
            </StatCard>
            <StatCard size="sm">
              <StatLabel icon={<Activity className="h-3 w-3" />}>Avg R</StatLabel>
              <StatNumber
                value={parseFloat(ctx.avgR.replace("R", "").trim())}
                format="r-multiple"
                size="lg"
              />
              <p className="text-[10px] text-muted-foreground">per trade</p>
            </StatCard>
            <StatCard size="sm">
              <StatLabel icon={<Flame className="h-3 w-3" />}>Streak</StatLabel>
              <StatNumber
                value={parseInt(ctx.streak.replace(/\D/g, ""), 10) || 0}
                format="raw"
                size="lg"
              />
              <p className="text-[10px] text-muted-foreground">
                {ctx.streak.includes("W") ? "consecutive wins" : "consecutive losses"}
              </p>
            </StatCard>
            <StatCard size="sm">
              <StatLabel icon={<Target className="h-3 w-3" />}>Today&apos;s P&amp;L</StatLabel>
              <StatNumber
                value={ctx.todayPnl}
                format="currency"
                currency={ctx.accountSummary?.currency ?? "USD"}
                size="lg"
                showSign
              />
              <p className="text-[10px] text-muted-foreground">
                {ctx.openPositionCount} open position{ctx.openPositionCount === 1 ? "" : "s"}
              </p>
            </StatCard>
          </section>
        ) : null}

        {hasConversations ? (
          <section className="rounded-2xl border border-white/[0.06] bg-zinc-950/30 p-3">
            <QuickPromptRedirectBar />
          </section>
        ) : null}

        {!hasConversations ? (
          <CoachEmpty hasConversations={false} />
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_360px]">
            <div className="flex flex-col gap-4">
              {reviewForReader ? (
                <section>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Latest weekly review
                    </p>
                    <span className="font-numeric text-[10px] text-muted-foreground">
                      {reviewForReader.period ?? getCurrentWeekPeriod()}
                    </span>
                  </div>
                  <WeeklyReviewReader review={reviewForReader} />
                </section>
              ) : null}

              {plan ? (
                <section>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Coaching plan
                  </p>
                  <CoachingPlanCard plan={plan} />
                </section>
              ) : null}

              {recentGrades.length > 0 ? (
                <section>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Recent trade grades
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {recentGrades.map((g) => (
                      <Link
                        key={g.id}
                        href={`/trades/${g.tradeId}`}
                        className="rounded-xl border border-white/[0.06] bg-zinc-950/40 p-3 transition-colors hover:border-primary/30"
                      >
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          {g.trade.pair} {g.trade.direction}
                        </p>
                        <p className="mt-1 font-numeric text-2xl font-semibold tabular-nums text-foreground">
                          {g.overallScore}
                        </p>
                        <Progress
                          value={g.overallScore}
                          variant={
                            g.overallScore >= 70
                              ? "success"
                              : g.overallScore >= 50
                                ? "warning"
                                : "destructive"
                          }
                          className="mt-2"
                        />
                        <p className="mt-2 line-clamp-2 text-[10px] text-muted-foreground">
                          {g.rationale}
                        </p>
                      </Link>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>

            <aside className="flex flex-col gap-4">
              <Card variant="outline" className="bg-zinc-950/40">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary" aria-hidden />
                    <CardTitle className="text-sm">Detected patterns</CardTitle>
                  </div>
                  <CardDescription>
                    {patterns.length} active on {sampleSize} trades
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {patterns.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Need 20+ closed trades to surface patterns. You have {tradeCount}.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {patterns.slice(0, 6).map((p) => {
                        const citations: Citation[] = [];
                        const ev = p.evidence;
                        if (ev && typeof ev === "object") {
                          const e = ev as Record<string, unknown>;
                          for (const [k, v] of Object.entries(e)) {
                            citations.push({
                              type: "stat",
                              id: `${p.id}-${k}`,
                              label: k,
                              detail: typeof v === "number" || typeof v === "string" ? String(v) : undefined,
                            });
                          }
                        }
                        return (
                          <li
                            key={p.id}
                            className="rounded-lg border border-white/[0.06] bg-zinc-950/40 p-2"
                          >
                            <div className="flex items-center justify-between">
                              <p className="text-sm font-semibold">{p.title}</p>
                              <Badge
                                variant={p.confidence > 0.7 ? "warning" : "outline"}
                                size="sm"
                              >
                                {Math.round(p.confidence * 100)}%
                              </Badge>
                            </div>
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              {p.description}
                            </p>
                            {citations.length > 0 ? (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {citations.slice(0, 3).map((c) => (
                                  <CitationChip key={c.id} citation={c} />
                                ))}
                              </div>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card variant="outline" className="bg-zinc-950/40">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-primary" aria-hidden />
                    <CardTitle className="text-sm">Active rules</CardTitle>
                  </div>
                  <CardDescription>From your Playbook</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-foreground/90">{ctx.rules}</p>
                </CardContent>
              </Card>

              <Card variant="outline" className="bg-zinc-950/40">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-primary" aria-hidden />
                    <CardTitle className="text-sm">Open goals</CardTitle>
                  </div>
                  <CardDescription>{COACH_TONE_LABELS.MENTOR} mode default</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-foreground/90">{ctx.goals}</p>
                </CardContent>
              </Card>
            </aside>
          </div>
        )}

        {hasConversations && conversations.length > 0 ? (
          <section className="lg:hidden">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Recent conversations
            </p>
            <div className="space-y-1 rounded-2xl border border-white/[0.06] bg-zinc-950/30 p-2">
              {conversations.slice(0, 6).map((c) => (
                <Link
                  key={c.id}
                  href={`/coach/${c.id}`}
                  className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm hover:bg-white/[0.04]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <MessageCircle className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                    <span className="truncate">{c.title}</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground">{c.messageCount} msg</span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}

function parseWinRate(text: string): number {
  const match = text.match(/([\d.]+)/);
  return match ? parseFloat(match[1] ?? "0") : 0;
}
