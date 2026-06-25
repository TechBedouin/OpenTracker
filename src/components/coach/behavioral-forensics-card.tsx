"use client";

import * as React from "react";
import { AlertTriangle, Loader2, Search, ShieldAlert, ShieldCheck, Skull } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface ForensicResult {
  tradeId: string;
  primaryCause: { name: string; probability: number; evidence: string[]; citation: string[] };
  secondaryCauses: Array<{ name: string; probability: number; evidence: string[]; citation: string[] }>;
  explanation: string;
  insufficientData: boolean;
  evidenceSummary: {
    timeSinceLastLossMin: number | null;
    preFlightMood: number | null;
    preFlightFomo: boolean;
    preFlightHesitation: boolean;
    dqs: number | null;
    tradeNumberOfDay: number | null;
    session: string | null;
    riskPctVsAvg: number;
    sizeOfDay: number;
    setupDocumented: boolean;
    whyLength: number;
    lossMagnitudeR: number;
  };
}

interface BehavioralForensicsCardProps {
  tradeId: string;
  onClose?: () => void;
  className?: string;
}

export function BehavioralForensicsCard({ tradeId, onClose, className }: BehavioralForensicsCardProps) {
  const [result, setResult] = React.useState<ForensicResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const runAnalysis = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/coach/forensics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tradeId }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Forensics failed");
      }
      const data = (await res.json()) as { result: ForensicResult };
      setResult(data.result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Forensics failed";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [tradeId]);

  React.useEffect(() => {
    void runAnalysis();
  }, [runAnalysis]);

  return (
    <div className={cn("flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-zinc-950/60 p-4", className)}>
      <div className="flex items-center gap-2">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-warning/15 text-warning">
          <Search className="h-3.5 w-3.5" aria-hidden />
        </span>
        <div>
          <p className="text-sm font-semibold">Behavioral Forensics</p>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Reverse-engineering why this trade went wrong
          </p>
        </div>
        {onClose ? (
          <Button variant="ghost" size="icon-sm" onClick={onClose} className="ml-auto">
            ×
          </Button>
        ) : null}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 rounded-md border border-white/[0.06] bg-zinc-950/40 p-4 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Running analysis…
        </div>
      ) : null}

      {error ? (
        <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden /> {error}
        </div>
      ) : null}

      {result ? (
        <div className="space-y-3">
          {result.insufficientData ? (
            <div className="flex items-start gap-2 rounded-md border border-info/20 bg-info/5 p-3 text-xs text-info">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Insufficient signal. Most indicators did not fire. Could be a random loss.
            </div>
          ) : null}

          <div className="rounded-xl border border-warning/20 bg-warning/5 p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Skull className="h-4 w-4 text-warning" aria-hidden />
                <p className="text-sm font-semibold">{result.primaryCause.name}</p>
              </div>
              <span className="font-numeric text-sm font-semibold tabular-nums text-warning">
                {(result.primaryCause.probability * 100).toFixed(0)}%
              </span>
            </div>
            <Progress
              value={result.primaryCause.probability * 100}
              variant="warning"
              className="mt-2"
            />
            <ul className="mt-2 space-y-1 text-[11px] text-foreground/90">
              {result.primaryCause.evidence.map((e, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-warning" />
                  <span>{e}</span>
                </li>
              ))}
            </ul>
            {result.primaryCause.citation.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {result.primaryCause.citation.map((c, i) => (
                  <Badge key={i} variant="outline" size="sm" className="font-mono text-[9px]">
                    {c}
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>

          {result.secondaryCauses.length > 0 ? (
            <div className="rounded-xl border border-white/[0.06] bg-zinc-950/40 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Secondary causes
              </p>
              <ul className="mt-2 space-y-2">
                {result.secondaryCauses.map((c, i) => (
                  <li key={i} className="text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-foreground">{c.name}</span>
                      <span className="font-numeric text-muted-foreground">
                        {(c.probability * 100).toFixed(0)}%
                      </span>
                    </div>
                    <Progress value={c.probability * 100} className="mt-1 h-1" />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="rounded-xl border border-white/[0.06] bg-zinc-950/40 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Evidence
            </p>
            <dl className="mt-2 grid grid-cols-2 gap-1.5 text-[11px] sm:grid-cols-3">
              <Evidence label="Mood" value={result.evidenceSummary.preFlightMood !== null ? `${result.evidenceSummary.preFlightMood}/10` : "—"} />
              <Evidence label="DQS" value={result.evidenceSummary.dqs !== null ? String(result.evidenceSummary.dqs) : "—"} />
              <Evidence label="FOMO" value={result.evidenceSummary.preFlightFomo ? "ON" : "off"} tone={result.evidenceSummary.preFlightFomo ? "destructive" : "default"} />
              <Evidence label="Hesitation" value={result.evidenceSummary.preFlightHesitation ? "yes" : "no"} />
              <Evidence label="Trade #/day" value={result.evidenceSummary.tradeNumberOfDay !== null ? `${result.evidenceSummary.tradeNumberOfDay}` : "—"} />
              <Evidence label="Risk vs avg" value={`${(result.evidenceSummary.riskPctVsAvg * 100).toFixed(0)}%`} tone={result.evidenceSummary.riskPctVsAvg > 1.4 ? "warning" : "default"} />
              <Evidence label="Setup?" value={result.evidenceSummary.setupDocumented ? "yes" : "no"} tone={result.evidenceSummary.setupDocumented ? "default" : "destructive"} />
              <Evidence label="Why length" value={`${result.evidenceSummary.whyLength}`} />
              <Evidence label="Loss" value={`-${result.evidenceSummary.lossMagnitudeR.toFixed(2)}R`} tone="destructive" />
            </dl>
          </div>

          <div className="rounded-xl border border-white/[0.06] bg-zinc-950/40 p-3 text-xs text-foreground/90">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Diagnosis
            </p>
            <p className="mt-1.5 leading-relaxed">{result.explanation}</p>
          </div>

          <div className="flex items-center justify-end">
            <Button variant="outline" size="sm" onClick={runAnalysis} disabled={loading}>
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden /> Re-run
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Evidence({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "warning" | "destructive";
}) {
  return (
    <div className="rounded-md border border-white/[0.04] bg-white/[0.02] px-2 py-1.5">
      <p className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-0.5 font-numeric font-semibold tabular-nums",
          tone === "warning" && "text-warning",
          tone === "destructive" && "text-destructive",
        )}
      >
        {value}
      </p>
    </div>
  );
}
