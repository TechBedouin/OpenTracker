import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Brain, Flame, MessageCircle, Shield } from "lucide-react";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NewConversationForm } from "@/components/coach/new-conversation-form";
import { COACH_TONE_LABELS, COACH_TONE_DESCRIPTIONS } from "@/lib/coach/system-prompts";
import type { Mode } from "@/lib/validators/coach";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: { mode?: string; tone?: string };
}

const MODE_OPTIONS: Array<{
  value: Mode;
  title: string;
  description: string;
  icon: typeof MessageCircle;
}> = [
  {
    value: "CHAT",
    title: "Chat",
    description: "Open conversation. The coach is in mentor mode by default.",
    icon: MessageCircle,
  },
  {
    value: "DEVILS_ADVOCATE",
    title: "Devil's advocate",
    description: "Argue against a trade idea. Must find 2+ historical analogs.",
    icon: Shield,
  },
  {
    value: "REVIEW",
    title: "Weekly review",
    description: "Long-form essay. Lead with the number, then the story.",
    icon: Brain,
  },
  {
    value: "GRADING",
    title: "Trade grading",
    description: "Score a trade across Plan, R:R, Emotion, Execution. 0–100.",
    icon: Flame,
  },
];

export default async function NewConversationPage({ searchParams }: PageProps) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    redirect("/sign-in");
  }

  const recentTrades = await prisma.trade.findMany({
    where: { userId, status: "CLOSED" },
    orderBy: { entryTime: "desc" },
    take: 12,
    select: {
      id: true,
      pair: true,
      direction: true,
      pnlR: true,
      session: true,
      entryTime: true,
    },
  });

  const initialMode =
    (MODE_OPTIONS.find((m) => m.value === searchParams.mode)?.value as Mode) ?? "CHAT";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/coach">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back
          </Link>
        </Button>
      </div>

      <header>
        <p className="text-xs uppercase tracking-wider text-muted-foreground">
          New conversation
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          What do you want to talk through?
        </h1>
        <p className="text-sm text-muted-foreground">
          Pick a mode. The coach will adjust the system prompt. Tone can be changed any time during the conversation.
        </p>
      </header>

      <NewConversationForm
        initialMode={initialMode}
        recentTrades={recentTrades.map((t) => {
          const r = t.pnlR !== null ? Number(t.pnlR.toString()) : 0;
          const rStr = `${r >= 0 ? "+" : ""}${r.toFixed(2)}R`;
          return {
            id: t.id,
            label: `${t.pair} ${t.direction}${t.pnlR !== null ? ` ${rStr}` : ""}`,
          };
        })}
      />

      <Card variant="outline" className="bg-zinc-950/40">
        <CardHeader>
          <CardTitle className="text-sm">Tone</CardTitle>
          <CardDescription>
            Pick a default. You can switch mid-conversation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {Object.entries(COACH_TONE_LABELS).map(([tone, label]) => (
              <div
                key={tone}
                className="rounded-lg border border-white/[0.06] bg-zinc-950/40 p-3"
              >
                <p className="text-sm font-semibold">{label}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {COACH_TONE_DESCRIPTIONS[tone as keyof typeof COACH_TONE_DESCRIPTIONS]}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
