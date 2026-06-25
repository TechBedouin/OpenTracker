"use client";

import * as React from "react";
import Link from "next/link";
import { Brain, Plus, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass";
import { EmptyState } from "@/components/ui/empty-state";
import { QuickPromptBar } from "@/components/coach/quick-prompt-bar";
import { COACH_TONE_LABELS } from "@/lib/coach/system-prompts";

interface CoachEmptyProps {
  hasConversations: boolean;
}

const FEATURES = [
  {
    title: "Conversational chat",
    description:
      "Streaming responses that cite your actual trades, rules, and goals. Never fabricated numbers.",
  },
  {
    title: "Devil's advocate",
    description:
      "Argue against your trade idea using your own past losses as evidence. End with: tell me why in writing.",
  },
  {
    title: "Trade grading",
    description:
      "Multi-axis score: Plan, R:R, Emotion, Execution. Every deduction cites a specific input.",
  },
  {
    title: "Weekly review",
    description:
      "Auto-generated long-form essay every Sunday. Lead with the number, then the story.",
  },
];

export function CoachEmpty({ hasConversations }: CoachEmptyProps) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-8 px-4 py-12">
      <EmptyState
        size="lg"
        icon={<Brain className="h-7 w-7" aria-hidden />}
        title="Edge Coach"
        description="Your co-founder, in your corner. Pick a quick prompt below or start a fresh conversation."
      />
      <div className="w-full max-w-3xl">
        <QuickPromptBar
          onSelect={() => {
            window.location.href = "/coach/new";
          }}
        />
      </div>
      <div className="flex items-center gap-2">
        <Button asChild>
          <Link href="/coach/new">
            <Plus className="h-4 w-4" aria-hidden /> New conversation
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/coach/new?mode=DEVILS_ADVOCATE">
            <Sparkles className="h-4 w-4" aria-hidden /> Devil's advocate
          </Link>
        </Button>
      </div>
      <div className="grid w-full max-w-4xl grid-cols-1 gap-3 sm:grid-cols-2">
        {FEATURES.map((f) => (
          <GlassCard key={f.title} className="p-4">
            <p className="text-sm font-semibold">{f.title}</p>
            <p className="mt-1 text-xs text-muted-foreground">{f.description}</p>
          </GlassCard>
        ))}
      </div>
      {hasConversations ? null : (
        <p className="text-[10px] text-muted-foreground">
          Default tone: {COACH_TONE_LABELS.MENTOR}. Switch any time.
        </p>
      )}
    </div>
  );
}
