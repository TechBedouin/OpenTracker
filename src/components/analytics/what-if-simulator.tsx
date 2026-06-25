"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Play, RotateCcw, Sparkles, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { AnimatedNumber } from "@/components/motion/counter";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";
import { PAIR_LABELS, SESSION_LABELS, pairEnum, sessionEnum } from "@/lib/validators/trade";
import type { WhatIfInput, WhatIfMode } from "@/lib/validators/analytics";
import type { WhatIfResult } from "@/lib/analytics/simulator";

type ModeOption = {
  value: WhatIfMode;
  label: string;
  description: string;
  icon: React.ReactNode;
};

const MODE_OPTIONS: ModeOption[] = [
  {
    value: "BASELINE",
    label: "Baseline",
    description: "Show the actual equity curve.",
    icon: <Play className="h-3.5 w-3.5" />,
  },
  {
    value: "REMOVE_WORST_N",
    label: "Remove worst N",
    description: "Drop the N worst trades from the curve.",
    icon: <Trash2 className="h-3.5 w-3.5" />,
  },
  {
    value: "SKIP_AFTER_LOSS",
    label: "Cooldown after loss",
    description: "Skip trades taken too soon after a loss.",
    icon: <RotateCcw className="h-3.5 w-3.5" />,
  },
  {
    value: "REDUCE_RISK_PCT",
    label: "Reduce risk",
    description: "Scale position size relative to baseline.",
    icon: <TrendingDown className="h-3.5 w-3.5" />,
  },
  {
    value: "CUT_WINNERS_AT_R",
    label: "Cut winners at R",
    description: "Cap winners at a target R-multiple.",
    icon: <Sparkles className="h-3.5 w-3.5" />,
  },
  {
    value: "ONLY_SESSION",
    label: "Only Session",
    description: "Only count trades from one session.",
    icon: <TrendingUp className="h-3.5 w-3.5" />,
  },
  {
    value: "ONLY_PAIR",
    label: "Only Pair",
    description: "Only count trades on one pair.",
    icon: <TrendingUp className="h-3.5 w-3.5" />,
  },
];

interface WhatIfSimulatorProps {
  currency: string;
  defaultStartingBalance: number;
  defaultAccountId?: string | null;
  defaultRangeDays: number;
}

interface ApiSuccess {
  result: WhatIfResult;
}

interface ApiError {
  error: string;
}

const PAIR_VALUES = pairEnum.options;
const SESSION_VALUES = sessionEnum.options;

export function WhatIfSimulator({
  currency,
  defaultStartingBalance,
  defaultAccountId,
  defaultRangeDays,
}: WhatIfSimulatorProps) {
  const [mode, setMode] = React.useState<WhatIfMode>("REMOVE_WORST_N");
  const [removeN, setRemoveN] = React.useState(5);
  const [riskPct, setRiskPct] = React.useState(0.5);
  const [cutAtR, setCutAtR] = React.useState(1);
  const [cooldownMinutes, setCooldownMinutes] = React.useState(30);
  const [pair, setPair] = React.useState<string>("XAUUSD");
  const [session, setSession] = React.useState<string>("NY");
  const [result, setResult] = React.useState<WhatIfResult | null>(null);

  const mutation = useMutation<ApiSuccess, Error, WhatIfInput>({
    mutationFn: async (payload) => {
      const response = await fetch("/api/analytics/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await response.json()) as ApiSuccess | ApiError;
      if (!response.ok || "error" in json) {
        throw new Error(("error" in json && json.error) || "Simulation failed");
      }
      return json;
    },
    onSuccess: (data) => {
      setResult(data.result);
      toast.success("Simulation complete");
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  function run() {
    const from = new Date(Date.now() - defaultRangeDays * 24 * 60 * 60 * 1000);
    const to = new Date();
    const payload: WhatIfInput = {
      mode,
      removeN,
      riskPct,
      cutAtR,
      pair: mode === "ONLY_PAIR" ? (pair as (typeof PAIR_VALUES)[number]) : undefined,
      session:
        mode === "ONLY_SESSION"
          ? (session as (typeof SESSION_VALUES)[number])
          : undefined,
      cooldownMinutes: mode === "SKIP_AFTER_LOSS" ? cooldownMinutes : 0,
      startingBalance: defaultStartingBalance,
      accountId: defaultAccountId ?? undefined,
      dateFrom: from,
      dateTo: to,
    };
    mutation.mutate(payload);
  }

  const chartData = React.useMemo(() => {
    if (!result) return [];
    const baselineMap = new Map<string, number>();
    for (const p of result.baselineCurve.points) {
      baselineMap.set(p.date, p.equity);
    }
    const simulatedMap = new Map<string, number>();
    for (const p of result.curve.points) {
      simulatedMap.set(p.date, p.equity);
    }
    const dates = new Set<string>([...baselineMap.keys(), ...simulatedMap.keys()]);
    const sorted = Array.from(dates).sort();
    let lastBaseline = result.baselineCurve.startingBalance;
    let lastSimulated = result.curve.startingBalance;
    return sorted.map((d) => {
      if (baselineMap.has(d)) lastBaseline = baselineMap.get(d)!;
      if (simulatedMap.has(d)) lastSimulated = simulatedMap.get(d)!;
      return {
        date: d,
        baseline: lastBaseline,
        simulated: lastSimulated,
        delta: lastSimulated - lastBaseline,
      };
    });
  }, [result]);

  return (
    <Card variant="glass">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>What-If Simulator</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Replay the equity curve under different rules. Counterfactual P&amp;L,
            drawdown, and trade count.
          </p>
        </div>
        <Badge variant="glass" size="sm">
          {defaultRangeDays} day window
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {MODE_OPTIONS.map((opt) => {
            const active = opt.value === mode;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setMode(opt.value)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-primary/40 bg-primary/15 text-primary"
                    : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"
                )}
                aria-pressed={active}
              >
                {opt.icon}
                {opt.label}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          {MODE_OPTIONS.find((m) => m.value === mode)?.description}
        </p>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {mode === "REMOVE_WORST_N" ? (
            <div className="space-y-1.5">
              <Label htmlFor="sim-remove-n" className="text-xs">
                Worst trades to remove
              </Label>
              <Input
                id="sim-remove-n"
                type="number"
                min={1}
                max={20}
                value={removeN}
                onChange={(e) => setRemoveN(Number(e.target.value) || 1)}
              />
            </div>
          ) : null}
          {mode === "REDUCE_RISK_PCT" ? (
            <div className="space-y-1.5">
              <Label htmlFor="sim-risk" className="text-xs">
                Risk per trade (%)
              </Label>
              <Input
                id="sim-risk"
                type="number"
                min={0.1}
                max={5}
                step={0.1}
                value={riskPct}
                onChange={(e) => setRiskPct(Number(e.target.value) || 0.5)}
              />
            </div>
          ) : null}
          {mode === "CUT_WINNERS_AT_R" ? (
            <div className="space-y-1.5">
              <Label htmlFor="sim-cut" className="text-xs">
                Cap winners at (R)
              </Label>
              <Input
                id="sim-cut"
                type="number"
                min={0.25}
                max={10}
                step={0.25}
                value={cutAtR}
                onChange={(e) => setCutAtR(Number(e.target.value) || 1)}
              />
            </div>
          ) : null}
          {mode === "SKIP_AFTER_LOSS" ? (
            <div className="space-y-1.5">
              <Label htmlFor="sim-cooldown" className="text-xs">
                Cooldown (minutes)
              </Label>
              <Input
                id="sim-cooldown"
                type="number"
                min={0}
                max={240}
                value={cooldownMinutes}
                onChange={(e) => setCooldownMinutes(Number(e.target.value) || 0)}
              />
            </div>
          ) : null}
          {mode === "ONLY_PAIR" ? (
            <div className="space-y-1.5">
              <Label htmlFor="sim-pair" className="text-xs">
                Pair
              </Label>
              <select
                id="sim-pair"
                value={pair}
                onChange={(e) => setPair(e.target.value)}
                className="h-10 w-full rounded-md border border-white/[0.06] bg-zinc-950/60 px-3 text-sm text-foreground"
              >
                {PAIR_VALUES.map((p) => (
                  <option key={p} value={p}>
                    {PAIR_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {mode === "ONLY_SESSION" ? (
            <div className="space-y-1.5">
              <Label htmlFor="sim-session" className="text-xs">
                Session
              </Label>
              <select
                id="sim-session"
                value={session}
                onChange={(e) => setSession(e.target.value)}
                className="h-10 w-full rounded-md border border-white/[0.06] bg-zinc-950/60 px-3 text-sm text-foreground"
              >
                {SESSION_VALUES.map((s) => (
                  <option key={s} value={s}>
                    {SESSION_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className="col-span-2 md:col-span-1 flex items-end">
            <Button
              type="button"
              onClick={run}
              disabled={mutation.isPending}
              className="w-full"
            >
              {mutation.isPending ? (
                "Simulating…"
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden />
                  Run
                </>
              )}
            </Button>
          </div>
        </div>

        {mutation.isPending ? (
          <Skeleton className="h-64 w-full" />
        ) : result ? (
          <ResultBlock
            result={result}
            currency={currency}
            chartData={chartData}
          />
        ) : (
          <div className="rounded-xl border border-dashed border-white/[0.08] bg-zinc-950/30 p-6 text-center text-xs text-muted-foreground">
            Pick a mode, set parameters, and run a simulation. The original
            curve stays in solid, the counterfactual in dashed.
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ResultBlock({
  result,
  currency,
  chartData,
}: {
  result: WhatIfResult;
  currency: string;
  chartData: Array<{ date: string; baseline: number; simulated: number; delta: number }>;
}) {
  const positive = result.deltaPnL >= 0;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          label="Original P&L"
          value={formatCurrency(result.originalPnL, currency)}
          subLabel={`DD ${result.originalDD.toFixed(1)}%`}
          tone="default"
        />
        <Stat
          label="Counterfactual P&L"
          value={formatCurrency(result.simulatedPnL, currency)}
          subLabel={`DD ${result.simulatedDD.toFixed(1)}%`}
          tone={result.simulatedPnL >= 0 ? "success" : "destructive"}
        />
        <Stat
          label="Δ P&L"
          value={`${positive ? "+" : ""}${formatCurrency(result.deltaPnL, currency)}`}
          subLabel={`Trades ${result.tradeCountSimulated}/${result.tradeCountOriginal}`}
          tone={positive ? "success" : "destructive"}
        />
        <Stat
          label="Ending balance"
          value={formatCurrency(result.simulatedEndingBalance, currency)}
          subLabel={`vs ${formatCurrency(result.originalEndingBalance, currency)}`}
          tone="info"
        />
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id="simGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="hsl(217 91% 60%)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="hsl(217 91% 60%)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="hsl(240 4% 16%)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={(v: string) => {
                const d = new Date(v);
                return d.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
              }}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: "hsl(240 5% 65%)" }}
              minTickGap={32}
            />
            <YAxis
              tickFormatter={(v: number) => `$${formatNumber(v / 1000, { maximumFractionDigits: 1 })}k`}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: "hsl(240 5% 65%)" }}
              width={56}
            />
            <Tooltip
              cursor={{ stroke: "hsl(240 4% 30%)" }}
              contentStyle={{
                backgroundColor: "hsl(240 6% 8%)",
                border: "1px solid hsl(240 4% 16%)",
                borderRadius: 8,
                fontSize: 12,
              }}
              formatter={(value: number, name: string) => [
                formatCurrency(value, currency),
                name === "baseline" ? "Original" : "Simulated",
              ]}
            />
            <Legend
              wrapperStyle={{ fontSize: 10, color: "hsl(240 5% 65%)" }}
              formatter={(value: string) => (value === "baseline" ? "Original" : "Simulated")}
            />
            <Area
              type="monotone"
              dataKey="simulated"
              stroke="hsl(217 91% 60%)"
              strokeWidth={2}
              fill="url(#simGradient)"
              fillOpacity={1}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="baseline"
              stroke="hsl(240 5% 65%)"
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={false}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {result.removedTrades.length > 0 ? (
        <div className="rounded-xl border border-white/[0.06] bg-zinc-950/40 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Trades removed ({result.removedTrades.length})
          </p>
          <div className="mt-2 space-y-1.5">
            {result.removedTrades.slice(0, 6).map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between text-xs"
              >
                <span className="text-muted-foreground">{r.reason}</span>
                <span className="font-numeric tabular-nums text-destructive">
                  {formatCurrency(r.pnl, currency)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      <div className="rounded-md border border-white/[0.06] bg-zinc-950/40 px-3 py-2 text-xs">
        <AnimatedNumber
          value={result.deltaPnL}
          format="currency"
          currency={currency}
          className={cn(
            "text-base font-semibold",
            positive ? "text-success" : "text-destructive"
          )}
        />
        <span className="ml-2 text-muted-foreground">
          net change vs your actual results in this window.
        </span>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  subLabel,
  tone,
}: {
  label: string;
  value: string;
  subLabel?: string;
  tone: "default" | "success" | "destructive" | "info";
}) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-zinc-950/40 p-3">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 font-numeric text-base font-semibold tabular-nums",
          tone === "success" && "text-success",
          tone === "destructive" && "text-destructive",
          tone === "info" && "text-info",
          tone === "default" && "text-foreground"
        )}
      >
        {value}
      </p>
      {subLabel ? (
        <p className="text-[10px] text-muted-foreground">{subLabel}</p>
      ) : null}
    </div>
  );
}
