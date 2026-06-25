"use client";

import * as React from "react";
import { AlertTriangle, Clock, Loader2, Shield, Skull, X } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { CitationRow } from "@/components/coach/citation-chip";
import type { Citation } from "@/lib/validators/coach";

interface DevilsAdvocateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proposal: {
    pair: string;
    direction: "LONG" | "SHORT";
    session?: string;
    htfBias?: string;
    why?: string;
  };
  onLoaded?: (result: DevilsAdvocateResult) => void;
}

export interface DevilsAdvocateResult {
  analogues: Array<{
    trade: {
      id: string;
      pair: string;
      direction: string;
      pnlR: number;
      entryTime: string;
      whyITookThis: string | null;
    };
    reason: string;
    similarity: string;
  }>;
  fullArgument: string;
  mustAnswerPrompt: string;
  opening: string;
}

const COUNTDOWN_SECONDS = 60;

export function DevilsAdvocateModal({ open, onOpenChange, proposal, onLoaded }: DevilsAdvocateModalProps) {
  const [result, setResult] = React.useState<DevilsAdvocateResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [confirmation, setConfirmation] = React.useState("");
  const [secondsLeft, setSecondsLeft] = React.useState(COUNTDOWN_SECONDS);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) {
      setResult(null);
      setLoading(false);
      setConfirmation("");
      setSecondsLeft(COUNTDOWN_SECONDS);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch("/api/coach/devils-advocate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(proposal),
    })
      .then(async (res) => {
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(data?.error ?? "Bear could not be summoned");
        }
        return (await res.json()) as DevilsAdvocateResult;
      })
      .then((data) => {
        if (cancelled) return;
        setResult(data);
        setLoading(false);
        onLoaded?.(data);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setError(err.message);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, proposal, onLoaded]);

  React.useEffect(() => {
    if (!open || !result) return;
    setSecondsLeft(COUNTDOWN_SECONDS);
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, result]);

  const canConfirm = confirmation.trim().length >= 12;

  const citations: Citation[] =
    result?.analogues.map((a) => ({
      type: "trade" as const,
      id: a.trade.id,
      label: `${a.trade.pair} ${a.trade.direction} ${
        a.trade.pnlR >= 0 ? "+" : ""
      }${a.trade.pnlR.toFixed(2)}R`,
      detail: new Date(a.trade.entryTime).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      href: `/trades/${a.trade.id}`,
    })) ?? [];

  function handleTakeAnyway() {
    if (!canConfirm) {
      toast.warning("Type at least 12 characters explaining why.");
      return;
    }
    toast.success("Conviction logged. Proceed carefully.");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="lg"
        className="border-crimson-500/30 bg-gradient-to-br from-zinc-950 via-zinc-950 to-red-950/20"
      >
        <DialogHeader>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-destructive/15 text-destructive">
              <Skull className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <DialogTitle className="text-base">
                The bear argues against {proposal.pair} {proposal.direction}
              </DialogTitle>
              <DialogDescription>
                Your AI is challenging this trade. {result?.mustAnswerPrompt ?? ""}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-zinc-950/40 p-4 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Summoning the bear. Looking for analogs in your journal…
          </div>
        ) : null}

        {error ? (
          <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden /> {error}
          </div>
        ) : null}

        {result ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-white/[0.08] bg-zinc-950/60 p-4">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                {result.fullArgument}
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-zinc-950/60 p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Past analogs ({result.analogues.length})
                </p>
                <Badge variant="destructive" size="sm">
                  Your history
                </Badge>
              </div>
              <ul className="space-y-2">
                {result.analogues.map((a) => (
                  <li
                    key={a.trade.id}
                    className="rounded-md border border-white/[0.04] bg-white/[0.02] p-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-foreground">
                        {a.trade.pair} {a.trade.direction}
                      </span>
                      <span
                        className={
                          a.trade.pnlR >= 0 ? "text-success" : "text-destructive"
                        }
                      >
                        {a.trade.pnlR >= 0 ? "+" : ""}
                        {a.trade.pnlR.toFixed(2)}R
                      </span>
                    </div>
                    <p className="mt-1 text-muted-foreground">{a.reason}</p>
                    {a.trade.whyITookThis ? (
                      <p className="mt-1 text-[10px] italic text-muted-foreground/80">
                        You said: &quot;{a.trade.whyITookThis.slice(0, 120)}
                        {a.trade.whyITookThis.length > 120 ? "…" : ""}&quot;
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>

            <CitationRow
              citations={citations}
              label="Open"
              className="border-white/[0.06] bg-zinc-950/40"
            />

            <div className="rounded-xl border border-warning/20 bg-warning/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-warning">
                Question you must answer
              </p>
              <p className="mt-1 text-sm font-medium text-foreground">
                If you still want to take {proposal.pair} {proposal.direction}, tell me why — in writing.
              </p>
              <Textarea
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                placeholder="Type your conviction. At least 12 characters. This gets logged."
                className="mt-3"
                rows={3}
                aria-label="Conviction"
              />
              <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
                <span>
                  {confirmation.trim().length}/12 characters minimum
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" aria-hidden />
                  {secondsLeft > 0
                    ? `${secondsLeft}s cooldown`
                    : "Cooldown complete"}
                </span>
              </div>
            </div>
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            <X className="h-3.5 w-3.5" aria-hidden /> Back off
          </Button>
          <Button
            variant="destructive"
            onClick={handleTakeAnyway}
            disabled={!canConfirm || secondsLeft > 0 || !result}
          >
            <Shield className="h-3.5 w-3.5" aria-hidden />
            Take it anyway
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
