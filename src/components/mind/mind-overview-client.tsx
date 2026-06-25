"use client";

import * as React from "react";
import { AlertTriangle, ArrowRight, Brain, Sparkles, TrendingDown } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatCard, StatLabel, StatNumber, StatDelta } from "@/components/ui/stat";
import { MorningRitual } from "@/components/mind/morning-ritual";
import { CompassWidget } from "@/components/mind/compass-widget";
import { MoodTimeline } from "@/components/mind/mood-timeline";
import { CheckInCard } from "@/components/mind/check-in-card";
import { DqsBadge } from "@/components/mind/dqs-badge";
import { QuietModeToggle, useQuietMode } from "@/components/mind/quiet-mode";
import { TiltAlert, type TiltAlertData } from "@/components/mind/tilt-alert";
import { PATTERN_LABELS } from "@/lib/mind/behavioral-patterns";
import { calculateDQSBreakdown } from "@/lib/mind/dqs";
import type { CheckInRecord } from "@/lib/queries/mind";
import type { BehavioralPattern, FutureSelfLetter, MoodEntry } from "@prisma/client";
import type { AsymmetryResult } from "@/lib/mind/asymmetry";
import type { EmotionalBaselineSummary, DriftSignal, MoodTimelinePoint } from "@/lib/mind/mood";
import { formatNumber, formatPercent } from "@/lib/utils";

interface MindOverviewData {
  latestCheckIn: CheckInRecord | null;
  recentMoods: MoodEntry[];
  patterns: BehavioralPattern[];
  baseline: EmotionalBaselineSummary | null;
  drift: DriftSignal | null;
  averageDqs: number | null;
  dqsSampleSize: number;
  asymmetry: AsymmetryResult;
  timeline: MoodTimelinePoint[];
  recentCheckIns: CheckInRecord[];
  letters: FutureSelfLetter[];
}

interface MindOverviewClientProps {
  data: MindOverviewData;
}

export function MindOverviewClient({ data }: MindOverviewClientProps) {
  const quiet = useQuietMode();
  const [tilt, setTilt] = React.useState<TiltAlertData | null>(null);
  const [tiltOpen, setTiltOpen] = React.useState(false);
  const [tiltCheckPending, setTiltCheckPending] = React.useState(false);

  async function runTiltCheck() {
    setTiltCheckPending(true);
    try {
      const res = await fetch("/api/mind/tilt-check", { method: "POST" });
      if (!res.ok) return;
      const payload = (await res.json()) as { intervention: TiltAlertData };
      if (payload.intervention.tier >= 1) {
        setTilt(payload.intervention);
        setTiltOpen(true);
      } else {
        toast("Tilt signals clear. Trade with care.");
      }
    } catch {
      // ignore
    } finally {
      setTiltCheckPending(false);
    }
  }

  const dqsBreakdown = React.useMemo(() => {
    if (!data.latestCheckIn) return null;
    if (data.latestCheckIn.dqs === null || data.latestCheckIn.dqs === undefined) return null;
    return calculateDQSBreakdown({
      hesitationMs: data.latestCheckIn.hesitationMs ?? 0,
      voiceToneScore: data.latestCheckIn.voiceNote?.toneScore ?? 0.5,
      fomo: data.latestCheckIn.fomo,
      regretScore: data.latestCheckIn.regret ?? 0,
      sleepHours: data.latestCheckIn.sleepHours ?? 6,
    });
  }, [data.latestCheckIn]);

  const today = new Date();
  const morningDoneToday = data.recentCheckIns.some(
    (c) =>
      c.type === "MORNING" &&
      sameDay(new Date(c.createdAt), today)
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Mind State
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            The mirror before the chart.
          </h1>
          <p className="text-sm text-muted-foreground">
            Your emotional state predicts your P&amp;L more reliably than your
            strategy. Capture it.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={runTiltCheck}
            disabled={tiltCheckPending}
          >
            <Brain className="h-4 w-4" aria-hidden /> Tilt check
          </Button>
          <Button asChild>
            <Link href="/trades/new">
              <Sparkles className="h-4 w-4" aria-hidden /> Log trade
            </Link>
          </Button>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard>
          <StatLabel>DQS (7d avg)</StatLabel>
          <StatNumber
            value={data.averageDqs ?? 0}
            format="raw"
            precision={0}
            className={cn(
              data.averageDqs !== null && data.averageDqs >= 70 && "text-success",
              data.averageDqs !== null && data.averageDqs < 50 && "text-destructive"
            )}
          />
          <StatDescription data={data} />
        </StatCard>
        <StatCard>
          <StatLabel>Win rate</StatLabel>
          <StatNumber
            value={data.asymmetry.winRate * 100}
            format="percent"
            precision={0}
          />
          <StatDelta
            value={(data.asymmetry.winRate - 0.5) * 100}
            format="percent"
            inverseColors
          />
        </StatCard>
        <StatCard>
          <StatLabel>Expectancy (R)</StatLabel>
          <StatNumber
            value={data.asymmetry.expectancy}
            format="r-multiple"
            precision={2}
          />
          <StatDescription
            data={data}
            label={`${data.asymmetry.totalTrades} trades · PF ${data.asymmetry.profitFactor}`}
          />
        </StatCard>
        <StatCard>
          <StatLabel>Active patterns</StatLabel>
          <StatNumber
            value={data.patterns.filter((p) => !p.acknowledgedAt).length}
            format="raw"
          />
          <StatDescription
            data={data}
            label={`${data.patterns.length} detected in 24h`}
          />
        </StatCard>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {morningDoneToday && data.latestCheckIn?.type === "MORNING" ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Morning ritual · complete</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Mood {data.latestCheckIn.mood ?? "—"}/10 · Energy{" "}
                  {data.latestCheckIn.energy ?? "—"}/10 · Confidence{" "}
                  {data.latestCheckIn.confidence ?? "—"}/10
                </p>
                {data.latestCheckIn.intention ? (
                  <p className="mt-2 italic text-foreground/80">
                    “{data.latestCheckIn.intention}”
                  </p>
                ) : null}
              </CardContent>
            </Card>
          ) : (
            <MorningRitual />
          )}
        </div>
        <div className="space-y-4">
          <CompassWidget
            current={
              data.latestCheckIn
                ? {
                    mood: data.latestCheckIn.mood ?? 5,
                    energy: data.latestCheckIn.energy ?? 5,
                  }
                : null
            }
            baseline={data.baseline}
            drift={data.drift}
          />
          <QuietModeToggle enabled={quiet.enabled} onToggle={quiet.toggle} />
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Mood timeline · last 90 days
            </h2>
            <p className="text-xs text-muted-foreground">
              Dots are trades. Green won, red lost. Hover for details.
            </p>
          </div>
          {dqsBreakdown ? (
            <DqsBadge
              score={data.latestCheckIn?.dqs ?? null}
              size="lg"
              showLabel
            />
          ) : null}
        </div>
        <MoodTimeline data={data.timeline} height={320} />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Active patterns</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.patterns.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No patterns flagged in the last 24h. Stay process-driven.
              </p>
            ) : (
              data.patterns.slice(0, 6).map((pattern) => (
                <div
                  key={pattern.id}
                  className="flex items-start justify-between gap-3 rounded-md border border-white/[0.06] bg-white/[0.02] p-3"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          pattern.severity === 3
                            ? "destructive"
                            : pattern.severity === 2
                              ? "warning"
                              : "info"
                        }
                        size="sm"
                      >
                        {pattern.severity === 3 ? (
                          <AlertTriangle className="h-3 w-3" aria-hidden />
                        ) : null}
                        {PATTERN_LABELS[pattern.type] ?? pattern.type}
                      </Badge>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {new Date(pattern.createdAt).toLocaleTimeString(undefined, {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="mt-1 text-sm">{pattern.message}</p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Future-self letters</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.letters.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Write a letter to your future self to read on hard days.
                (Coming soon in dedicated editor.)
              </p>
            ) : (
              data.letters.map((letter) => (
                <div
                  key={letter.id}
                  className="rounded-md border border-white/[0.06] bg-white/[0.02] p-3"
                >
                  <p className="text-sm font-semibold">{letter.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {letter.content}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
                    <span>
                      {new Date(letter.createdAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                    <span>{Array.isArray(letter.triggers) ? "Triggers set" : ""}</span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </section>

      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <h2 className="text-lg font-semibold tracking-tight">Recent check-ins</h2>
          <Button asChild variant="ghost" size="sm">
            <Link href="/mind/history">
              View history <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </Button>
        </div>
        {data.recentCheckIns.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              <TrendingDown className="mx-auto mb-2 h-6 w-6" aria-hidden />
              No check-ins yet. Start with the morning ritual above.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {data.recentCheckIns.slice(0, 6).map((checkIn) => (
              <CheckInCard key={checkIn.id} checkIn={checkIn} />
            ))}
          </div>
        )}
      </section>

      <TiltAlert
        open={tiltOpen}
        data={tilt}
        onAcknowledge={() => setTiltOpen(false)}
        onResume={() => setTiltOpen(false)}
      />
    </div>
  );
}

function StatDescription({
  data,
  label,
}: {
  data: MindOverviewData;
  label?: string;
}) {
  return (
    <p className="text-xs text-muted-foreground">
      {label ?? `${formatNumber(data.dqsSampleSize)} pre-trade samples`}
    </p>
  );
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function toast(message: string) {
  if (typeof window === "undefined") return;
  import("sonner").then(({ toast: t }) => t(message));
}

function formatNumberLocal(value: number): string {
  return formatNumber(value);
}

void formatPercent;
void formatNumberLocal;
