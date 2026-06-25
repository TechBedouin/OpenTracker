import { Decimal } from "decimal.js";

import type { Trade } from "@prisma/client";

import { buildEquityCurve, type EquityCurve } from "@/lib/analytics/equity-curve";
import { calculateMaxDrawdown } from "@/lib/analytics/kpis";

export type WhatIfMode =
  | "REMOVE_WORST_N"
  | "SKIP_AFTER_LOSS"
  | "REDUCE_RISK_PCT"
  | "CUT_WINNERS_AT_R"
  | "ONLY_SESSION"
  | "ONLY_PAIR"
  | "BASELINE";

export interface WhatIfInput {
  mode: WhatIfMode;
  removeN: number;
  riskPct: number;
  cutAtR: number;
  pair?: string;
  session?: string;
  cooldownMinutes: number;
  startingBalance: number;
  trades: Trade[];
}

export interface WhatIfResult {
  mode: WhatIfMode;
  originalPnL: number;
  simulatedPnL: number;
  deltaPnL: number;
  originalDD: number;
  simulatedDD: number;
  originalEndingBalance: number;
  simulatedEndingBalance: number;
  tradeCountOriginal: number;
  tradeCountSimulated: number;
  curve: EquityCurve;
  baselineCurve: EquityCurve;
  removedTrades: Array<{ id: string; reason: string; pnl: number }>;
  keptTrades: Array<{ id: string; pnl: number; simulatedPnl: number }>;
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  if (typeof (value as { toNumber?: () => number }).toNumber === "function") {
    return (value as { toNumber: () => number }).toNumber();
  }
  return null;
}

function adjustedTrades(
  trades: Trade[],
  mode: WhatIfMode,
  input: {
    removeN: number;
    riskPct: number;
    cutAtR: number;
    pair?: string;
    session?: string;
    cooldownMinutes: number;
  }
): { kept: Trade[]; removed: Array<{ id: string; reason: string; pnl: number }> } {
  const sorted = [...trades]
    .filter((t) => t.exitTime !== null)
    .sort(
      (a, b) =>
        (a.exitTime as Date).getTime() - (b.exitTime as Date).getTime()
    );
  const removed: Array<{ id: string; reason: string; pnl: number }> = [];
  const keepFlags: boolean[] = new Array(sorted.length).fill(true);

  if (mode === "REMOVE_WORST_N") {
    const withPnl = sorted
      .map((t, idx) => ({ idx, pnl: toNumber(t.pnl) ?? 0 }))
      .sort((a, b) => a.pnl - b.pnl);
    const n = Math.min(input.removeN, withPnl.length);
    for (let i = 0; i < n; i += 1) {
      const target = withPnl[i]!;
      keepFlags[target.idx] = false;
      const t = sorted[target.idx]!;
      removed.push({ id: t.id, reason: "Worst trade", pnl: target.pnl });
    }
  }

  if (mode === "SKIP_AFTER_LOSS" && input.cooldownMinutes > 0) {
    const cooldownMs = input.cooldownMinutes * 60 * 1000;
    for (let i = 1; i < sorted.length; i += 1) {
      const prev = sorted[i - 1]!;
      const cur = sorted[i]!;
      const prevPnl = toNumber(prev.pnl) ?? 0;
      if (prevPnl >= 0) continue;
      const gap =
        (cur.exitTime as Date).getTime() -
        (prev.exitTime as Date).getTime();
      if (gap < cooldownMs) {
        keepFlags[i] = false;
        removed.push({
          id: cur.id,
          reason: `Within ${input.cooldownMinutes}m of previous loss`,
          pnl: toNumber(cur.pnl) ?? 0,
        });
      }
    }
  }

  if (mode === "ONLY_SESSION" && input.session) {
    for (let i = 0; i < sorted.length; i += 1) {
      const t = sorted[i]!;
      if (t.session !== input.session) {
        keepFlags[i] = false;
        removed.push({
          id: t.id,
          reason: `Outside session ${input.session}`,
          pnl: toNumber(t.pnl) ?? 0,
        });
      }
    }
  }

  if (mode === "ONLY_PAIR" && input.pair) {
    for (let i = 0; i < sorted.length; i += 1) {
      const t = sorted[i]!;
      if (t.pair !== input.pair) {
        keepFlags[i] = false;
        removed.push({
          id: t.id,
          reason: `Not ${input.pair}`,
          pnl: toNumber(t.pnl) ?? 0,
        });
      }
    }
  }

  const kept: Trade[] = [];
  for (let i = 0; i < sorted.length; i += 1) {
    if (keepFlags[i]) kept.push(sorted[i]!);
  }
  return { kept, removed };
}

function applyPerTradeTransform(
  trades: Trade[],
  mode: WhatIfMode,
  input: { riskPct: number; cutAtR: number }
): Trade[] {
  if (mode === "REDUCE_RISK_PCT" || mode === "CUT_WINNERS_AT_R") {
    const baseRisk = 1;
    const scale = mode === "REDUCE_RISK_PCT" ? input.riskPct / baseRisk : 1;
    const cutAtR = input.cutAtR;
    return trades.map((t) => {
      const r = toNumber(t.pnlR) ?? 0;
      const pnl = toNumber(t.pnl) ?? 0;
      let newR = r * scale;
      if (mode === "CUT_WINNERS_AT_R" && r > 0) {
        newR = Math.min(r, cutAtR);
      }
      const pnlScale = new Decimal(pnl).isZero()
        ? scale
        : new Decimal(newR).div(r === 0 ? 1 : r).toNumber();
      return {
        ...t,
        pnl: new Decimal(pnl).mul(pnlScale).toDecimalPlaces(2).toNumber(),
        pnlR: new Decimal(newR).toDecimalPlaces(2).toNumber(),
      } as unknown as Trade;
    });
  }
  return trades;
}

export function runWhatIf(input: WhatIfInput): WhatIfResult {
  const baselineCurve = buildEquityCurve(input.trades, {
    startingBalance: input.startingBalance,
  });

  let simulatedTrades = input.trades;
  let removed: Array<{ id: string; reason: string; pnl: number }> = [];
  if (
    input.mode === "REMOVE_WORST_N" ||
    input.mode === "SKIP_AFTER_LOSS" ||
    input.mode === "ONLY_SESSION" ||
    input.mode === "ONLY_PAIR"
  ) {
    const result = adjustedTrades(input.trades, input.mode, {
      removeN: input.removeN,
      riskPct: input.riskPct,
      cutAtR: input.cutAtR,
      pair: input.pair,
      session: input.session,
      cooldownMinutes: input.cooldownMinutes,
    });
    simulatedTrades = result.kept;
    removed = result.removed;
  }

  simulatedTrades = applyPerTradeTransform(simulatedTrades, input.mode, {
    riskPct: input.riskPct,
    cutAtR: input.cutAtR,
  });

  const simulatedCurve = buildEquityCurve(simulatedTrades, {
    startingBalance: input.startingBalance,
  });

  const originalDD = baselineCurve.maxDrawdownPct;
  const simulatedDD = simulatedCurve.maxDrawdownPct;
  const originalPnL = baselineCurve.totalPnl;
  const simulatedPnL = simulatedCurve.totalPnl;
  const deltaPnL = new Decimal(simulatedPnL).minus(originalPnL).toNumber();

  const keptTrades = simulatedTrades.map((t) => ({
    id: t.id,
    pnl: toNumber(t.pnl) ?? 0,
    simulatedPnl: toNumber(t.pnl) ?? 0,
  }));

  return {
    mode: input.mode,
    originalPnL,
    simulatedPnL,
    deltaPnL,
    originalDD,
    simulatedDD,
    originalEndingBalance: baselineCurve.endingBalance,
    simulatedEndingBalance: simulatedCurve.endingBalance,
    tradeCountOriginal: baselineCurve.points.length,
    tradeCountSimulated: simulatedCurve.points.length,
    curve: simulatedCurve,
    baselineCurve,
    removedTrades: removed,
    keptTrades,
  };
}

export function buildComparisonSeries(
  baseline: EquityCurve,
  simulated: EquityCurve
): Array<{
  date: string;
  baseline: number;
  simulated: number;
  delta: number;
}> {
  const baselineMap = new Map<string, number>();
  const simulatedMap = new Map<string, number>();
  for (const p of baseline.points) {
    baselineMap.set(p.date, p.equity);
  }
  for (const p of simulated.points) {
    simulatedMap.set(p.date, p.equity);
  }
  const dates = new Set<string>([...baselineMap.keys(), ...simulatedMap.keys()]);
  const sorted = Array.from(dates).sort();
  let lastBaseline = baseline.startingBalance;
  let lastSimulated = simulated.startingBalance;
  const out: Array<{ date: string; baseline: number; simulated: number; delta: number }> = [];
  for (const date of sorted) {
    if (baselineMap.has(date)) lastBaseline = baselineMap.get(date)!;
    if (simulatedMap.has(date)) lastSimulated = simulatedMap.get(date)!;
    out.push({
      date,
      baseline: lastBaseline,
      simulated: lastSimulated,
      delta: lastSimulated - lastBaseline,
    });
  }
  return out;
}

void calculateMaxDrawdown;
