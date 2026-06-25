import Link from "next/link";
import { ArrowLeft, Calendar, Sparkles } from "lucide-react";

import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  AdherenceHeatmap,
  type AdherenceHeatmapCell,
} from "@/components/playbook/adherence-heatmap";
import { AdherenceStreak } from "@/components/playbook/adherence-streak";
import { getAdherenceDashboard, listActiveSetups } from "@/lib/queries/playbook";

export const dynamic = "force-dynamic";

function startOfIsoWeek(date: Date): string {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  const day = d.getUTCDay();
  const diff = (day + 6) % 7;
  d.setUTCDate(d.getUTCDate() - diff);
  return d.toISOString().slice(0, 10);
}

function buildWeekStarts(months: number): string[] {
  const weeks: string[] = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setUTCMonth(today.getUTCMonth() - months);
  const day = start.getUTCDay();
  const offset = (day + 6) % 7;
  start.setUTCDate(start.getUTCDate() - offset);
  const cursor = new Date(start);
  while (cursor <= today) {
    weeks.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }
  return weeks;
}

export default async function AdherenceDashboardPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const [records, setups] = await Promise.all([
    getAdherenceDashboard(),
    listActiveSetups(),
  ]);

  const setupList = setups.map((s) => ({ id: s.id, name: s.name }));
  const weeks = buildWeekStarts(12);
  const cells: AdherenceHeatmapCell[] = [];
  const dailyScores = new Map<string, { sum: number; count: number }>();
  const perSetupDaily = new Map<string, Map<string, { sum: number; count: number }>>();

  for (const record of records) {
    const dayKey = new Date(record.createdAt).toISOString().slice(0, 10);
    const dayBucket = dailyScores.get(dayKey) ?? { sum: 0, count: 0 };
    dayBucket.sum += record.score;
    dayBucket.count += 1;
    dailyScores.set(dayKey, dayBucket);

    const setupId = record.setup?.id;
    const setupName = record.setup?.name ?? "Unknown";
    if (!setupId) continue;
    let setupMap = perSetupDaily.get(setupId);
    if (!setupMap) {
      setupMap = new Map();
      perSetupDaily.set(setupId, setupMap);
    }
    const dayEntry = setupMap.get(dayKey) ?? { sum: 0, count: 0 };
    dayEntry.sum += record.score;
    dayEntry.count += 1;
    setupMap.set(dayKey, dayEntry);

    const weekStart = startOfIsoWeek(new Date(record.createdAt));
    if (!weeks.includes(weekStart)) continue;
    const cellKey = `${setupId}:${weekStart}`;
    const existing = cells.find((c) => `${c.setupId}:${c.weekStart}` === cellKey);
    if (existing) {
      existing.score = (existing.score ?? 0) + record.score;
      existing.count += 1;
    } else {
      cells.push({
        setupId,
        setupName,
        weekStart,
        score: record.score,
        count: 1,
      });
    }
  }

  for (const cell of cells) {
    if (cell.count > 1 && cell.score !== null) {
      cell.score = cell.score / cell.count;
    }
  }

  let currentStreak = 0;
  let longestStreak = 0;
  let qualifiedDays = 0;
  if (dailyScores.size > 0) {
    qualifiedDays = Array.from(dailyScores.values()).filter(
      (v) => v.count > 0 && v.sum / v.count >= 80
    ).length;

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const cursor = new Date(today);
    while (true) {
      const key = cursor.toISOString().slice(0, 10);
      const bucket = dailyScores.get(key);
      const avg = bucket && bucket.count > 0 ? bucket.sum / bucket.count : 0;
      if (bucket && avg >= 80) {
        currentStreak += 1;
        cursor.setUTCDate(cursor.getUTCDate() - 1);
      } else {
        break;
      }
    }

    const sortedDays = Array.from(dailyScores.entries())
      .filter(([, v]) => v.count > 0 && v.sum / v.count >= 80)
      .map(([d]) => new Date(d))
      .sort((a, b) => a.getTime() - b.getTime());
    let run = 0;
    let bestRun = 0;
    let lastDate: Date | null = null;
    for (const d of sortedDays) {
      if (lastDate === null) {
        run = 1;
      } else {
        const diff = (d.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24);
        run = diff === 1 ? run + 1 : 1;
      }
      if (run > bestRun) bestRun = run;
      lastDate = d;
    }
    longestStreak = bestRun;
  }

  const topViolations: Array<{ text: string; count: number }> = [];
  for (const r of records.slice(0, 200)) {
    const violations = (r as unknown as { violations?: unknown }).violations;
    if (Array.isArray(violations)) {
      for (const v of violations) {
        if (v && typeof v === "object" && "text" in v && typeof (v as { text: unknown }).text === "string") {
          const text = (v as { text: string }).text;
          const found = topViolations.find((x) => x.text === text);
          if (found) found.count += 1;
          else topViolations.push({ text, count: 1 });
        }
      }
    }
  }
  topViolations.sort((a, b) => b.count - a.count);

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/playbook">
          <ArrowLeft className="h-4 w-4" /> Back to Playbook
        </Link>
      </Button>
      <header>
        <p className="text-xs uppercase tracking-wider text-muted-foreground">
          Adherence dashboard
        </p>
        <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Sparkles className="h-5 w-5" /> Process quality over P&amp;L
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Every row is a setup, every column is a week. Green = ≥80% adherence.
          This is the most honest number in your trading.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <AdherenceStreak
          currentStreak={currentStreak}
          longestStreak={longestStreak}
          qualifiedDays={qualifiedDays}
        />
        <Card variant="glass" className="p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Records captured
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">
            {records.length}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Last 1500 most recent adherence records
          </p>
        </Card>
        <Card variant="glass" className="p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Active setups
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">
            {setups.filter((s) => s.id).length}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Tracked for adherence
          </p>
        </Card>
      </div>

      <AdherenceHeatmap cells={cells} setups={setupList} />

      {topViolations.length > 0 ? (
        <Card variant="glass">
          <CardContent className="p-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Most-skipped checklist items
            </h3>
            <ul className="mt-3 space-y-2">
              {topViolations.slice(0, 5).map((v) => (
                <li
                  key={v.text}
                  className="flex items-center justify-between gap-3 rounded-md border border-white/[0.04] bg-zinc-950/40 p-2 text-xs"
                >
                  <span className="truncate text-foreground/90">{v.text}</span>
                  <span className="font-numeric text-destructive">
                    {v.count}× skipped
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : (
        <Card variant="glass">
          <CardContent className="flex items-center gap-3 p-4 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4" />
            No skipped items recorded yet. Submit a checklist to populate this
            list.
          </CardContent>
        </Card>
      )}
    </div>
  );
}


