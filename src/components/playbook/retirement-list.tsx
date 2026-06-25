"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArrowUpRight, Flame, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatPercent } from "@/lib/utils";
import { retirementSeverityColor } from "@/lib/playbook/retirement";

export interface RetirementCandidate {
  setupId: string;
  name: string;
  market: string;
  reason: string;
  confidence: number;
  severity: "none" | "watch" | "retire";
  drivers: string[];
  stats: {
    trades: number;
    wins: number;
    losses: number;
    winRate: number;
    expectancy: number;
    avgR: number;
    profitFactor: number;
    adherenceAvg: number;
  } | null;
  daysSinceLastTrade: number;
}

interface RetirementListProps {
  candidates: RetirementCandidate[];
  className?: string;
}

export function RetirementList({ candidates, className }: RetirementListProps) {
  const router = useRouter();
  const [retiring, setRetiring] = React.useState<RetirementCandidate | null>(null);
  const [reason, setReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [bulkRetiring, setBulkRetiring] = React.useState(false);

  const retireCount = candidates.filter((c) => c.severity === "retire").length;
  const watchCount = candidates.filter((c) => c.severity === "watch").length;

  async function confirmRetire() {
    if (!retiring) return;
    if (reason.trim().length < 3) {
      toast.error("Reason is required");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch(`/api/playbook/${retiring.setupId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "RETIRED",
          retiredReason: reason.trim(),
          changeNote: "Retired via recommendation",
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        const message =
          (body && typeof body === "object" && "error" in body
            ? String((body as { error: unknown }).error)
            : null) ?? "Failed to retire";
        toast.error(message);
        return;
      }
      toast.success(`${retiring.name} retired`);
      setRetiring(null);
      setReason("");
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function bulkRetire() {
    const targets = candidates.filter((c) => c.severity === "retire");
    if (targets.length === 0) return;
    setBulkRetiring(true);
    try {
      let succeeded = 0;
      for (const t of targets) {
        const response = await fetch(`/api/playbook/${t.setupId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: "RETIRED",
            retiredReason: t.reason,
            changeNote: "Bulk retire",
          }),
        });
        if (response.ok) succeeded += 1;
      }
      toast.success(`Retired ${succeeded}/${targets.length} setups`);
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error";
      toast.error(message);
    } finally {
      setBulkRetiring(false);
    }
  }

  if (candidates.length === 0) {
    return (
      <Card variant="glass" className={className}>
        <CardContent className="flex flex-col items-center gap-2 p-6 text-center text-sm text-muted-foreground">
          <Flame className="h-5 w-5 text-success" />
          <p className="text-foreground">No setups flagged for retirement.</p>
          <p className="text-xs">
            Setups need at least 30 trades or 90 days of inactivity to be
            considered.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className={cn("space-y-4", className)}>
      <Alert>
        <Flame className="h-4 w-4" />
        <AlertTitle>Retirement recommendations</AlertTitle>
        <AlertDescription>
          {retireCount > 0
            ? `${retireCount} setup${retireCount === 1 ? "" : "s"} meet retirement thresholds.`
            : `${watchCount} setup${watchCount === 1 ? "" : "s"} on watch.`}
        </AlertDescription>
      </Alert>

      {retireCount > 0 ? (
        <div className="flex justify-end">
          <Button
            onClick={bulkRetire}
            variant="destructive"
            size="sm"
            disabled={bulkRetiring}
          >
            {bulkRetiring ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Archive className="h-3.5 w-3.5" />
            )}
            Bulk retire {retireCount}
          </Button>
        </div>
      ) : null}

      <ul className="space-y-3">
        {candidates.map((candidate) => (
          <li
            key={candidate.setupId}
            className={cn(
              "rounded-2xl border p-4 transition-all",
              retirementSeverityColor(candidate.severity) === "destructive"
                ? "border-destructive/30 bg-destructive/5"
                : retirementSeverityColor(candidate.severity) === "warning"
                  ? "border-warning/30 bg-warning/5"
                  : "border-white/[0.05] bg-zinc-950/40"
            )}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    {candidate.name}
                  </h3>
                  <Badge variant="glass" size="sm">
                    {candidate.market}
                  </Badge>
                  <Badge
                    variant={
                      candidate.severity === "retire"
                        ? "destructive"
                        : "warning"
                    }
                    size="sm"
                  >
                    {candidate.severity === "retire"
                      ? "Retire"
                      : "Watch"}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-foreground/80">
                  {candidate.reason}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Confidence {(candidate.confidence * 100).toFixed(0)}% ·{" "}
                  {candidate.daysSinceLastTrade} days since last trade
                </p>
                {candidate.drivers.length > 0 ? (
                  <ul className="mt-2 space-y-0.5 text-[11px] text-muted-foreground">
                    {candidate.drivers.map((driver, idx) => (
                      <li key={idx} className="flex items-center gap-1.5">
                        <span className="h-1 w-1 rounded-full bg-current" />
                        {driver}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <div className="flex flex-col items-end gap-2">
                {candidate.stats ? (
                  <div className="text-right text-[11px] text-muted-foreground">
                    <p>{candidate.stats.trades} trades</p>
                    <p>
                      WR{" "}
                      {formatPercent(candidate.stats.winRate * 100, {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })}
                    </p>
                    <p>
                      Exp {candidate.stats.expectancy >= 0 ? "+" : ""}
                      {candidate.stats.expectancy.toFixed(2)}R
                    </p>
                    <p>PF {candidate.stats.profitFactor.toFixed(2)}</p>
                  </div>
                ) : null}
                <div className="flex items-center gap-2">
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/playbook/${candidate.setupId}`}>
                      Review <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                  <Button
                    size="sm"
                    variant={
                      candidate.severity === "retire" ? "destructive" : "outline"
                    }
                    onClick={() => {
                      setRetiring(candidate);
                      setReason(candidate.reason);
                    }}
                  >
                    <Archive className="h-3.5 w-3.5" /> Retire
                  </Button>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <Dialog
        open={retiring !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRetiring(null);
            setReason("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Retire {retiring?.name}?</DialogTitle>
            <DialogDescription>
              This moves the setup to the retired column. It will stop appearing
              in active trade dropdowns. You can un-retire later by editing the
              setup.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Reason
            </label>
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Why are you retiring this setup?"
              className="min-h-[100px]"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRetiring(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmRetire}
              disabled={submitting}
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Archive className="h-3.5 w-3.5" />
              )}
              Retire setup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
