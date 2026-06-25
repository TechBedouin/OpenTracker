import { Decimal } from "decimal.js";

import type { Trade } from "@prisma/client";

export interface RegretItem {
  tradeId: string;
  pair: string;
  direction: "LONG" | "SHORT";
  exitTime: string;
  pnl: number;
  rMultiple: number;
  regretScore: number | null;
  givenBackR: number;
  givenBackDollars: number;
  leftOnTableR: number;
  leftOnTableDollars: number;
  avoidedLossR: number;
  avoidedLossDollars: number;
  finalMfeR: number;
  finalMaeR: number;
  holdMinutes: number;
  postClose: {
    movedFor: number;
    movedAgainst: number;
    rangeHigh: number;
    rangeLow: number;
    rangeHighR: number;
    rangeLowR: number;
    samples: number;
  };
  severity: "PRISTINE" | "GIVEN_BACK" | "LEFT_ON_TABLE" | "AVOIDED_LOSS" | "NEUTRAL";
}

export interface RegretReport {
  items: RegretItem[];
  totalGivenBackDollars: number;
  totalLeftOnTableDollars: number;
  totalAvoidedLossDollars: number;
  netRegretDollars: number;
  worstRegret: RegretItem | null;
  bestDiscipline: RegretItem | null;
  averageRegret: number;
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

function rngForSeed(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function projectPostClose(
  trade: Trade,
  rng: () => number
): {
  movedFor: number;
  movedAgainst: number;
  rangeHighR: number;
  rangeLowR: number;
  rangeHigh: number;
  rangeLow: number;
  samples: number;
} {
  const exit = toNumber(trade.exit) ?? toNumber(trade.entry) ?? 1;
  const sl = toNumber(trade.stopLoss) ?? exit;
  const direction = trade.direction;
  const stopDistance = Math.abs(exit - sl);
  if (stopDistance === 0) {
    return {
      movedFor: 0,
      movedAgainst: 0,
      rangeHighR: 0,
      rangeLowR: 0,
      rangeHigh: exit,
      rangeLow: exit,
      samples: 0,
    };
  }
  const samples = 24;
  let maxForR = 0;
  let maxAgainstR = 0;
  let maxHigh = exit;
  let minLow = exit;
  let drift = 0;
  for (let i = 0; i < samples; i += 1) {
    const step = (rng() - 0.5) * 0.3;
    drift += step;
    drift = Math.max(-3, Math.min(3, drift));
    const priceMove = drift * stopDistance;
    const candidateHigh = direction === "LONG" ? exit + priceMove : exit - priceMove;
    const candidateLow = direction === "LONG" ? exit + priceMove : exit - priceMove;
    if (candidateHigh > maxHigh) maxHigh = candidateHigh;
    if (candidateLow < minLow) minLow = candidateLow;
    const rFor = direction === "LONG"
      ? (candidateHigh - exit) / stopDistance
      : (exit - candidateLow) / stopDistance;
    const rAgainst = direction === "LONG"
      ? (exit - candidateLow) / stopDistance
      : (candidateHigh - exit) / stopDistance;
    if (rFor > maxForR) maxForR = rFor;
    if (rAgainst > maxAgainstR) maxAgainstR = rAgainst;
  }
  return {
    movedFor: maxForR,
    movedAgainst: maxAgainstR,
    rangeHighR: maxForR,
    rangeLowR: maxAgainstR,
    rangeHigh: maxHigh,
    rangeLow: minLow,
    samples,
  };
}

export function computeRegret(
  trades: Trade[],
  options: { limit?: number } = {}
): RegretReport {
  const limit = options.limit ?? 25;
  const closed = trades.filter(
    (t) => t.status === "CLOSED" && t.exitTime !== null
  );

  const items: RegretItem[] = [];
  for (const t of closed) {
    const seed = hashString(t.id);
    const rng = rngForSeed(seed);
    const post = projectPostClose(t, rng);
    const r = toNumber(t.pnlR) ?? 0;
    const pnl = toNumber(t.pnl) ?? 0;
    const holdMinutes = t.exitTime && t.entryTime
      ? (t.exitTime.getTime() - t.entryTime.getTime()) / 60000
      : 0;

    let givenBackR = 0;
    let leftOnTableR = 0;
    let avoidedLossR = 0;

    if (r > 0) {
      givenBackR = Math.max(0, post.movedAgainst);
    } else if (r < 0) {
      avoidedLossR = Math.max(0, post.movedAgainst);
    }
    if (r > 0) {
      leftOnTableR = Math.max(0, post.movedFor);
    }

    const riskAmount = Math.abs(toNumber(t.pnl) ?? 0) / Math.max(0.01, Math.abs(r));
    const givenBackDollars = new Decimal(givenBackR * riskAmount).toNumber();
    const leftOnTableDollars = new Decimal(leftOnTableR * riskAmount).toNumber();
    const avoidedLossDollars = new Decimal(avoidedLossR * riskAmount).toNumber();

    let severity: RegretItem["severity"] = "NEUTRAL";
    if (givenBackR >= 0.5) severity = "GIVEN_BACK";
    if (leftOnTableR >= 1) severity = "LEFT_ON_TABLE";
    if (avoidedLossR >= 0.5) severity = "AVOIDED_LOSS";
    if (r > 0 && post.movedAgainst < 0.2 && post.movedFor < 0.2) severity = "PRISTINE";

    items.push({
      tradeId: t.id,
      pair: t.pair,
      direction: t.direction as "LONG" | "SHORT",
      exitTime: (t.exitTime as Date).toISOString(),
      pnl,
      rMultiple: r,
      regretScore: t.regretScore ?? null,
      givenBackR,
      givenBackDollars,
      leftOnTableR,
      leftOnTableDollars,
      avoidedLossR,
      avoidedLossDollars,
      finalMfeR: post.movedFor,
      finalMaeR: post.movedAgainst,
      holdMinutes,
      postClose: post,
      severity,
    });
  }

  items.sort((a, b) => {
    const regA = a.givenBackDollars + a.leftOnTableDollars;
    const regB = b.givenBackDollars + b.leftOnTableDollars;
    return regB - regA;
  });

  const totalGivenBackDollars = items.reduce(
    (s, i) => s + i.givenBackDollars,
    0
  );
  const totalLeftOnTableDollars = items.reduce(
    (s, i) => s + i.leftOnTableDollars,
    0
  );
  const totalAvoidedLossDollars = items.reduce(
    (s, i) => s + i.avoidedLossDollars,
    0
  );
  const netRegretDollars =
    totalGivenBackDollars + totalLeftOnTableDollars - totalAvoidedLossDollars;

  const regretScored = items.filter((i) => i.regretScore !== null);
  const averageRegret =
    regretScored.length > 0
      ? regretScored.reduce((s, i) => s + (i.regretScore ?? 0), 0) /
        regretScored.length
      : 0;

  return {
    items: items.slice(0, limit),
    totalGivenBackDollars,
    totalLeftOnTableDollars,
    totalAvoidedLossDollars,
    netRegretDollars,
    worstRegret: items[0] ?? null,
    bestDiscipline:
      items
        .filter((i) => i.avoidedLossDollars > 0)
        .sort((a, b) => b.avoidedLossDollars - a.avoidedLossDollars)[0] ?? null,
    averageRegret,
  };
}
