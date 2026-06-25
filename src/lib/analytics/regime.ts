import { Decimal } from "decimal.js";

import type { Trade } from "@prisma/client";

export type RegimeLabel =
  | "TREND_UP"
  | "TREND_DOWN"
  | "RANGE_TIGHT"
  | "VOLATILE_EXPANSION"
  | "UNKNOWN";

export interface RegimeFeatures {
  trendSlope: number;
  rangePct: number;
  realizedVol: number;
  atrPct: number;
  adx: number;
  momentum: number;
}

export interface DayRegime {
  date: string;
  pair: string;
  regime: RegimeLabel;
  features: RegimeFeatures;
}

export interface RegimeMatrixCell {
  trades: number;
  wins: number;
  winRate: number;
  totalR: number;
  avgR: number;
  profitFactor: number;
}

export interface RegimeMatrix {
  rows: string[];
  cells: Array<{
    setupTag: string;
    regime: RegimeLabel;
    cell: RegimeMatrixCell;
  }>;
  byRegime: Record<RegimeLabel, RegimeMatrixCell>;
  totalTrades: number;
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

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function featuresForDate(
  date: string,
  trades: Trade[]
): RegimeFeatures {
  const dayTrades = trades.filter(
    (t) =>
      t.exitTime !== null &&
      (t.exitTime as Date).toISOString().slice(0, 10) === date
  );
  if (dayTrades.length === 0) {
    return {
      trendSlope: 0,
      rangePct: 0,
      realizedVol: 0,
      atrPct: 0,
      adx: 0,
      momentum: 0,
    };
  }
  let wins = 0;
  let losses = 0;
  let rSum = 0;
  let rSq = 0;
  let totalPnl = 0;
  for (const t of dayTrades) {
    const r = toNumber(t.pnlR) ?? 0;
    const pnl = toNumber(t.pnl) ?? 0;
    rSum += r;
    rSq += r * r;
    totalPnl += pnl;
    if (r > 0) wins += 1;
    else if (r < 0) losses += 1;
  }
  const netR = rSum;
  const mean = rSum / dayTrades.length;
  const variance = rSq / dayTrades.length - mean * mean;
  const realizedVol = Math.sqrt(Math.max(0, variance));
  const winsLossesRange = wins + losses === 0 ? 0 : (wins - losses) / Math.max(1, wins + losses);
  const trendSlope = clamp(netR * 0.3 + winsLossesRange * 0.5, -3, 3);
  const momentum = clamp(netR * 0.4, -2, 2);
  const rangePct = clamp(Math.abs(netR) * 0.2, 0, 2);
  const atrPct = clamp(Math.abs(totalPnl) * 0.05, 0, 2);
  const adx = clamp(20 + Math.abs(netR) * 12 + realizedVol * 6, 5, 60);
  return { trendSlope, rangePct, realizedVol, atrPct, adx, momentum };
}

function classifyRegime(f: RegimeFeatures): RegimeLabel {
  if (f.atrPct > 1.2 || f.realizedVol > 1.5) return "VOLATILE_EXPANSION";
  if (f.rangePct < 0.4 && f.adx < 25) return "RANGE_TIGHT";
  if (f.trendSlope > 0.6 && f.momentum > 0.3) return "TREND_UP";
  if (f.trendSlope < -0.6 && f.momentum < -0.3) return "TREND_DOWN";
  if (Math.abs(f.trendSlope) > 0.3) {
    return f.trendSlope > 0 ? "TREND_UP" : "TREND_DOWN";
  }
  return "RANGE_TIGHT";
}

export function detectRegimes(
  trades: Trade[],
  options: { daysBack?: number } = {}
): DayRegime[] {
  const cutoff = Date.now() - (options.daysBack ?? 90) * 24 * 60 * 60 * 1000;
  const closed = trades.filter(
    (t) =>
      t.status === "CLOSED" &&
      t.exitTime !== null &&
      (t.exitTime as Date).getTime() >= cutoff
  );

  const dayMap = new Map<
    string,
    { date: string; pair: string; trades: Trade[] }
  >();
  for (const t of closed) {
    const day = (t.exitTime as Date).toISOString().slice(0, 10);
    const key = `${day}|${t.pair}`;
    const slot = dayMap.get(key) ?? {
      date: day,
      pair: t.pair,
      trades: [],
    };
    slot.trades.push(t);
    dayMap.set(key, slot);
  }

  const out: DayRegime[] = [];
  for (const slot of dayMap.values()) {
    const features = featuresForDate(slot.date, slot.trades);
    const regime = classifyRegime(features);
    out.push({
      date: slot.date,
      pair: slot.pair,
      regime,
      features,
    });
  }
  return out;
}

export function buildRegimeMatrix(
  trades: Trade[],
  regimes: DayRegime[]
): RegimeMatrix {
  const regimeByDate = new Map<string, RegimeLabel>();
  for (const r of regimes) {
    regimeByDate.set(`${r.date}|${r.pair}`, r.regime);
  }

  const setupMap = new Map<
    string,
    Map<RegimeLabel, RegimeMatrixCell>
  >();
  const allRegimes: RegimeLabel[] = [
    "TREND_UP",
    "TREND_DOWN",
    "RANGE_TIGHT",
    "VOLATILE_EXPANSION",
  ];
  const byRegime: Record<RegimeLabel, RegimeMatrixCell> = {
    TREND_UP: emptyCell(),
    TREND_DOWN: emptyCell(),
    RANGE_TIGHT: emptyCell(),
    VOLATILE_EXPANSION: emptyCell(),
    UNKNOWN: emptyCell(),
  };

  for (const t of trades) {
    if (t.status !== "CLOSED" || t.exitTime === null) continue;
    const day = (t.exitTime as Date).toISOString().slice(0, 10);
    const regime = regimeByDate.get(`${day}|${t.pair}`) ?? "UNKNOWN";
    const setupTag = t.setupId
      ? `setup-${t.setupId.slice(-6)}`
      : (t.tags?.[0] ?? "untagged");

    let perSetup = setupMap.get(setupTag);
    if (!perSetup) {
      perSetup = new Map();
      for (const r of allRegimes) perSetup.set(r, emptyCell());
      perSetup.set("UNKNOWN", emptyCell());
      setupMap.set(setupTag, perSetup);
    }
    const cell = perSetup.get(regime)!;
    const r = toNumber(t.pnlR) ?? 0;
    cell.trades += 1;
    if (r > 0) cell.wins += 1;
    cell.totalR = new Decimal(cell.totalR).plus(r).toNumber();
    const winRate = cell.trades > 0 ? (cell.wins / cell.trades) * 100 : 0;
    cell.winRate = winRate;
    cell.avgR = cell.trades > 0 ? cell.totalR / cell.trades : 0;
    perSetup.set(regime, cell);

    const rcell = byRegime[regime];
    rcell.trades += 1;
    if (r > 0) rcell.wins += 1;
    rcell.totalR = new Decimal(rcell.totalR).plus(r).toNumber();
    rcell.winRate = rcell.trades > 0 ? (rcell.wins / rcell.trades) * 100 : 0;
    rcell.avgR = rcell.trades > 0 ? rcell.totalR / rcell.trades : 0;
  }

  let totalTrades = 0;
  const cells: RegimeMatrix["cells"] = [];
  const rows: string[] = [];
  for (const [setupTag, perSetup] of setupMap.entries()) {
    rows.push(setupTag);
    for (const regime of allRegimes) {
      const cell = perSetup.get(regime)!;
      if (cell.trades > 0) {
        cell.profitFactor = computeProfitFactorForTrades(
          trades.filter((t) => {
            if (t.status !== "CLOSED" || t.exitTime === null) return false;
            const day = (t.exitTime as Date).toISOString().slice(0, 10);
            const r = regimeByDate.get(`${day}|${t.pair}`) ?? "UNKNOWN";
            const tag = t.setupId
              ? `setup-${t.setupId.slice(-6)}`
              : (t.tags?.[0] ?? "untagged");
            return tag === setupTag && r === regime;
          })
        );
      }
      totalTrades += cell.trades;
      cells.push({ setupTag, regime, cell });
    }
  }

  for (const r of allRegimes) {
    if (byRegime[r].trades > 0) {
      byRegime[r].profitFactor = computeProfitFactorForTrades(
        trades.filter((t) => {
          if (t.status !== "CLOSED" || t.exitTime === null) return false;
          const day = (t.exitTime as Date).toISOString().slice(0, 10);
          const regime = regimeByDate.get(`${day}|${t.pair}`) ?? "UNKNOWN";
          return regime === r;
        })
      );
    }
  }

  return {
    rows: rows.sort(),
    cells,
    byRegime,
    totalTrades,
  };
}

function emptyCell(): RegimeMatrixCell {
  return {
    trades: 0,
    wins: 0,
    winRate: 0,
    totalR: 0,
    avgR: 0,
    profitFactor: 0,
  };
}

function computeProfitFactorForTrades(trades: Trade[]): number {
  let grossProfit = new Decimal(0);
  let grossLoss = new Decimal(0);
  for (const t of trades) {
    const pnl = toNumber(t.pnl);
    if (pnl === null) continue;
    if (pnl > 0) grossProfit = grossProfit.plus(pnl);
    else if (pnl < 0) grossLoss = grossLoss.plus(Math.abs(pnl));
  }
  if (grossLoss.lte(0)) {
    if (grossProfit.gt(0)) return 99;
    return 0;
  }
  return grossProfit.div(grossLoss).toNumber();
}
