"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";

import { PositionSizeCalculator, type ValidationRequestResult } from "@/components/risk/position-size-calculator";
import type { SupportedPair } from "@/lib/risk/currencies";
import type { PositionSizeResult } from "@/lib/risk/position-size";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { KellyCalculator, type KellyResult } from "@/components/risk/kelly-calculator";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { RechartsChart } from "@/components/risk/recharts-wrapper";
import type { RiskOverviewData } from "@/lib/queries/risk";
import { cn, formatCurrency, formatNumber, formatPercent } from "@/lib/utils";

export interface RiskWorkbenchProps {
  data: RiskOverviewData;
}

export function RiskWorkbench({ data }: RiskWorkbenchProps) {
  const account = data.account;
  const accountBalance = account?.currentBalance ?? 0;
  const accountCurrency = account?.currency ?? "USD";
  const defaultRiskPct = data.riskProfile?.defaultRiskPct ?? 2;
  const maxRiskPct = data.riskProfile?.maxRiskPct ?? 3;
  const preferredPair = (data.riskProfile?.preferredPairs?.[0] as SupportedPair | undefined) ?? "XAUUSD";

  const [monteCarloResult, setMonteCarloResult] = React.useState<MonteCarloPreview | null>(null);
  const [monteCarloLoading, setMonteCarloLoading] = React.useState(false);
  const [monteCarloError, setMonteCarloError] = React.useState<string | null>(null);
  const [simWinRate, setSimWinRate] = React.useState<number>(50);
  const [simRR, setSimRR] = React.useState<number>(1.5);
  const [simRisk, setSimRisk] = React.useState<number>(1);
  const [simTrades, setSimTrades] = React.useState<number>(500);

  const [compoundResult, setCompoundResult] = React.useState<CompoundPreview | null>(null);
  const [compoundLoading, setCompoundLoading] = React.useState(false);

  const [kellyResult, setKellyResult] = React.useState<KellyResult | null>(null);
  const [kellyFraction, setKellyFraction] = React.useState<"full" | "half" | "quarter">("half");

  const handleValidation = React.useCallback(
    async (payload: {
      pair: SupportedPair;
      entry: number;
      stopLoss: number;
      takeProfit: number | null;
      riskPct: number;
      result: PositionSizeResult;
    }): Promise<ValidationRequestResult | null> => {
      if (!account) {
        toast.error("Select an account before validating.");
        return null;
      }
      try {
        const response = await fetch("/api/risk/validate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            accountId: account.id,
            proposed: {
              pair: payload.pair,
              entry: payload.entry,
              stopLoss: payload.stopLoss,
              takeProfit: payload.takeProfit,
              riskPct: payload.riskPct,
            },
          }),
        });
        if (!response.ok) {
          const errorPayload = (await response.json().catch(() => ({}))) as { error?: string };
          toast.error(errorPayload.error ?? "Validation failed.");
          return null;
        }
        const result = (await response.json()) as ValidationRequestResult;
        if (!result.allowed) {
          toast.error("Pre-trade validation blocked the trade.");
        } else if (result.warnings.length > 0) {
          toast.warning("Trade approved with cautions.");
        } else {
          toast.success("Pre-trade check passed.");
        }
        return result;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Network error during validation.");
        return null;
      }
    },
    [account],
  );

  const runMonteCarlo = React.useCallback(async () => {
    if (!account) return;
    setMonteCarloLoading(true);
    setMonteCarloError(null);
    try {
      const response = await fetch("/api/risk/simulate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: "MONTE_CARLO_ROR",
          winRate: simWinRate,
          avgRR: simRR,
          riskPct: simRisk,
          trades: simTrades,
          paths: 1000,
          startingBalance: account.startingBalance,
          ruinThresholdPct: 50,
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? "Simulation failed");
      }
      const data = (await response.json()) as MonteCarloPreview;
      setMonteCarloResult(data);
      toast.success("Monte Carlo complete.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Simulation failed";
      setMonteCarloError(message);
      toast.error(message);
    } finally {
      setMonteCarloLoading(false);
    }
  }, [account, simWinRate, simRR, simRisk, simTrades]);

  const runCompound = React.useCallback(async () => {
    if (!account) return;
    setCompoundLoading(true);
    try {
      const response = await fetch("/api/risk/simulate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: "COMPOUND_PROJECTION",
          winRate: simWinRate,
          avgRR: simRR,
          riskPct: simRisk,
          tradesPerMonth: 20,
          months: 6,
          startingBalance: account.startingBalance,
          compound: true,
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? "Projection failed");
      }
      const data = (await response.json()) as CompoundPreview;
      setCompoundResult(data);
      toast.success("Projection complete.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Projection failed");
    } finally {
      setCompoundLoading(false);
    }
  }, [account, simWinRate, simRR, simRisk]);

  const handleKellyChange = React.useCallback((result: KellyResult) => {
    setKellyResult(result);
  }, []);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-6">
          <PositionSizeCalculator
            accountBalance={accountBalance}
            accountCurrency={accountCurrency}
            defaultRiskPct={defaultRiskPct}
            maxRiskPct={maxRiskPct}
            preferredPair={preferredPair}
            onValidationRequest={account ? handleValidation : undefined}
          />
          <Tabs defaultValue="monte-carlo" className="w-full">
            <TabsList variant="glass">
              <TabsTrigger value="monte-carlo">Monte Carlo</TabsTrigger>
              <TabsTrigger value="compound">Compound Projection</TabsTrigger>
              <TabsTrigger value="kelly">Kelly Sizing</TabsTrigger>
            </TabsList>
            <TabsContent value="monte-carlo" className="space-y-4">
              <Card variant="glass">
                <CardHeader>
                  <CardTitle className="text-base">Risk of Ruin</CardTitle>
                  <CardDescription>
                    1,000 paths simulate your stated risk parameters. If survival &lt; 85%, lower risk %.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <SimControls
                    winRate={simWinRate}
                    setWinRate={setSimWinRate}
                    avgRR={simRR}
                    setAvgRR={setSimRR}
                    riskPct={simRisk}
                    setRiskPct={setSimRisk}
                    trades={simTrades}
                    setTrades={setSimTrades}
                    tradesLabel="Trades"
                  />
                  <Button
                    type="button"
                    onClick={runMonteCarlo}
                    disabled={monteCarloLoading}
                    className="w-full"
                  >
                    {monteCarloLoading ? "Running…" : "Run Monte Carlo"}
                  </Button>
                  {monteCarloError ? (
                    <p className="text-xs text-destructive">{monteCarloError}</p>
                  ) : null}
                  {monteCarloResult ? (
                    <MonteCarloSummary result={monteCarloResult} currency={accountCurrency} />
                  ) : null}
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="compound" className="space-y-4">
              <Card variant="glass">
                <CardHeader>
                  <CardTitle className="text-base">Compound Growth</CardTitle>
                  <CardDescription>
                    20 trades/month at your risk %. Median, best, worst band over 6 months.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <SimControls
                    winRate={simWinRate}
                    setWinRate={setSimWinRate}
                    avgRR={simRR}
                    setAvgRR={setSimRR}
                    riskPct={simRisk}
                    setRiskPct={setSimRisk}
                  />
                  <Button
                    type="button"
                    onClick={runCompound}
                    disabled={compoundLoading}
                    className="w-full"
                  >
                    {compoundLoading ? "Projecting…" : "Project 6 Months"}
                  </Button>
                  {compoundResult ? (
                    <CompoundSummary result={compoundResult} currency={accountCurrency} />
                  ) : null}
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="kelly" className="space-y-4">
              <KellyCalculator
                winRate={50}
                avgWinR={2}
                avgLossR={1}
                onChange={handleKellyChange}
                selectedFraction={kellyFraction}
                onFractionChange={setKellyFraction}
                sampleSize={0}
              />
              {kellyResult ? (
                <Card variant="glass">
                  <CardHeader>
                    <CardTitle className="text-base">Apply to next trade</CardTitle>
                    <CardDescription>
                      Half-Kelly is the safe default. Click a fraction to set as your active risk.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground">
                    Selected:{" "}
                    <span className="font-numeric text-foreground">
                      {formatPercent(
                        (kellyFraction === "full"
                          ? kellyResult.full
                          : kellyFraction === "half"
                            ? kellyResult.half
                            : kellyResult.quarter) * 100,
                        { maximumFractionDigits: 2 },
                      )}
                    </span>{" "}
                    of balance
                  </CardContent>
                </Card>
              ) : null}
            </TabsContent>
          </Tabs>
        </div>
        <div className="space-y-6">
          <DayCapitalCard data={data} />
          <SpreadBufferCallout />
        </div>
      </div>
    </div>
  );
}

function SpreadBufferCallout() {
  return (
    <Card variant="outline" className="border-info/30 bg-info/5">
      <CardContent className="flex items-start gap-3 p-4 text-sm text-info">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <div>
          <p className="font-medium text-foreground">Spread buffer auto-deducted</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Every calculation adds 1.5 pips to your stop to cover broker spread. Your
            &quot;effective risk&quot; is what actually leaves the account if the broker
            fills you 1.5 pips away.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function DayCapitalCard({ data }: { data: RiskOverviewData }) {
  const startingBalance = data.dailyDrawdown.startingBalance;
  const remaining = data.dailyDrawdown.remainingAmount;
  const consumed = data.dailyDrawdown.consumedDollars;
  const budget = consumed + remaining;
  const consumedPct = budget > 0 ? (consumed / budget) * 100 : 0;
  return (
    <Card variant="glass">
      <CardHeader>
        <CardTitle className="text-base">Day Capital</CardTitle>
        <CardDescription>
          Daily drawdown budget · live · resets at 00:00 broker time
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-baseline gap-2">
          <motion.span
            key={remaining}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="font-numeric text-3xl font-semibold tabular-nums text-foreground"
          >
            {formatCurrency(remaining, data.account?.currency ?? "USD")}
          </motion.span>
          <span className="text-xs text-muted-foreground">remaining</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800/60">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(100, consumedPct)}%` }}
            transition={{ duration: 0.5 }}
            className={cn(
              "h-full rounded-full",
              data.dailyDrawdown.severity === "safe" && "bg-success",
              data.dailyDrawdown.severity === "warning" && "bg-warning",
              data.dailyDrawdown.severity === "danger" && "bg-destructive",
              data.dailyDrawdown.severity === "breached" && "bg-zinc-900",
            )}
          />
        </div>
        <div className="flex items-center justify-between text-xs">
          <Badge
            variant={
              data.dailyDrawdown.severity === "breached"
                ? "destructive"
                : data.dailyDrawdown.severity === "danger"
                  ? "destructive"
                  : data.dailyDrawdown.severity === "warning"
                    ? "warning"
                    : "success"
            }
            size="sm"
          >
            {data.dailyDrawdown.severity}
          </Badge>
          <span className="text-muted-foreground">
            Budget {formatCurrency(budget, data.account?.currency ?? "USD")}
          </span>
        </div>
        <div className="rounded-md border border-white/[0.06] bg-zinc-950/40 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Open positions</span>
            <span className="font-numeric tabular-nums text-foreground">
              {data.openPositionCount}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-muted-foreground">Open risk</span>
            <span className="font-numeric tabular-nums text-foreground">
              {formatCurrency(data.openRiskAmount, data.account?.currency ?? "USD")}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-muted-foreground">Today P&amp;L</span>
            <span
              className={cn(
                "font-numeric tabular-nums",
                data.todayPnl >= 0 ? "text-success" : "text-destructive",
              )}
            >
              {formatCurrency(data.todayPnl, data.account?.currency ?? "USD")}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-muted-foreground">Starting balance</span>
            <span className="font-numeric tabular-nums text-foreground">
              {formatCurrency(startingBalance, data.account?.currency ?? "USD")}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface SimControlsProps {
  winRate: number;
  setWinRate: (n: number) => void;
  avgRR: number;
  setAvgRR: (n: number) => void;
  riskPct: number;
  setRiskPct: (n: number) => void;
  trades?: number;
  setTrades?: (n: number) => void;
  tradesLabel?: string;
}

function SimControls({
  winRate,
  setWinRate,
  avgRR,
  setAvgRR,
  riskPct,
  setRiskPct,
  trades,
  setTrades,
  tradesLabel,
}: SimControlsProps) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <SliderField
        label="Win rate"
        value={winRate}
        min={20}
        max={80}
        step={1}
        suffix="%"
        onChange={setWinRate}
      />
      <SliderField
        label="Avg R:R"
        value={avgRR}
        min={0.5}
        max={5}
        step={0.1}
        suffix="R"
        onChange={setAvgRR}
      />
      <SliderField
        label="Risk per trade"
        value={riskPct}
        min={0.25}
        max={5}
        step={0.25}
        suffix="%"
        onChange={setRiskPct}
      />
      {trades !== undefined && setTrades ? (
        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-wider text-muted-foreground">
            {tradesLabel ?? "Trades"}
          </Label>
          <Input
            type="number"
            min={50}
            max={5000}
            step={50}
            value={trades}
            onChange={(event) => setTrades(Math.max(50, Math.min(5000, Number(event.target.value) || 0)))}
          />
        </div>
      ) : null}
    </div>
  );
}

interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix: string;
  onChange: (n: number) => void;
}

function SliderField({ label, value, min, max, step, suffix, onChange }: SliderFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</Label>
        <span className="font-numeric text-sm font-semibold tabular-nums text-foreground">
          {value.toFixed(step >= 1 ? 0 : 2)}
          {suffix}
        </span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(next) => onChange(next[0] ?? min)}
      />
    </div>
  );
}

interface MonteCarloPreview {
  kind: "MONTE_CARLO_ROR";
  summary: {
    pathsRun: number;
    survivalProbability: number;
    ruinProbability: number;
    medianEndingBalance: number;
    meanEndingBalance: number;
    p5EndingBalance: number;
    p95EndingBalance: number;
    medianMaxDrawdownPct: number;
    analyticalRiskOfRuin: number;
  };
  finalBalanceDistribution: number[];
}

function MonteCarloSummary({ result, currency }: { result: MonteCarloPreview; currency: string }) {
  const { summary } = result;
  const survival = summary.survivalProbability;
  const tone =
    survival >= 0.85 ? "text-success" : survival >= 0.6 ? "text-warning" : "text-destructive";
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Survival" value={formatPercent(survival * 100)} toneClass={tone} />
        <Metric label="Median end" value={formatCurrency(summary.medianEndingBalance, currency)} />
        <Metric label="P5 → P95" value={`${formatCurrency(summary.p5EndingBalance, currency)} → ${formatCurrency(summary.p95EndingBalance, currency)}`} />
        <Metric label="Max DD (med)" value={formatPercent(summary.medianMaxDrawdownPct)} />
      </div>
      <div className="rounded-md border border-white/[0.06] bg-zinc-950/40 p-3 text-xs text-muted-foreground">
        Analytical risk of ruin: {formatPercent(summary.analyticalRiskOfRuin * 100)} ·{" "}
        {summary.pathsRun.toLocaleString()} paths simulated.
      </div>
      <DistributionChart distribution={result.finalBalanceDistribution} currency={currency} />
    </div>
  );
}

interface CompoundPreview {
  kind: "COMPOUND_PROJECTION";
  points: Array<{ month: number; expectedBalance: number; bestCase: number; worstCase: number; medianCase: number }>;
  finalExpected: number;
  finalBest: number;
  finalWorst: number;
  finalMedian: number;
  totalTrades: number;
  expectedRoiPct: number;
  expectedMonthlyReturnPct: number;
  growthMultiple: number;
}

function CompoundSummary({ result, currency }: { result: CompoundPreview; currency: string }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Final median" value={formatCurrency(result.finalMedian, currency)} />
        <Metric label="Best case" value={formatCurrency(result.finalBest, currency)} />
        <Metric label="Worst case" value={formatCurrency(result.finalWorst, currency)} />
        <Metric label="ROI" value={formatPercent(result.expectedRoiPct)} toneClass={result.expectedRoiPct >= 0 ? "text-success" : "text-destructive"} />
      </div>
      <div className="rounded-md border border-white/[0.06] bg-zinc-950/40 p-3 text-xs text-muted-foreground">
        Expected monthly return: {formatPercent(result.expectedMonthlyReturnPct)} · {result.totalTrades} trades projected · growth ×{formatNumber(result.growthMultiple, { maximumFractionDigits: 2 })}.
      </div>
      <CompoundChart points={result.points} currency={currency} />
    </div>
  );
}

function Metric({ label, value, toneClass }: { label: string; value: string; toneClass?: string }) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-zinc-950/40 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className={cn("mt-1 font-numeric text-base font-semibold tabular-nums", toneClass ?? "text-foreground")}>
        {value}
      </p>
    </div>
  );
}

function DistributionChart({ distribution, currency }: { distribution: number[]; currency: string }) {
  if (distribution.length === 0) return null;
  const bins = 30;
  const min = distribution[0] ?? 0;
  const max = distribution[distribution.length - 1] ?? 0;
  const range = max - min;
  const binSize = range > 0 ? range / bins : 1;
  const counts = new Array<number>(bins).fill(0);
  for (const value of distribution) {
    const idx = Math.min(bins - 1, Math.max(0, Math.floor((value - min) / binSize)));
    counts[idx] = (counts[idx] ?? 0) + 1;
  }
  const maxCount = Math.max(...counts, 1);
  const data = counts.map((count, idx) => ({
    label: formatCurrency(min + binSize * idx, currency),
    value: count / maxCount,
    count,
  }));
  return (
    <div className="rounded-md border border-white/[0.06] bg-zinc-950/40 p-3">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Final balance distribution
      </p>
      <div className="flex h-24 items-end gap-px">
        {data.map((bin) => (
          <div
            key={bin.label}
            title={`${bin.label} · ${bin.count} paths`}
            className="flex-1 rounded-sm bg-primary/40 transition-all hover:bg-primary/70"
            style={{ height: `${Math.max(2, bin.value * 100)}%` }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
        <span>{formatCurrency(min, currency)}</span>
        <span>{formatCurrency(max, currency)}</span>
      </div>
    </div>
  );
}

function CompoundChart({
  points,
  currency,
}: {
  points: CompoundPreview["points"];
  currency: string;
}) {
  if (points.length === 0) return null;
  const start = points[0]?.expectedBalance ?? 0;
  const data = points.map((p) => ({
    month: `M${p.month}`,
    best: p.bestCase,
    worst: p.worstCase,
    median: p.medianCase,
    expected: p.expectedBalance,
  }));

  return (
    <RechartsChart
      data={data}
      start={start}
      currency={currency}
    />
  );
}
