import { Decimal } from "decimal.js";

import type { Trade } from "@prisma/client";

export interface CsvExportTrade {
  id: string;
  pair: string;
  direction: "LONG" | "SHORT";
  accountId: string;
  accountName?: string;
  lotSize: Decimal;
  entry: Decimal;
  exit: Decimal | null;
  entryTime: Date;
  exitTime: Date | null;
  pnl: Decimal | null;
  pnlR: Decimal | null;
  pips: Decimal | null;
  riskAmount: Decimal | null;
  status: string;
  tags: string[];
}

const IRS_8949_HEADERS = [
  "Description",
  "Acquired",
  "Disposed",
  "Proceeds",
  "Cost or other basis",
  "Gain or loss",
  "Term",
  "Lot size",
  "Pair",
  "Direction",
  "Account",
  "R multiple",
  "Pips",
  "Risk amount",
  "Tags",
] as const;

function csvEscape(value: string): string {
  if (value.length === 0) return "";
  if (/["\n\r,]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function fmtDate(date: Date | null): string {
  if (!date) return "";
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function fmtDecimal(value: Decimal | null, fallback = ""): string {
  if (value === null) return fallback;
  return value.toDecimalPlaces(2).toString();
}

function classifyTerm(entry: Date, exit: Date | null): string {
  if (!exit) return "";
  const days = (exit.getTime() - entry.getTime()) / 86_400_000;
  if (days < 0) return "";
  return days >= 365 ? "LONG" : "SHORT";
}

export function exportTradesCSV(
  trades: CsvExportTrade[],
  options: { fifo?: boolean } = {}
): string {
  const ordered = options.fifo === false ? trades : [...trades];
  if (options.fifo !== false) {
    ordered.sort((a, b) => {
      const aTime = a.exitTime ?? a.entryTime;
      const bTime = b.exitTime ?? b.entryTime;
      return aTime.getTime() - bTime.getTime();
    });
  }

  const lines: string[] = [];
  lines.push(IRS_8949_HEADERS.map(csvEscape).join(","));

  for (const trade of ordered) {
    const proceeds = trade.exit
      ? trade.lotSize.mul(trade.exit)
      : new Decimal(0);
    const cost = trade.lotSize.mul(trade.entry);
    const gainLoss = trade.pnl ?? proceeds.minus(cost);
    const isClosed = trade.status === "CLOSED" && trade.exit !== null;

    const description = `${trade.pair} ${trade.direction.toLowerCase()} ${fmtDecimal(
      trade.lotSize
    )} lots`;

    const row = [
      description,
      fmtDate(trade.entryTime),
      fmtDate(trade.exitTime),
      isClosed ? fmtDecimal(proceeds) : "",
      fmtDecimal(cost),
      isClosed ? fmtDecimal(gainLoss) : "",
      isClosed ? classifyTerm(trade.entryTime, trade.exitTime) : "",
      fmtDecimal(trade.lotSize),
      trade.pair,
      trade.direction,
      trade.accountName ?? trade.accountId,
      isClosed ? fmtDecimal(trade.pnlR) : "",
      isClosed ? fmtDecimal(trade.pips) : "",
      fmtDecimal(trade.riskAmount),
      trade.tags.join("; "),
    ];

    lines.push(row.map((v) => csvEscape(String(v))).join(","));
  }

  const totalPnl = ordered.reduce(
    (acc, t) => acc.plus(t.pnl ?? 0),
    new Decimal(0)
  );
  const totalR = ordered.reduce(
    (acc, t) => acc.plus(t.pnlR ?? 0),
    new Decimal(0)
  );
  const closedCount = ordered.filter((t) => t.status === "CLOSED").length;

  lines.push("");
  lines.push(
    csvEscape(
      `Summary,${closedCount} closed trades,,${fmtDecimal(totalPnl)},,,`
    )
  );
  lines.push(csvEscape(`Total R,,,${fmtDecimal(totalR)}`));

  return lines.join("\n");
}

export function exportTradesCSVFromPrisma(
  trades: Trade[],
  accountNameMap: Record<string, string> = {}
): string {
  const mapped: CsvExportTrade[] = trades.map((t) => ({
    id: t.id,
    pair: t.pair,
    direction: t.direction,
    accountId: t.accountId,
    accountName: accountNameMap[t.accountId],
    lotSize: t.lotSize,
    entry: t.entry,
    exit: t.exit,
    entryTime: t.entryTime,
    exitTime: t.exitTime,
    pnl: t.pnl,
    pnlR: t.pnlR,
    pips: t.pips,
    riskAmount: t.riskAmount,
    status: t.status,
    tags: t.tags,
  }));
  return exportTradesCSV(mapped);
}

export function csvFilename(prefix = "opentracker-trades"): string {
  const stamp = new Date()
    .toISOString()
    .slice(0, 19)
    .replace(/[:T]/g, "-");
  return `${prefix}-${stamp}.csv`;
}
