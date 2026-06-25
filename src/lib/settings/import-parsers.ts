import Papa from "papaparse";
import { ImportJobSource } from "@prisma/client";

export type MigratedSide = "BUY" | "SELL";

export interface MigratedTrade {
  rowIndex: number;
  symbol: string;
  side: MigratedSide;
  openTime: string;
  closeTime: string | null;
  entryPrice: string | null;
  exitPrice: string | null;
  quantity: string | null;
  pnl: string | null;
  fees: string | null;
  raw: Record<string, string>;
}

export interface ColumnMapping {
  symbol: string | null;
  side: string | null;
  openTime: string | null;
  closeTime: string | null;
  entryPrice: string | null;
  exitPrice: string | null;
  quantity: string | null;
  pnl: string | null;
  fees: string | null;
}

export interface ParseImportResult {
  ok: boolean;
  source: ImportJobSource;
  detectedSource: ImportJobSource;
  headers: string[];
  rows: Array<Record<string, string>>;
  rowCount: number;
  columnMapping: ColumnMapping;
  preview: MigratedTrade[];
  skippedRows: number;
  errors: Array<{ row: number; message: string }>;
  confidence: number;
  message?: string;
}

type HeaderNormalizer = (raw: string) => string;

const normalizeHeader: HeaderNormalizer = (raw) =>
  raw
    .toLowerCase()
    .replace(/[_\s]+/g, " ")
    .replace(/[^a-z0-9 /]/g, "")
    .trim();

interface SourceDefinition {
  source: ImportJobSource;
  signals: string[];
  mapping: Record<keyof ColumnMapping, string[]>;
}

const SOURCE_DEFINITIONS: SourceDefinition[] = [
  {
    source: ImportJobSource.TRADEZELLA,
    signals: ["time opened", "time closed", "avg entry", "avg exit", "net p/l"],
    mapping: {
      symbol: ["symbol", "ticker", "instrument"],
      side: ["side", "direction", "type"],
      openTime: ["time opened", "open time", "entry time"],
      closeTime: ["time closed", "close time", "exit time"],
      entryPrice: ["avg entry", "entry price", "entry"],
      exitPrice: ["avg exit", "exit price", "exit"],
      quantity: ["quantity", "qty", "size", "position size"],
      pnl: ["net p/l", "net pnl", "p/l", "pnl", "profit", "profit loss"],
      fees: ["commission", "fees", "fee"],
    },
  },
  {
    source: ImportJobSource.TRADERVUE,
    signals: ["entry date/time", "exit date/time", "proceeds", "p/l"],
    mapping: {
      symbol: ["symbol", "ticker"],
      side: ["side", "b/s", "action", "type"],
      openTime: ["entry date/time", "entry time", "open time"],
      closeTime: ["exit date/time", "exit time", "close time"],
      entryPrice: ["entry price", "entry"],
      exitPrice: ["exit price", "exit"],
      quantity: ["qty", "quantity", "shares"],
      pnl: ["p/l", "pnl", "profit/loss"],
      fees: ["commissions", "commission", "fees"],
    },
  },
  {
    source: ImportJobSource.EDGEWONK,
    signals: ["direction", "entry date", "exit date", "position size", "net pnl"],
    mapping: {
      symbol: ["symbol", "ticker", "instrument"],
      side: ["direction", "side", "type"],
      openTime: ["entry date", "entry time"],
      closeTime: ["exit date", "exit time"],
      entryPrice: ["entry price", "entry"],
      exitPrice: ["exit price", "exit"],
      quantity: ["position size", "quantity", "qty", "size"],
      pnl: ["net pnl", "pnl", "net p/l"],
      fees: ["commission", "fees", "fee"],
    },
  },
];

const GENERIC_MAPPING: Record<keyof ColumnMapping, string[]> = {
  symbol: ["symbol", "ticker", "instrument", "pair", "market"],
  side: ["side", "direction", "type", "b/s", "action", "buy/sell"],
  openTime: ["open time", "entry time", "time opened", "open date", "entry date", "date"],
  closeTime: ["close time", "exit time", "time closed", "close date", "exit date"],
  entryPrice: ["entry price", "entry", "open price", "avg entry"],
  exitPrice: ["exit price", "exit", "close price", "avg exit"],
  quantity: ["quantity", "qty", "size", "position size", "volume", "lots"],
  pnl: ["pnl", "p/l", "net pnl", "net p/l", "profit", "profit loss", "realized p/l"],
  fees: ["commission", "fees", "fee", "swap"],
};

function matchHeader(
  candidates: string[],
  normalizedHeaders: Map<string, string>,
): string | null {
  for (const candidate of candidates) {
    if (normalizedHeaders.has(candidate)) return normalizedHeaders.get(candidate) ?? null;
  }
  for (const candidate of candidates) {
    for (const [normalized, original] of normalizedHeaders.entries()) {
      if (normalized.includes(candidate) || candidate.includes(normalized)) {
        return original;
      }
    }
  }
  return null;
}

export function detectSource(headers: string[]): ImportJobSource {
  const normalized = new Map(headers.map((h) => [normalizeHeader(h), h]));
  let best: { source: ImportJobSource; score: number } = {
    source: ImportJobSource.GENERIC,
    score: 0,
  };
  for (const def of SOURCE_DEFINITIONS) {
    let score = 0;
    for (const signal of def.signals) {
      for (const normalizedHeader of normalized.keys()) {
        if (normalizedHeader.includes(signal)) {
          score += 1;
          break;
        }
      }
    }
    if (score > best.score) best = { source: def.source, score };
  }
  return best.score >= 2 ? best.source : ImportJobSource.GENERIC;
}

function buildMapping(
  source: ImportJobSource,
  headers: string[],
): { mapping: ColumnMapping; confidence: number } {
  const normalized = new Map(headers.map((h) => [normalizeHeader(h), h]));
  const def =
    SOURCE_DEFINITIONS.find((d) => d.source === source) ??
    ({
      source: ImportJobSource.GENERIC,
      signals: [],
      mapping: GENERIC_MAPPING,
    } as SourceDefinition);

  const mapping: ColumnMapping = {
    symbol: matchHeader(def.mapping.symbol, normalized),
    side: matchHeader(def.mapping.side, normalized),
    openTime: matchHeader(def.mapping.openTime, normalized),
    closeTime: matchHeader(def.mapping.closeTime, normalized),
    entryPrice: matchHeader(def.mapping.entryPrice, normalized),
    exitPrice: matchHeader(def.mapping.exitPrice, normalized),
    quantity: matchHeader(def.mapping.quantity, normalized),
    pnl: matchHeader(def.mapping.pnl, normalized),
    fees: matchHeader(def.mapping.fees, normalized),
  };

  const total = Object.keys(mapping).length as number;
  const filled = Object.values(mapping).filter(Boolean).length;
  const confidence = total === 0 ? 0 : Math.round((filled / total) * 100);
  return { mapping, confidence };
}

function coerceSide(value: string | null): MigratedSide {
  if (!value) return "BUY";
  const v = value.trim().toLowerCase();
  if (v.startsWith("s") || v === "short" || v === "sell" || v === "-1") return "SELL";
  return "BUY";
}

function cleanNumber(value: string | null): string | null {
  if (!value) return null;
  const cleaned = value.replace(/[^0-9.\-]/g, "");
  if (cleaned === "" || cleaned === "-" || cleaned === ".") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? cleaned : null;
}

function normalizeRow(
  row: Record<string, string>,
  mapping: ColumnMapping,
  rowIndex: number,
): { trade: MigratedTrade | null; error?: string } {
  const symbol = mapping.symbol ? (row[mapping.symbol] ?? "").trim() : "";
  if (!symbol) {
    return { trade: null, error: "Missing symbol" };
  }
  const openTime =
    (mapping.openTime ? (row[mapping.openTime] ?? "").trim() : "") || null;
  if (!openTime) {
    return { trade: null, error: "Missing open time" };
  }
  const closeTime = mapping.closeTime
    ? (row[mapping.closeTime] ?? "").trim() || null
    : null;
  const side = coerceSide(mapping.side ? (row[mapping.side] ?? "") : null);

  const trade: MigratedTrade = {
    rowIndex,
    symbol: symbol.toUpperCase(),
    side,
    openTime,
    closeTime: closeTime && closeTime.length > 0 ? closeTime : null,
    entryPrice: cleanNumber(mapping.entryPrice ? (row[mapping.entryPrice] ?? "") : null),
    exitPrice: cleanNumber(mapping.exitPrice ? (row[mapping.exitPrice] ?? "") : null),
    quantity: cleanNumber(mapping.quantity ? (row[mapping.quantity] ?? "") : null),
    pnl: cleanNumber(mapping.pnl ? (row[mapping.pnl] ?? "") : null),
    fees: cleanNumber(mapping.fees ? (row[mapping.fees] ?? "") : null),
    raw: row,
  };
  return { trade };
}

export function parseImportCsv(
  csvText: string,
  declaredSource?: ImportJobSource,
): ParseImportResult {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    return {
      ok: false,
      source: declaredSource ?? ImportJobSource.GENERIC,
      detectedSource: ImportJobSource.GENERIC,
      headers: [],
      rows: [],
      rowCount: 0,
      columnMapping: emptyMapping(),
      preview: [],
      skippedRows: 0,
      errors: parsed.errors.map((e) => ({
        row: typeof e.row === "number" ? e.row : 0,
        message: e.message,
      })),
      confidence: 0,
      message: "Could not parse CSV. Check the file format and try again.",
    };
  }

  const headers = (parsed.meta.fields ?? []).filter((f) => f.length > 0);
  if (headers.length === 0) {
    return {
      ok: false,
      source: declaredSource ?? ImportJobSource.GENERIC,
      detectedSource: ImportJobSource.GENERIC,
      headers: [],
      rows: [],
      rowCount: 0,
      columnMapping: emptyMapping(),
      preview: [],
      skippedRows: 0,
      errors: [],
      confidence: 0,
      message: "No columns detected. Make sure the first row contains headers.",
    };
  }

  const detectedSource = declaredSource && declaredSource !== ImportJobSource.GENERIC
    ? declaredSource
    : detectSource(headers);
  const { mapping, confidence } = buildMapping(detectedSource, headers);

  if (!mapping.symbol || !mapping.openTime) {
    return {
      ok: false,
      source: declaredSource ?? detectedSource,
      detectedSource,
      headers,
      rows: parsed.data,
      rowCount: parsed.data.length,
      columnMapping: mapping,
      preview: [],
      skippedRows: parsed.data.length,
      errors: [],
      confidence,
      message:
        "We couldn't find symbol and time columns. Use the column mapping to match them manually.",
    };
  }

  const trades: MigratedTrade[] = [];
  const errors: Array<{ row: number; message: string }> = [];
  let skipped = 0;
  parsed.data.forEach((row, index) => {
    const result = normalizeRow(row, mapping, index + 2);
    if (result.trade) {
      trades.push(result.trade);
    } else {
      skipped += 1;
      if (result.error) {
        errors.push({ row: index + 2, message: result.error });
      }
    }
  });

  return {
    ok: true,
    source: declaredSource ?? detectedSource,
    detectedSource,
    headers,
    rows: parsed.data,
    rowCount: trades.length,
    columnMapping: mapping,
    preview: trades.slice(0, 10),
    skippedRows: skipped,
    errors: errors.slice(0, 50),
    confidence,
  };
}

function emptyMapping(): ColumnMapping {
  return {
    symbol: null,
    side: null,
    openTime: null,
    closeTime: null,
    entryPrice: null,
    exitPrice: null,
    quantity: null,
    pnl: null,
    fees: null,
  };
}

export function sourceLabel(source: ImportJobSource): string {
  switch (source) {
    case ImportJobSource.TRADEZELLA:
      return "TradeZella";
    case ImportJobSource.TRADERVUE:
      return "Tradervue";
    case ImportJobSource.EDGEWONK:
      return "Edgewonk";
    case ImportJobSource.CSV:
      return "Generic CSV";
    default:
      return "Generic";
  }
}

export function normalizeWithMapping(
  rows: Array<Record<string, string>>,
  mapping: ColumnMapping,
): {
  trades: MigratedTrade[];
  skipped: number;
  errors: Array<{ row: number; message: string }>;
} {
  const trades: MigratedTrade[] = [];
  const errors: Array<{ row: number; message: string }> = [];
  let skipped = 0;
  rows.forEach((row, index) => {
    const result = normalizeRow(row, mapping, index + 2);
    if (result.trade) {
      trades.push(result.trade);
    } else {
      skipped += 1;
      if (result.error) errors.push({ row: index + 2, message: result.error });
    }
  });
  return { trades, skipped, errors: errors.slice(0, 50) };
}

export const MAPPING_FIELDS: Array<{ key: keyof ColumnMapping; label: string; required: boolean }> = [
  { key: "symbol", label: "Symbol", required: true },
  { key: "side", label: "Side", required: false },
  { key: "openTime", label: "Open time", required: true },
  { key: "closeTime", label: "Close time", required: false },
  { key: "entryPrice", label: "Entry price", required: false },
  { key: "exitPrice", label: "Exit price", required: false },
  { key: "quantity", label: "Quantity", required: false },
  { key: "pnl", label: "P&L", required: false },
  { key: "fees", label: "Fees", required: false },
];
