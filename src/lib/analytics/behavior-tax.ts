import { Decimal } from "decimal.js";

import type { Trade } from "@prisma/client";
import type { BehavioralEvent } from "@prisma/client";

export interface BehaviorTaxBucket {
  type:
    | "REVENGE_TRADE"
    | "OVERTRADE"
    | "FOMO_ENTRY"
    | "HOPE_TRADE"
    | "REVENGE_AFTER_WIN"
    | "POST_LOSS_AGGRESSION"
    | "OTHER";
  label: string;
  count: number;
  totalCost: number;
  trades: string[];
}

export interface BehaviorTaxReport {
  totalCost: number;
  totalEvents: number;
  flaggedTradeCount: number;
  windowDays: number;
  buckets: BehaviorTaxBucket[];
  topOffenders: Array<{
    tradeId: string;
    type: string;
    severity: number;
    cost: number;
    explanation: string;
  }>;
  asPercentOfTotal: number;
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

const BUCKET_LABELS: Record<BehaviorTaxBucket["type"], string> = {
  REVENGE_TRADE: "Revenge trades",
  OVERTRADE: "Overtrading",
  FOMO_ENTRY: "FOMO entries",
  HOPE_TRADE: "Hope trades",
  REVENGE_AFTER_WIN: "Revenge after win",
  POST_LOSS_AGGRESSION: "Post-loss aggression",
  OTHER: "Other",
};

function classifyType(t: string): BehaviorTaxBucket["type"] {
  switch (t) {
    case "REVENGE_TRADE":
      return "REVENGE_TRADE";
    case "OVERTRADE":
      return "OVERTRADE";
    case "FOMO_ENTRY":
      return "FOMO_ENTRY";
    case "HOPE_TRADE":
      return "HOPE_TRADE";
    case "REVENGE_AFTER_WIN":
      return "REVENGE_AFTER_WIN";
    case "POST_LOSS_AGGRESSION":
      return "POST_LOSS_AGGRESSION";
    default:
      return "OTHER";
  }
}

export interface ComputeBehaviorTaxInput {
  events: Array<
    Pick<BehavioralEvent, "id" | "type" | "severity" | "costEst" | "explanation" | "tradeId" | "detectedAt">
  >;
  trades?: Trade[];
  windowDays: number;
  totalNetPnl: number;
}

export function computeBehaviorTax(
  input: ComputeBehaviorTaxInput
): BehaviorTaxReport {
  const { events, windowDays, totalNetPnl } = input;
  const cutoff = Date.now() - windowDays * 24 * 60 * 60 * 1000;

  const filtered = events.filter(
    (e) => e.detectedAt.getTime() >= cutoff
  );

  const bucketsMap = new Map<BehaviorTaxBucket["type"], BehaviorTaxBucket>();
  let totalCost = new Decimal(0);
  for (const e of filtered) {
    const t = classifyType(e.type);
    const cost = toNumber(e.costEst) ?? 0;
    const bucket = bucketsMap.get(t) ?? {
      type: t,
      label: BUCKET_LABELS[t],
      count: 0,
      totalCost: 0,
      trades: [],
    };
    bucket.count += 1;
    bucket.totalCost = new Decimal(bucket.totalCost).plus(cost).toNumber();
    if (e.tradeId) bucket.trades.push(e.tradeId);
    bucketsMap.set(t, bucket);
    totalCost = totalCost.plus(cost);
  }

  const buckets = Array.from(bucketsMap.values()).sort(
    (a, b) => b.totalCost - a.totalCost
  );

  const topOffenders = filtered
    .map((e) => ({
      tradeId: e.tradeId ?? "",
      type: e.type,
      severity: e.severity,
      cost: toNumber(e.costEst) ?? 0,
      explanation: e.explanation,
    }))
    .sort((a, b) => b.cost - a.cost)
    .slice(0, 8);

  const flaggedTradeIds = new Set<string>();
  for (const e of filtered) {
    if (e.tradeId) flaggedTradeIds.add(e.tradeId);
  }

  const asPercentOfTotal =
    totalNetPnl > 0
      ? (totalCost.toNumber() / totalNetPnl) * 100
      : 0;

  return {
    totalCost: totalCost.toNumber(),
    totalEvents: filtered.length,
    flaggedTradeCount: flaggedTradeIds.size,
    windowDays,
    buckets,
    topOffenders,
    asPercentOfTotal,
  };
}

export function detectBehaviorTaxFromTrades(
  trades: Trade[],
  windowDays: number = 30
): BehaviorTaxReport {
  const closed = [...trades]
    .filter((t) => t.status === "CLOSED" && t.exitTime !== null)
    .sort(
      (a, b) =>
        (a.exitTime as Date).getTime() - (b.exitTime as Date).getTime()
    );

  const cutoff = Date.now() - windowDays * 24 * 60 * 60 * 1000;
  const recentTrades = closed.filter(
    (t) => (t.exitTime as Date).getTime() >= cutoff
  );

  type InferredEvent = {
    id: string;
    type: BehaviorTaxBucket["type"];
    severity: number;
    costEst: number;
    explanation: string;
    tradeId: string;
    detectedAt: Date;
  };

  const inferred: InferredEvent[] = [];
  const sessionsToday = new Map<string, number>();
  let sessionStart = new Date(0);

  for (let i = 0; i < recentTrades.length; i += 1) {
    const trade = recentTrades[i]!;
    const pnl = toNumber(trade.pnl) ?? 0;
    const r = toNumber(trade.pnlR) ?? 0;
    const exit = trade.exitTime as Date;
    const mindState = trade.mindStatePre ?? 5;

    const dayKey = exit.toISOString().slice(0, 10);
    if (dayKey !== sessionStart.toISOString().slice(0, 10)) {
      sessionsToday.clear();
      sessionStart = exit;
    }
    sessionsToday.set(dayKey, (sessionsToday.get(dayKey) ?? 0) + 1);

    const isAplus = (trade.tags ?? []).some(
      (t) => t.toLowerCase() === "a+" || t.toLowerCase() === "aplus"
    );

    const priorLoss = i > 0 ? recentTrades[i - 1]! : null;
    if (
      priorLoss &&
      priorLoss.pair === trade.pair &&
      (toNumber(priorLoss.pnl) ?? 0) < 0 &&
      exit.getTime() - (priorLoss.exitTime as Date).getTime() < 30 * 60 * 1000 &&
      mindState <= 5 &&
      !isAplus
    ) {
      inferred.push({
        id: `inferred-revenge-${trade.id}`,
        type: "REVENGE_TRADE",
        severity: 4,
        costEst: Math.abs(pnl),
        explanation: `Opened ${trade.pair} within 30 minutes of a loss on the same pair with low mind state (${mindState}/10).`,
        tradeId: trade.id,
        detectedAt: exit,
      });
    }

    const isLosing = r < 0;
    const isLong = trade.direction === "LONG";

    if (
      isLosing &&
      Math.abs(r) >= 1.0 &&
      (trade.tags ?? []).some((t) => t.toLowerCase() === "hope")
    ) {
      inferred.push({
        id: `inferred-hope-${trade.id}`,
        type: "HOPE_TRADE",
        severity: 3,
        costEst: Math.abs(pnl),
        explanation: `Held a losing trade past plan; tagged "hope" with R=${r.toFixed(2)}.`,
        tradeId: trade.id,
        detectedAt: exit,
      });
    }

    const dayTrades = sessionsToday.get(dayKey) ?? 0;
    if (dayTrades > 5) {
      inferred.push({
        id: `inferred-overtrade-${trade.id}`,
        type: "OVERTRADE",
        severity: dayTrades > 8 ? 5 : 3,
        costEst: Math.max(0, pnl * 0.5),
        explanation: `${dayTrades} trades today; over-trading threshold breached.`,
        tradeId: trade.id,
        detectedAt: exit,
      });
    }

    if (trade.emotionEntry === "FOMO" || (trade.confidenceEntry ?? 5) <= 3) {
      inferred.push({
        id: `inferred-fomo-${trade.id}`,
        type: "FOMO_ENTRY",
        severity: 3,
        costEst: Math.max(0, pnl * 0.5),
        explanation: `FOMO entry detected (emotion=FOMO or confidence ${trade.confidenceEntry ?? "?"}/10).`,
        tradeId: trade.id,
        detectedAt: exit,
      });
    }

    void isLong;
  }

  const totalNetPnl = recentTrades.reduce(
    (acc, t) => acc.plus(toNumber(t.pnl) ?? 0),
    new Decimal(0)
  );

  const inferredAsEvents = inferred.map((e) => ({
    id: e.id,
    type: e.type as
      | "REVENGE_TRADE"
      | "OVERTRADE"
      | "FOMO_ENTRY"
      | "HOPE_TRADE"
      | "REVENGE_AFTER_WIN"
      | "POST_LOSS_AGGRESSION"
      | "FREQUENCY_CREEP"
      | "SESSION_DRIFT"
      | "SIZE_CREEP",
    severity: e.severity,
    costEst: e.costEst,
    explanation: e.explanation,
    tradeId: e.tradeId,
    detectedAt: e.detectedAt,
  })) as unknown as Array<
    Pick<BehavioralEvent, "id" | "type" | "severity" | "costEst" | "explanation" | "tradeId" | "detectedAt">
  >;

  return computeBehaviorTax({
    events: inferredAsEvents,
    windowDays,
    totalNetPnl: totalNetPnl.toNumber(),
  });
}
