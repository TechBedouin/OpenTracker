import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Brain } from "lucide-react";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { listMessages } from "@/lib/queries/coach";
import { buildCoachContext } from "@/lib/coach/context-builder";
import { ChatInterface } from "@/components/coach/chat-interface";
import { ChartAnalysisPanel } from "@/components/coach/chart-analysis-panel";
import { BehavioralForensicsCard } from "@/components/coach/behavioral-forensics-card";
import { DevilsAdvocateLauncher } from "@/components/coach/devils-advocate-launcher";
import { VoiceRecorderCoach } from "@/components/coach/voice-recorder-coach";
import type { ChatMessageRecord } from "@/components/coach/chat-interface";
import type { Tone } from "@/lib/validators/coach";
import type { Citation } from "@/lib/validators/coach";

export const dynamic = "force-dynamic";

interface PageProps {
  params: { id: string };
}

export default async function ConversationPage({ params }: PageProps) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    redirect("/sign-in");
  }

  const conversation = await prisma.conversation.findFirst({
    where: { id: params.id, userId },
  });
  if (!conversation) {
    notFound();
  }

  const [rawMessages, ctx, recentTrades] = await Promise.all([
    listMessages(params.id),
    buildCoachContext(userId),
    prisma.trade.findMany({
      where: { userId, status: "CLOSED" },
      orderBy: { entryTime: "desc" },
      take: 6,
      select: { id: true, pair: true, direction: true, pnlR: true, session: true },
    }),
  ]);

  const recentTradesNormalized = recentTrades.map((t) => ({
    id: t.id,
    pair: t.pair,
    direction: t.direction,
    pnlR: t.pnlR !== null ? Number(t.pnlR.toString()) : null,
    session: t.session,
  }));

  const messages: ChatMessageRecord[] = rawMessages.map((m) => ({
    id: m.id,
    role: m.role as ChatMessageRecord["role"],
    content: m.content,
    citations: m.citations ? (m.citations as unknown as Citation[]) : undefined,
    toolCalls: m.toolCalls ?? undefined,
    createdAt: m.createdAt.toISOString(),
  }));

  return (
    <div className="flex h-[calc(100vh-7rem)] min-h-0 flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href="/coach">
              <ArrowLeft className="h-4 w-4" aria-hidden /> All conversations
            </Link>
          </Button>
          <span className="inline-flex h-6 items-center gap-1.5 rounded-md border border-white/[0.06] bg-zinc-950/40 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Brain className="h-3 w-3" aria-hidden /> {conversation.mode.toLowerCase().replace("_", " ")}
          </span>
        </div>
        <p className="truncate text-sm font-medium text-foreground/80">{conversation.title}</p>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[1fr_320px]">
        <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-950/40">
          <ChatInterface
            conversationId={params.id}
            initialMessages={messages}
            initialTone={conversation.tone as Tone}
            contextSummary={{
              totalTrades: ctx.totalTrades,
              winRate: ctx.winRate,
              avgR: ctx.avgR,
              streak: ctx.streak,
              openPositions: ctx.openPositionCount,
              todayPnl: ctx.todayPnl,
            }}
          />
        </div>

        <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto pr-1 scrollbar-thin">
          <VoiceRecorderCoach className="opacity-60" />
          <DevilsAdvocateLauncher
            conversationId={params.id}
            recentTrades={recentTradesNormalized.map((t) => ({
              id: t.id,
              pair: t.pair,
              direction: t.direction as "LONG" | "SHORT",
              pnlR: t.pnlR ?? 0,
              session: t.session,
            }))}
          />
          <ChartAnalysisPanel />
          <BehavioralForensicsLauncher
            recentTrades={recentTradesNormalized}
          />
        </aside>
      </div>
    </div>
  );
}

function BehavioralForensicsLauncher({
  recentTrades,
}: {
  recentTrades: Array<{ id: string; pair: string; direction: string; pnlR: number | null }>;
}) {
  const losingTrades = recentTrades
    .filter((t) => t.pnlR !== null && Number(t.pnlR.toString()) < 0)
    .slice(0, 4);
  if (losingTrades.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/[0.08] bg-zinc-950/40 p-4 text-center text-xs text-muted-foreground">
        No losing trades in the last few. Forensics runs on demand.
      </div>
    );
  }
  return (
    <div className="space-y-2 rounded-2xl border border-white/[0.08] bg-zinc-950/40 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Behavioral forensics
      </p>
      <p className="text-[10px] text-muted-foreground">
        Tap a losing trade to investigate.
      </p>
      {losingTrades.map((t) => (
        <details key={t.id} className="rounded-lg border border-white/[0.06] bg-zinc-950/40 p-2">
          <summary className="cursor-pointer text-xs font-medium text-foreground/80">
            {t.pair} {t.direction}{" "}
            <span className="text-destructive">
              {t.pnlR !== null ? Number(t.pnlR.toString()).toFixed(2) : "—"}R
            </span>
          </summary>
          <div className="mt-2">
            <BehavioralForensicsCard tradeId={t.id} />
          </div>
        </details>
      ))}
    </div>
  );
}
