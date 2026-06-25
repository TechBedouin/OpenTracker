import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { accountUpdateRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { parseBrokerCSVString } from "@/lib/csv/parse-broker-csv";
import { csvImportSchema } from "@/lib/validators/account";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAIR_MAP: Record<string, Prisma.EnumPairFilter> = {
  XAUUSD: { equals: "XAUUSD" },
  XAUUSD_: { equals: "XAUUSD" },
  EURUSD: { equals: "EURUSD" },
  GBPUSD: { equals: "GBPUSD" },
  USDJPY: { equals: "USDJPY" },
  AUDUSD: { equals: "AUDUSD" },
  USDCAD: { equals: "USDCAD" },
  NZDUSD: { equals: "NZDUSD" },
  EURJPY: { equals: "EURJPY" },
  GBPJPY: { equals: "GBPJPY" },
  GOLD: { equals: "XAUUSD" },
  GOLDUSD: { equals: "XAUUSD" },
};

function normalizePair(raw: string): Prisma.TradeCreateInput["pair"] {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const direct = PAIR_MAP[clean];
  if (direct) return direct.equals ?? "OTHER";
  return "OTHER";
}

function parseTimestamp(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const isoMatch = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.exec(trimmed);
  if (isoMatch) {
    const d = new Date(trimmed.replace(" ", "T"));
    if (!Number.isNaN(d.getTime())) return d;
  }
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parseDecimal(raw: string | null | undefined): Prisma.Decimal | null {
  if (raw === null || raw === undefined) return null;
  const cleaned = raw.toString().replace(/[,\s]/g, "").replace(/[^\d.\-]/g, "");
  if (!cleaned || cleaned === "-") return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return null;
  return new Prisma.Decimal(n.toFixed(8));
}

function parseLotSize(raw: string | null | undefined): Prisma.Decimal {
  const parsed = parseDecimal(raw);
  if (!parsed) return new Prisma.Decimal("0.01");
  if (parsed.lessThan(new Prisma.Decimal("0.01"))) {
    return new Prisma.Decimal("0.01");
  }
  return parsed;
}

function parsePnl(raw: string | null | undefined): Prisma.Decimal | null {
  return parseDecimal(raw);
}

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const identifier = getClientIdentifier(request.headers);
  const limit = await accountUpdateRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many operations. Slow down." },
      { status: 429 }
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = csvImportSchema.safeParse({ ...json, accountId: params.id });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid import payload.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const account = await prisma.account.findFirst({
    where: { id: params.id, userId: session.user.id },
    select: { id: true, currency: true },
  });
  if (!account) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }

  const fileName = parsed.data.fileName ?? "import.csv";
  const firstRow = parsed.data.rows[0];
  const headers = firstRow
    ? parsed.data.columnMapping
      ? Object.values(parsed.data.columnMapping).filter((v): v is string => Boolean(v))
      : Object.keys(firstRow)
    : [];
  const seen = new Set<string>();
  const orderedHeaders: string[] = [];
  for (const h of headers) {
    if (seen.has(h)) continue;
    seen.add(h);
    orderedHeaders.push(h);
  }
  const lines: string[] = [];
  if (orderedHeaders.length > 0) {
    lines.push(orderedHeaders.join(","));
  }
  for (const row of parsed.data.rows) {
    lines.push(
      orderedHeaders
        .map((h) => {
          const v = row[h] ?? "";
          if (v.includes(",") || v.includes("\"") || v.includes("\n")) {
            return `"${v.replace(/"/g, '""')}"`;
          }
          return v;
        })
        .join(",")
    );
  }
  const csvText = lines.join("\n");

  const result = parseBrokerCSVString(csvText, {
    columnMapping: parsed.data.columnMapping,
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.message, errors: result.errors },
      { status: 400 }
    );
  }

  const tradeImport = await prisma.tradeImport.create({
    data: {
      accountId: account.id,
      source: "CSV",
      fileName,
      status: "PARSING",
      totalRows: result.parsedTrades.length,
    },
  });

  let imported = 0;
  let skipped = 0;
  const errors: Array<{ row: number; message: string }> = [...result.errors];

  for (const trade of result.parsedTrades) {
    try {
      const entryTime = parseTimestamp(trade.openTime);
      if (!entryTime) {
        skipped += 1;
        errors.push({ row: trade.rowIndex, message: "Invalid open time" });
        continue;
      }
      const exitTime = parseTimestamp(trade.closeTime);
      const entry = parseDecimal(trade.entryPrice);
      if (!entry) {
        skipped += 1;
        errors.push({ row: trade.rowIndex, message: "Invalid entry price" });
        continue;
      }
      const exit = parseDecimal(trade.exitPrice);
      const lotSize = parseLotSize(trade.size);
      const pnl = parsePnl(trade.pnl);
      const stopLoss = entry.minus(new Prisma.Decimal("0.005")).toDecimalPlaces(8);
      const riskAmount = new Prisma.Decimal("0.5").mul(entry);
      const riskPct = new Prisma.Decimal("0.5");

      const status = exitTime && pnl !== null ? "CLOSED" : "OPEN";
      const direction = trade.side === "BUY" ? "LONG" : "SHORT";

      await prisma.trade.create({
        data: {
          userId: session.user.id,
          accountId: account.id,
          pair: normalizePair(trade.symbol),
          direction,
          session: "OTHER",
          status,
          entry,
          entryTime,
          exit: exit ?? null,
          exitTime: exitTime,
          stopLoss,
          takeProfit: null,
          lotSize,
          riskPct,
          riskAmount,
          rrPlanned: new Prisma.Decimal("2.0"),
          pnl: pnl,
          htfBias: direction === "LONG" ? "BULLISH" : "BEARISH",
          ltfSetup: [],
          whyITookThis: `Imported from ${fileName}`,
          confidenceEntry: 50,
          emotionEntry: "NEUTRAL",
        },
      });
      imported += 1;
    } catch (err) {
      skipped += 1;
      const message = err instanceof Error ? err.message : "Failed to insert trade";
      errors.push({ row: trade.rowIndex, message });
    }
  }

  await prisma.tradeImport.update({
    where: { id: tradeImport.id },
    data: {
      status: errors.length > 0 && imported === 0 ? "FAILED" : "COMMITTED",
      importedRows: imported,
      skippedRows: skipped,
      errors: errors.length > 0 ? (errors as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
      completedAt: new Date(),
    },
  });

  await prisma.account.update({
    where: { id: account.id },
    data: { lastSyncAt: new Date(), syncStatus: "OK" },
  });

  await prisma.syncLog.create({
    data: {
      accountId: account.id,
      type: "TRADES",
      status: imported > 0 ? (skipped > 0 ? "PARTIAL" : "SUCCESS") : "FAILURE",
      message: `Imported ${imported} trades from ${fileName}`,
      itemsCount: imported,
      duration: 0,
    },
  });

  return NextResponse.json({
    imported,
    skipped,
    totalRows: result.parsedTrades.length,
    tradeImportId: tradeImport.id,
    errors: errors.slice(0, 50),
  });
}
