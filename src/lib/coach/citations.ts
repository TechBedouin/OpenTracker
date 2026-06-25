import { prisma } from "@/lib/db";
import type { Citation } from "@/lib/validators/coach";

export interface TradeCompact {
  id: string;
  pair: string;
  direction: string;
  pnlR: number;
  pnl: number;
  entryTime: Date | string;
  exitTime?: Date | string | null;
  session: string | null;
  grade: string | null;
  emotionEntry: string | null;
  whyITookThis: string | null;
}

export function formatTradeCitation(t: TradeCompact): string {
  const r = t.pnlR;
  const sign = r >= 0 ? "+" : "";
  return `${t.pair} ${t.direction} ${sign}${r.toFixed(2)}R`;
}

export function buildTradeCitation(t: TradeCompact): Citation {
  return {
    type: "trade",
    id: t.id,
    label: formatTradeCitation(t),
    detail: new Date(t.entryTime).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    }),
    href: `/trades/${t.id}`,
  };
}

export async function findSimilarTrades(
  userId: string,
  criteria: {
    pair?: string;
    direction?: string;
    session?: string;
    setupId?: string;
    htfBias?: string;
    limit?: number;
  },
): Promise<TradeCompact[]> {
  const where: Record<string, unknown> = { userId, status: "CLOSED" };
  if (criteria.pair) where.pair = criteria.pair;
  if (criteria.direction) where.direction = criteria.direction;
  if (criteria.session) where.session = criteria.session;
  if (criteria.setupId) where.setupId = criteria.setupId;
  if (criteria.htfBias) where.htfBias = criteria.htfBias;
  const trades = await prisma.trade.findMany({
    where,
    orderBy: { entryTime: "desc" },
    take: criteria.limit ?? 10,
    select: {
      id: true,
      pair: true,
      direction: true,
      pnlR: true,
      pnl: true,
      entryTime: true,
      exitTime: true,
      session: true,
      grade: true,
      emotionEntry: true,
      whyITookThis: true,
    },
  });
  return trades.map((t) => ({
    id: t.id,
    pair: t.pair,
    direction: t.direction,
    pnlR: t.pnlR ? Number(t.pnlR.toString()) : 0,
    pnl: t.pnl ? Number(t.pnl.toString()) : 0,
    entryTime: t.entryTime,
    exitTime: t.exitTime,
    session: t.session,
    grade: t.grade,
    emotionEntry: t.emotionEntry,
    whyITookThis: t.whyITookThis,
  }));
}

export async function findTradesAfterLoss(
  userId: string,
  withinMinutes: number,
  limit = 20,
): Promise<Array<TradeCompact & { gapMinutes: number; previousPnlR: number }>> {
  const recent = await prisma.trade.findMany({
    where: { userId, status: "CLOSED" },
    orderBy: { entryTime: "desc" },
    take: 80,
    select: {
      id: true,
      pair: true,
      direction: true,
      pnlR: true,
      pnl: true,
      entryTime: true,
      exitTime: true,
      session: true,
      grade: true,
      emotionEntry: true,
      whyITookThis: true,
    },
  });
  const results: Array<TradeCompact & { gapMinutes: number; previousPnlR: number }> = [];
  for (let i = 0; i < recent.length - 1; i += 1) {
    const cur = recent[i];
    const prev = recent[i + 1];
    if (!cur || !prev) continue;
    const curPnl = cur.pnlR ? Number(cur.pnlR.toString()) : 0;
    const prevPnl = prev.pnlR ? Number(prev.pnlR.toString()) : 0;
    if (prevPnl < 0 && curPnl !== 0) {
      const prevExitMs = prev.exitTime ? prev.exitTime.getTime() : cur.entryTime.getTime();
      const gap = (cur.entryTime.getTime() - prevExitMs) / 60000;
      if (gap >= 0 && gap <= withinMinutes) {
        results.push({
          id: cur.id,
          pair: cur.pair,
          direction: cur.direction,
          pnlR: curPnl,
          pnl: cur.pnl ? Number(cur.pnl.toString()) : 0,
          entryTime: cur.entryTime,
          exitTime: cur.exitTime,
          session: cur.session,
          grade: cur.grade,
          emotionEntry: cur.emotionEntry,
          whyITookThis: cur.whyITookThis,
          gapMinutes: Math.round(gap),
          previousPnlR: prevPnl,
        });
      }
    }
  }
  return results.slice(0, limit);
}

export function citationsFromTrades(trades: TradeCompact[]): Citation[] {
  return trades.map(buildTradeCitation);
}

export function buildCitationId(t: TradeCompact): string {
  return `trade:${t.id}`;
}
