"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Calculator, Coins, Percent, ShieldAlert, Target, TrendingUp } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { RiskInput } from "@/components/risk/risk-input";
import { PairPipDetail, PairSelector } from "@/components/risk/pair-selector";
import { RRVisualizer } from "@/components/risk/rr-visualizer";
import { cn, formatCurrency, formatNumber, formatPercent } from "@/lib/utils";
import {
  DEFAULT_SPREAD_BUFFER_PIPS,
  calculatePositionSize,
  type PositionSizeResult,
} from "@/lib/risk/position-size";
import {
  PAIR_DEFAULT_PRICES,
  PAIR_PRICE_PRECISION,
  type SupportedPair,
} from "@/lib/risk/currencies";

export interface PositionSizeCalculatorProps {
  accountBalance: number;
  accountCurrency: string;
  defaultRiskPct: number;
  maxRiskPct: number;
  preferredPair?: SupportedPair;
  onValidationRequest?: (
    payload: ValidationRequestPayload,
  ) => Promise<ValidationRequestResult | null> | ValidationRequestResult | null;
  className?: string;
}

export interface ValidationRequestPayload {
  pair: SupportedPair;
  entry: number;
  stopLoss: number;
  takeProfit: number | null;
  riskPct: number;
  result: PositionSizeResult;
}

export interface ValidationRequestResult {
  allowed: boolean;
  warnings: ReadonlyArray<{ code: string; message: string; severity: string }>;
  blocks: ReadonlyArray<{ code: string; message: string; severity: string }>;
  effectiveRiskPct: number;
  effectiveRiskAmount: number;
}

export function PositionSizeCalculator({
  accountBalance,
  accountCurrency,
  defaultRiskPct,
  maxRiskPct,
  preferredPair = "XAUUSD",
  onValidationRequest,
  className,
}: PositionSizeCalculatorProps) {
  const [pair, setPair] = React.useState<SupportedPair>(preferredPair);
  const [riskPct, setRiskPct] = React.useState<number>(defaultRiskPct);
  const [entry, setEntry] = React.useState<number>(
    PAIR_DEFAULT_PRICES[preferredPair] ?? PAIR_DEFAULT_PRICES.XAUUSD,
  );
  const [stopLoss, setStopLoss] = React.useState<number>(
    roundPrice((PAIR_DEFAULT_PRICES[preferredPair] ?? PAIR_DEFAULT_PRICES.XAUUSD) - 5, pair),
  );
  const [reward, setReward] = React.useState<number>(2);
  const [validation, setValidation] = React.useState<ValidationRequestResult | null>(null);
  const [validating, setValidating] = React.useState(false);
  const [validationError, setValidationError] = React.useState<string | null>(null);

  const pricePrecision = PAIR_PRICE_PRECISION[pair];

  React.useEffect(() => {
    const newEntry = PAIR_DEFAULT_PRICES[pair];
    setEntry(roundPrice(newEntry, pair));
    setStopLoss(roundPrice(newEntry - 5, pair));
  }, [pair]);

  const result = React.useMemo<PositionSizeResult | null>(() => {
    if (entry <= 0 || stopLoss <= 0 || entry === stopLoss) return null;
    try {
      return calculatePositionSize({
        accountBalance,
        riskPct,
        entry,
        stopLoss,
        pair,
        spreadBufferPips: DEFAULT_SPREAD_BUFFER_PIPS,
      });
    } catch {
      return null;
    }
  }, [accountBalance, riskPct, entry, stopLoss, pair]);

  const takeProfit = React.useMemo(() => {
    if (!result) return null;
    const distance = Math.abs(entry - stopLoss) * reward;
    return pair === "USDJPY" || pair === "GBPJPY" || pair === "EURJPY"
      ? direction(entry, stopLoss) === "long"
        ? entry + distance
        : entry - distance
      : direction(entry, stopLoss) === "long"
        ? entry + distance
        : entry - distance;
  }, [result, entry, stopLoss, reward, pair]);

  const riskDollars = result?.dollarRisk ?? 0;
  const rewardDollars = result ? riskDollars * reward : 0;
  const isOverCap = riskPct > maxRiskPct;

  const handleValidate = React.useCallback(async () => {
    if (!result || !onValidationRequest) return;
    setValidating(true);
    setValidationError(null);
    try {
      const response = await onValidationRequest({
        pair,
        entry,
        stopLoss,
        takeProfit,
        riskPct,
        result,
      });
      setValidation(response);
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : "Validation failed.");
    } finally {
      setValidating(false);
    }
  }, [onValidationRequest, result, pair, entry, stopLoss, takeProfit, riskPct]);

  return (
    <Card variant="glass" className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Calculator className="h-4 w-4 text-primary" aria-hidden />
              Position Size Calculator
            </CardTitle>
            <CardDescription>
              Account · risk % · entry · stop. Lot size computed in real time.
            </CardDescription>
          </div>
          <Badge variant={isOverCap ? "destructive" : "glass"} size="sm">
            {isOverCap ? "Over cap" : `Cap ${maxRiskPct.toFixed(1)}%`}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Account balance
            </Label>
            <div className="flex h-10 items-center rounded-md border border-white/[0.06] bg-zinc-900/40 px-3 text-sm text-foreground/90">
              <Coins className="mr-2 h-3.5 w-3.5 text-muted-foreground" aria-hidden />
              <span className="font-numeric tabular-nums">
                {formatCurrency(accountBalance, accountCurrency)}
              </span>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Pair
            </Label>
            <PairSelector value={pair} onValueChange={setPair} />
          </div>
        </div>
        <PairPipDetail pair={pair} />

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Risk percent
            </Label>
            <span className="font-numeric text-sm font-semibold tabular-nums text-foreground">
              {riskPct.toFixed(2)}%
            </span>
          </div>
          <Slider
            value={[riskPct]}
            min={0.1}
            max={Math.max(maxRiskPct * 1.5, 5)}
            step={0.05}
            onValueChange={(value) => setRiskPct(value[0] ?? 0)}
          />
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
            <span>0.1%</span>
            <span>default {defaultRiskPct.toFixed(2)}%</span>
            <span>cap {maxRiskPct.toFixed(2)}%</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <RiskInput
            label="Entry"
            value={entry}
            onValueChange={(value) => setEntry(value)}
            hint={`${pricePrecision} decimals for ${pair}`}
            unit="price"
            startIcon={<Target className="h-3 w-3" aria-hidden />}
          />
          <RiskInput
            label="Stop loss"
            value={stopLoss}
            onValueChange={(value) => setStopLoss(value)}
            hint={`${Math.abs(entry - stopLoss).toFixed(pricePrecision)} away`}
            unit="price"
            startIcon={<ShieldAlert className="h-3 w-3" aria-hidden />}
            error={
              entry === stopLoss ? "Entry and stop must differ" : undefined
            }
          />
        </div>

        {result ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <ResultBox
              icon={<Calculator className="h-3.5 w-3.5" aria-hidden />}
              label="Lot size"
              value={result.lotSize.toFixed(2)}
              tone="primary"
              suffix="lots"
            />
            <ResultBox
              icon={<Coins className="h-3.5 w-3.5" aria-hidden />}
              label="Dollar risk"
              value={formatCurrency(result.dollarRisk, accountCurrency)}
              tone="destructive"
            />
            <ResultBox
              icon={<Percent className="h-3.5 w-3.5" aria-hidden />}
              label="SL (with buffer)"
              value={`${result.effectiveStopLossPips.toFixed(1)} p`}
              tone="info"
              hint={`+${result.spreadBufferPips.toFixed(1)} pip buffer`}
            />
            <ResultBox
              icon={<TrendingUp className="h-3.5 w-3.5" aria-hidden />}
              label="Pip / lot"
              value={formatCurrency(result.pipValuePerLot, accountCurrency)}
              tone="success"
            />
          </div>
        ) : null}

        {result ? (
          <RRVisualizer
            risk={Math.abs(entry - stopLoss)}
            reward={reward}
            onRewardChange={setReward}
            onRewardCommit={setReward}
            entryPrice={entry}
            stopLoss={stopLoss}
            direction={direction(entry, stopLoss) === "long" ? "LONG" : "SHORT"}
            lotSize={result.lotSize}
            pipValuePerLot={result.pipValuePerLot}
            dollarRisk={result.dollarRisk}
          />
        ) : null}

        {result ? (
          <div className="rounded-lg border border-white/[0.06] bg-zinc-950/40 p-3 text-xs text-muted-foreground">
            <p>
              For{" "}
              <span className="font-medium text-foreground">
                {riskPct.toFixed(2)}% risk
              </span>{" "}
              on{" "}
              <span className="font-medium text-foreground">
                {formatCurrency(accountBalance, accountCurrency)}
              </span>{" "}
              with a {result.stopLossPips.toFixed(1)}-pip SL on{" "}
              <span className="font-medium text-foreground">{pair}</span>, use{" "}
              <span className="font-numeric font-semibold text-primary">
                {result.lotSize.toFixed(2)} lots
              </span>
              . Dollar risk:{" "}
              <span className="font-numeric font-semibold text-destructive">
                {formatCurrency(result.dollarRisk, accountCurrency)}
              </span>
              . Reward {reward.toFixed(2)}R:{" "}
              <span className="font-numeric font-semibold text-success">
                {formatCurrency(rewardDollars, accountCurrency)}
              </span>
              .
            </p>
          </div>
        ) : null}

        {validation ? <ValidationAlert validation={validation} /> : null}
        {validationError ? (
          <Alert variant="destructive" hideIcon>
            <AlertTitle>Validation error</AlertTitle>
            <AlertDescription>{validationError}</AlertDescription>
          </Alert>
        ) : null}

        {onValidationRequest ? (
          <Button
            type="button"
            variant={validation?.allowed === false ? "destructive" : "default"}
            disabled={!result || validating}
            onClick={handleValidate}
            className="w-full"
          >
            {validating ? "Validating…" : validation?.allowed === false ? "Validation blocked" : "Run pre-trade validation"}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

interface ResultBoxProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: "primary" | "destructive" | "info" | "success";
  suffix?: string;
  hint?: string;
}

function ResultBox({ icon, label, value, tone, suffix, hint }: ResultBoxProps) {
  const toneClass = {
    primary: "text-primary",
    destructive: "text-destructive",
    info: "text-info",
    success: "text-success",
  }[tone];
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="rounded-lg border border-white/[0.06] bg-zinc-950/40 px-3 py-2.5"
    >
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        <span className={toneClass}>{icon}</span>
        {label}
      </div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className={cn("font-numeric text-lg font-semibold tabular-nums text-foreground")}>
          {value}
        </span>
        {suffix ? (
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {suffix}
          </span>
        ) : null}
      </div>
      {hint ? <p className="mt-0.5 text-[10px] text-muted-foreground">{hint}</p> : null}
    </motion.div>
  );
}

function ValidationAlert({ validation }: { validation: ValidationRequestResult }) {
  if (validation.allowed && validation.warnings.length === 0) {
    return (
      <Alert variant="success" hideIcon>
        <AlertTitle>All checks passed</AlertTitle>
        <AlertDescription>
          Effective risk {formatPercent(validation.effectiveRiskPct)} · ${formatNumber(validation.effectiveRiskAmount)} on the line.
        </AlertDescription>
      </Alert>
    );
  }
  if (validation.allowed) {
    return (
      <Alert variant="warning" hideIcon>
        <AlertTitle>Approved with cautions</AlertTitle>
        <AlertDescription>
          <ul className="mt-1 space-y-0.5">
            {validation.warnings.map((w) => (
              <li key={w.code}>• {w.message}</li>
            ))}
          </ul>
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert variant="destructive" hideIcon>
      <AlertTitle>Trade blocked</AlertTitle>
      <AlertDescription>
        <ul className="mt-1 space-y-0.5">
          {validation.blocks.map((b) => (
            <li key={b.code}>• {b.message}</li>
          ))}
          {validation.warnings.map((w) => (
            <li key={w.code} className="text-muted-foreground">⚠ {w.message}</li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}

function direction(entry: number, sl: number): "long" | "short" {
  return sl < entry ? "long" : "short";
}

function roundPrice(value: number, pair: SupportedPair): number {
  const precision = PAIR_PRICE_PRECISION[pair];
  const factor = Math.pow(10, precision);
  return Math.round(value * factor) / factor;
}
