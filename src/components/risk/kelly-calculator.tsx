"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Calculator } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn, formatPercent } from "@/lib/utils";
import { calculateKelly, type KellyResult } from "@/lib/risk/kelly";

export type { KellyResult };

export interface KellyCalculatorProps {
  winRate: number;
  avgWinR: number;
  avgLossR: number;
  onChange: (result: KellyResult) => void;
  className?: string;
  selectedFraction?: "full" | "half" | "quarter";
  onFractionChange?: (fraction: "full" | "half" | "quarter") => void;
  sampleSize?: number;
}

export function KellyCalculator({
  winRate,
  avgWinR,
  avgLossR,
  onChange,
  className,
  selectedFraction = "half",
  onFractionChange,
  sampleSize,
}: KellyCalculatorProps) {
  const [localWinRate, setLocalWinRate] = React.useState<number>(winRate);
  const [localAvgWin, setLocalAvgWin] = React.useState<number>(avgWinR);
  const [localAvgLoss, setLocalAvgLoss] = React.useState<number>(avgLossR);

  React.useEffect(() => {
    setLocalWinRate(winRate);
    setLocalAvgWin(avgWinR);
    setLocalAvgLoss(avgLossR);
  }, [winRate, avgWinR, avgLossR]);

  const result = React.useMemo(
    () => calculateKelly({ winRate: localWinRate, avgWinR: localAvgWin, avgLossR: localAvgLoss }),
    [localWinRate, localAvgWin, localAvgLoss],
  );

  React.useEffect(() => {
    onChange(result);
  }, [result, onChange]);

  return (
    <Card variant="glass" className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Calculator className="h-4 w-4 text-primary" aria-hidden />
              Kelly Sizing
            </CardTitle>
            <CardDescription>
              Optimal risk from your edge. Half-Kelly is the safe default.
            </CardDescription>
          </div>
          {sampleSize !== undefined ? (
            <Badge variant="glass" size="sm">
              {sampleSize} trades
            </Badge>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                Win rate
              </Label>
              <span className="font-numeric text-sm font-semibold tabular-nums text-foreground">
                {localWinRate.toFixed(1)}%
              </span>
            </div>
            <Slider
              value={[localWinRate]}
              min={0}
              max={100}
              step={0.5}
              onValueChange={(value) => setLocalWinRate(value[0] ?? 0)}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                Avg win (R)
              </Label>
              <span className="font-numeric text-sm font-semibold tabular-nums text-foreground">
                {localAvgWin.toFixed(2)}R
              </span>
            </div>
            <Slider
              value={[localAvgWin]}
              min={0}
              max={10}
              step={0.1}
              onValueChange={(value) => setLocalAvgWin(value[0] ?? 0)}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                Avg loss (R)
              </Label>
              <span className="font-numeric text-sm font-semibold tabular-nums text-foreground">
                {localAvgLoss.toFixed(2)}R
              </span>
            </div>
            <Slider
              value={[localAvgLoss]}
              min={0.1}
              max={10}
              step={0.1}
              onValueChange={(value) => setLocalAvgLoss(value[0] ?? 0.1)}
            />
          </div>
        </div>

        {!result.hasPositiveEdge ? (
          <Alert variant="destructive" hideIcon>
            <AlertTitle>No positive edge</AlertTitle>
            <AlertDescription>
              Kelly returns 0% at this win rate and R:R. Do not size.
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="grid grid-cols-3 gap-2">
          <KellyBox
            label="Full"
            fraction={result.full}
            active={selectedFraction === "full"}
            onClick={() => onFractionChange?.("full")}
            disabled={!result.hasPositiveEdge}
          />
          <KellyBox
            label="Half"
            fraction={result.half}
            active={selectedFraction === "half"}
            onClick={() => onFractionChange?.("half")}
            disabled={!result.hasPositiveEdge}
            emphasize
          />
          <KellyBox
            label="Quarter"
            fraction={result.quarter}
            active={selectedFraction === "quarter"}
            onClick={() => onFractionChange?.("quarter")}
            disabled={!result.hasPositiveEdge}
          />
        </div>

        <div className="rounded-md border border-white/[0.06] bg-zinc-900/40 px-3 py-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Edge (per trade)</span>
            <span
              className={cn(
                "font-numeric tabular-nums",
                result.edge > 0 ? "text-success" : "text-destructive",
              )}
            >
              {result.edge >= 0 ? "+" : ""}
              {result.edge.toFixed(3)}R
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-muted-foreground">Expected value</span>
            <span
              className={cn(
                "font-numeric tabular-nums",
                result.expectedValueR > 0 ? "text-success" : "text-destructive",
              )}
            >
              {result.expectedValueR >= 0 ? "+" : ""}
              {result.expectedValueR.toFixed(3)}R
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface KellyBoxProps {
  label: string;
  fraction: number;
  active: boolean;
  onClick: () => void;
  disabled: boolean;
  emphasize?: boolean;
}

function KellyBox({ label, fraction, active, onClick, disabled, emphasize }: KellyBoxProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "group relative flex flex-col items-center gap-1 rounded-lg border px-2 py-3 text-center transition-all",
        active
          ? "border-primary/40 bg-primary/15 text-primary"
          : "border-white/[0.06] bg-zinc-900/40 text-muted-foreground hover:border-white/15 hover:text-foreground",
        emphasize && !active && "border-primary/20",
        disabled && "cursor-not-allowed opacity-50 hover:border-white/[0.06] hover:text-muted-foreground",
      )}
    >
      <span className="text-[10px] font-semibold uppercase tracking-wider">{label}</span>
      <span className="font-numeric text-lg font-semibold tabular-nums text-foreground">
        {fraction === 0 ? "—" : formatPercent(fraction * 100, { maximumFractionDigits: 2 })}
      </span>
      {active ? (
        <motion.span
          layoutId="kelly-active"
          className="absolute -bottom-1 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-primary"
        />
      ) : null}
    </button>
  );
}
