"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { ArrowRight, Brain, Flame, Loader2, MessageCircle, Shield, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ToneSwitcher } from "@/components/coach/tone-switcher";
import type { Mode, Tone } from "@/lib/validators/coach";

interface NewConversationFormProps {
  initialMode: Mode;
  recentTrades: Array<{ id: string; label: string }>;
}

const MODES: Array<{
  value: Mode;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { value: "CHAT", label: "Chat", description: "Open conversation.", icon: MessageCircle },
  { value: "DEVILS_ADVOCATE", label: "Devil's advocate", description: "Bear case for an idea.", icon: Shield },
  { value: "REVIEW", label: "Weekly review", description: "Long-form essay.", icon: Brain },
  { value: "GRADING", label: "Trade grading", description: "Score a trade 0-100.", icon: Flame },
];

const TEMPLATES: Record<Mode, string> = {
  CHAT: "I want to understand my recent performance. Walk me through what worked and what broke.",
  DEVILS_ADVOCATE:
    "Argue against this trade. Find at least 2 historical analogs in my journal. End with: 'tell me why in writing.'",
  REVIEW: "Write this week's review. Lead with the number, then the story.",
  GRADING:
    "Help me grade my most recent trade. Use my check-in and setup data. Cite every deduction.",
  REPLAY: "Walk me through the candle sequence of my last winning trade.",
  FORENSICS:
    "Run behavioral forensics on the trade I lost most recently. Rank the causes by probability.",
};

export function NewConversationForm({ initialMode, recentTrades }: NewConversationFormProps) {
  const router = useRouter();
  const [mode, setMode] = React.useState<Mode>(initialMode);
  const [tone, setTone] = React.useState<Tone>("MENTOR");
  const [seed, setSeed] = React.useState<string>(TEMPLATES[initialMode] ?? "");
  const [title, setTitle] = React.useState("");
  const [tradeId, setTradeId] = React.useState<string>("");

  React.useEffect(() => {
    setSeed(TEMPLATES[mode] ?? "");
  }, [mode]);

  const create = useMutation({
    mutationFn: async () => {
      const payload = {
        title: title.trim() || (seed.trim().slice(0, 60) || "New conversation"),
        tone,
        mode,
        seedPrompt: buildSeed(seed, mode, tradeId),
      };
      const res = await fetch("/api/coach/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Could not start");
      }
      return (await res.json()) as { conversation: { id: string } };
    },
    onSuccess: (data) => {
      router.push(`/coach/${data.conversation.id}`);
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  return (
    <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-zinc-950/40 p-4">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Mode
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = m.value === mode;
            return (
              <button
                key={m.value}
                type="button"
                onClick={() => setMode(m.value)}
                className={cn(
                  "flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all",
                  active
                    ? "border-primary/40 bg-primary/10 shadow-inner-glow"
                    : "border-white/[0.06] bg-zinc-950/40 hover:border-white/[0.12]",
                )}
                aria-pressed={active}
              >
                <Icon
                  className={cn(
                    "h-4 w-4",
                    active ? "text-primary" : "text-muted-foreground",
                  )}
                  aria-hidden
                />
                <p className="text-sm font-semibold">{m.label}</p>
                <p className="text-[10px] text-muted-foreground">{m.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Tone
        </p>
        <div className="mt-2">
          <ToneSwitcher value={tone} onChange={setTone} />
        </div>
      </div>

      <div>
        <label
          htmlFor="coach-title"
          className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
        >
          Title
        </label>
        <input
          id="coach-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Optional. Auto-generated from your prompt if blank."
          className="mt-1.5 w-full rounded-md border border-white/[0.06] bg-zinc-950/60 px-3 py-2 text-sm text-foreground focus-visible:border-primary/40 focus-visible:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="coach-seed"
          className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
        >
          First message
        </label>
        <Textarea
          id="coach-seed"
          value={seed}
          onChange={(event) => setSeed(event.target.value)}
          placeholder="What do you want to talk through?"
          rows={5}
          className="mt-1.5"
        />
      </div>

      {recentTrades.length > 0 ? (
        <div>
          <label
            htmlFor="coach-trade"
            className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Reference a recent trade
          </label>
          <select
            id="coach-trade"
            value={tradeId}
            onChange={(event) => setTradeId(event.target.value)}
            className="mt-1.5 w-full rounded-md border border-white/[0.06] bg-zinc-950/60 px-3 py-2 text-sm text-foreground focus-visible:border-primary/40 focus-visible:outline-none"
          >
            <option value="">No specific trade</option>
            {recentTrades.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="flex items-center justify-between border-t border-white/[0.06] pt-3">
        <p className="text-[10px] text-muted-foreground">
          <Sparkles className="mr-1 inline h-3 w-3" aria-hidden /> The coach sees your
          last 30 days of context.
        </p>
        <Button
          onClick={() => create.mutate()}
          disabled={create.isPending || !seed.trim()}
        >
          {create.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          )}
          Start conversation
        </Button>
      </div>
    </div>
  );
}

function buildSeed(seed: string, mode: Mode, tradeId: string): string {
  if (!tradeId) return seed;
  if (mode === "GRADING" || mode === "DEVILS_ADVOCATE" || mode === "FORENSICS") {
    return `${seed}\n\nReference trade: ${tradeId}`;
  }
  return seed;
}
