"use client";

import * as React from "react";
import { Activity, AlertTriangle, BarChart3, Brain, Flame, ListChecks, Moon, Target, Trophy, Zap } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Mode } from "@/lib/validators/coach";

export interface QuickPrompt {
  id: string;
  label: string;
  prompt: string;
  mode?: Mode;
  icon: React.ComponentType<{ className?: string }>;
  category: "interrogate" | "review" | "challenge" | "pattern" | "ritual" | "projection";
}

const PROMPTS: QuickPrompt[] = [
  {
    id: "monday-loss",
    label: "Why do I lose on Mondays?",
    prompt:
      "Look at my trades by day of week. Why am I losing on Mondays specifically? Cite the exact trade count, win rate, and avg R for that day.",
    icon: Moon,
    category: "interrogate",
  },
  {
    id: "tilt-detect",
    label: "Am I tilting?",
    prompt:
      "Inspect my last 5 losses. Check time-since-last-loss, FOMO toggle, mood scores, and position size creep. Output a tilt risk score 0-100 with cited evidence.",
    icon: AlertTriangle,
    category: "interrogate",
  },
  {
    id: "winning-streak",
    label: "What is working right now?",
    prompt:
      "My last 10 trades. Which setups, sessions, and pairs contributed to the wins? What should I protect?",
    icon: Trophy,
    category: "review",
  },
  {
    id: "edge-by-session",
    label: "Best session for me?",
    prompt:
      "Calculate my win rate, avg R, and total R by session (Asia, London, NY, Overlap). Which session has my real edge?",
    icon: Activity,
    category: "interrogate",
  },
  {
    id: "rules-broken",
    label: "Which rules am I breaking?",
    prompt:
      "Scan my last 30 trades for rule breaks: position size > 2%, missing pre-flight, no setup, FOMO on, hesitation ignored. Cite each.",
    icon: ListChecks,
    category: "review",
  },
  {
    id: "weekly-review",
    label: "Generate weekly review",
    prompt: "Write this week's review now. Lead with the number, then the story. No flattery.",
    mode: "REVIEW",
    icon: BarChart3,
    category: "review",
  },
  {
    id: "challenge-entry",
    label: "Devil's advocate my last idea",
    prompt:
      "Argue against my most recent trade idea using my own past losses. Find 2+ analogs. End with 'tell me why in writing'.",
    mode: "DEVILS_ADVOCATE",
    icon: Flame,
    category: "challenge",
  },
  {
    id: "best-pair",
    label: "Which pair is my edge?",
    prompt:
      "Sort my pairs by expectancy × frequency. Which pair gives me the most R per 100 trades? Justify with data.",
    icon: Zap,
    category: "interrogate",
  },
  {
    id: "coaching-plan",
    label: "Design a 7-day plan",
    prompt:
      "Build a 7-day coaching plan targeting my weakest metric. 3 actions per day. All measurable. Tied to a specific data signal.",
    icon: Target,
    category: "ritual",
  },
  {
    id: "sleep-impact",
    label: "How is sleep affecting me?",
    prompt:
      "Compare my win rate on days after <6h sleep vs ≥7h. Show numbers. If different, write a guardrail.",
    icon: Brain,
    category: "pattern",
  },
  {
    id: "revenge-check",
    label: "Revenge trade audit",
    prompt:
      "Find all trades taken within 30 minutes of a loss. What is my win rate? Cite 3 examples.",
    icon: AlertTriangle,
    category: "pattern",
  },
  {
    id: "future-projection",
    label: "Future me projection",
    prompt:
      "Run a 1000-path Monte Carlo from my last 200 trades' R distribution. Show p10/p50/p90 and risk of ruin.",
    icon: BarChart3,
    category: "projection",
  },
];

interface QuickPromptBarProps {
  onSelect: (prompt: QuickPrompt) => void;
  className?: string;
  compact?: boolean;
}

export function QuickPromptBar({ onSelect, className, compact = false }: QuickPromptBarProps) {
  const prompts = compact ? PROMPTS.slice(0, 6) : PROMPTS;
  return (
    <div
      className={cn(
        "flex w-full snap-x snap-mandatory gap-2 overflow-x-auto pb-2 scrollbar-thin",
        className,
      )}
      role="toolbar"
      aria-label="Quick prompts"
    >
      {prompts.map((p) => {
        const Icon = p.icon;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelect(p)}
            className={cn(
              "inline-flex shrink-0 snap-start items-center gap-2 whitespace-nowrap rounded-xl border border-white/[0.06] bg-zinc-950/60 px-3 py-2 text-xs font-medium text-foreground/80 transition-all hover:border-primary/30 hover:bg-primary/5 hover:text-foreground",
              compact ? "h-9" : "h-10",
            )}
            title={p.prompt}
          >
            <Icon className="h-3.5 w-3.5 text-primary" aria-hidden />
            {p.label}
          </button>
        );
      })}
    </div>
  );
}

export { PROMPTS as COACH_QUICK_PROMPTS };
