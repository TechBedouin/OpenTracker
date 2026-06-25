"use client";

import * as React from "react";
import { Flame, Shield, Skull } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DevilsAdvocateModal } from "@/components/coach/devils-advocate-modal";
import { COACH_QUICK_PROMPTS } from "@/components/coach/quick-prompt-bar";

interface RecentTrade {
  id: string;
  pair: string;
  direction: "LONG" | "SHORT";
  pnlR: number;
  session: string | null;
}

interface DevilsAdvocateLauncherProps {
  conversationId: string;
  recentTrades: RecentTrade[];
}

export function DevilsAdvocateLauncher({ recentTrades }: DevilsAdvocateLauncherProps) {
  const [open, setOpen] = React.useState(false);
  const [pair, setPair] = React.useState<string>("XAUUSD");
  const [direction, setDirection] = React.useState<"LONG" | "SHORT">("LONG");
  const [session, setSession] = React.useState<string>("NY");
  const [why, setWhy] = React.useState<string>("");

  function launchFromPrompt() {
    const prompt = COACH_QUICK_PROMPTS.find((p) => p.id === "challenge-entry");
    if (prompt && recentTrades[0]) {
      const last = recentTrades[0];
      setPair(last.pair);
      setDirection(last.direction);
      setSession(last.session ?? "NY");
      setWhy(prompt.prompt);
    }
    setOpen(true);
  }

  return (
    <>
      <div className="space-y-2 rounded-2xl border border-destructive/20 bg-zinc-950/40 p-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-destructive/15 text-destructive">
            <Skull className="h-3.5 w-3.5" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold">Devil's advocate</p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Bear case before entry
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <Input
            value={pair}
            onChange={(event) => setPair(event.target.value.toUpperCase())}
            placeholder="Pair"
            inputSize="sm"
            className="text-xs"
            aria-label="Pair"
          />
          <Select value={direction} onValueChange={(v) => setDirection(v as "LONG" | "SHORT")}>
            <SelectTrigger className="h-8 text-xs" aria-label="Direction">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="LONG">Long</SelectItem>
              <SelectItem value="SHORT">Short</SelectItem>
            </SelectContent>
          </Select>
          <Select value={session} onValueChange={setSession}>
            <SelectTrigger className="h-8 text-xs" aria-label="Session">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ASIA">Asia</SelectItem>
              <SelectItem value="LONDON">London</SelectItem>
              <SelectItem value="NY">NY</SelectItem>
              <SelectItem value="OVERLAP">Overlap</SelectItem>
              <SelectItem value="OTHER">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Textarea
          value={why}
          onChange={(event) => setWhy(event.target.value)}
          placeholder="Why are you taking this trade?"
          rows={2}
          className="text-xs"
        />

        <Button
          variant="destructive"
          size="sm"
          onClick={() => setOpen(true)}
          className="w-full"
        >
          <Shield className="h-3.5 w-3.5" aria-hidden /> Summon the bear
        </Button>

        {recentTrades.length > 0 ? (
          <button
            type="button"
            onClick={launchFromPrompt}
            className="inline-flex w-full items-center justify-center gap-1.5 text-[10px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <Flame className="h-3 w-3" aria-hidden /> Use my last trade
          </button>
        ) : null}
      </div>

      <DevilsAdvocateModal
        open={open}
        onOpenChange={setOpen}
        proposal={{ pair, direction, session, why: why || undefined }}
      />
    </>
  );
}
