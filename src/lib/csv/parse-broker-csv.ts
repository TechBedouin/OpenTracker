import Papa from "papaparse";

export type BrokerFormat = "MT5" | "MT4" | "CTRADER" | "GENERIC" | "UNKNOWN";

export type ParsedTradeSide = "BUY" | "SELL";

export interface ParsedTrade {
  rowIndex: number;
  symbol: string;
  side: ParsedTradeSide;
  openTime: string;
  closeTime: string | null;
  entryPrice: string;
  exitPrice: string | null;
  size: string | null;
  pnl: string | null;
  raw: Record<string, string>;
}

export interface ColumnMapping {
  symbol: string | null;
  side: string | null;
  openTime: string | null;
  closeTime: string | null;
  entryPrice: string | null;
  exitPrice: string | null;
  size: string | null;
  pnl: string | null;
}

export interface ParseSuccess {
  ok: true;
  detectedFormat: BrokerFormat;
  headers: string[];
  rows: Array<Record<string, string>>;
  columnMapping: ColumnMapping;
  parsedTrades: ParsedTrade[];
  skippedRows: number;
  errors: Array<{ row: number; message: string }>;
}

export interface ParseFailure {
  ok: false;
  errors: Array<{ row: number; message: string }>;
  message: string;
}

export type ParseResult = ParseSuccess | ParseFailure;

interface FormatDefinition {
  format: BrokerFormat;
  requiredSignals: string[];
  mapping: Partial<ColumnMapping>;
  parseSymbol?: (raw: string) => string;
  parseSide?: (raw: string) => ParsedTradeSide | null;
  parseNumber?: (raw: string) => string | null;
}

const MT5_DEFINITION: FormatDefinition = {
  format: "MT5",
  requiredSignals: ["ticket", "openprice", "closeprice"],
  mapping: {
    symbol: "symbol",
    side: "type",
    openTime: "opentime",
    closeTime: "closetime",
    entryPrice: "openprice",
    exitPrice: "closeprice",
    size: "volume",
    pnl: "profit",
  },
  parseSide: (raw) => {
    const upper = raw.trim().toUpperCase();
    if (upper === "BUY" || upper === "0" || upper === "DEAL") return "BUY";
    if (upper === "SELL" || upper === "1") return "SELL";
    return null;
  },
  parseNumber: (raw) => {
    const cleaned = raw.replace(/[,\s]/g, "").replace(/[^\d.\-]/g, "");
    if (cleaned === "" || cleaned === "-") return null;
    const num = Number(cleaned);
    if (Number.isNaN(num)) return null;
    return num.toString();
  },
};

const MT4_DEFINITION: FormatDefinition = {
  format: "MT4",
  requiredSignals: ["ticket", "openprice", "closeprice", "type"],
  mapping: {
    symbol: "symbol",
    side: "type",
    openTime: "opentime",
    closeTime: "closetime",
    entryPrice: "openprice",
    exitPrice: "closeprice",
    size: "lots",
    pnl: "profit",
  },
  parseSide: (raw) => {
    const upper = raw.trim().toLowerCase();
    if (upper === "buy" || upper === "long") return "BUY";
    if (upper === "sell" || upper === "short") return "SELL";
    return null;
  },
  parseNumber: (raw) => {
    const cleaned = raw.replace(/[,\s]/g, "").replace(/[^\d.\-]/g, "");
    if (cleaned === "" || cleaned === "-") return null;
    const num = Number(cleaned);
    if (Number.isNaN(num)) return null;
    return num.toString();
  },
};

const CTRADER_DEFINITION: FormatDefinition = {
  format: "CTRADER",
  requiredSignals: ["symbol", "direction", "volume", "profit"],
  mapping: {
    symbol: "symbol",
    side: "direction",
    openTime: "opentime",
    closeTime: "closetime",
    entryPrice: "entryprice",
    exitPrice: "exitprice",
    size: "volume",
    pnl: "profit",
  },
  parseSide: (raw) => {
    const upper = raw.trim().toUpperCase();
    if (upper === "BUY" || upper === "LONG") return "BUY";
    if (upper === "SELL" || upper === "SHORT") return "SELL";
    return null;
  },
  parseNumber: (raw) => {
    const cleaned = raw.replace(/[,\s]/g, "").replace(/[^\d.\-]/g, "");
    if (cleaned === "" || cleaned === "-") return null;
    const num = Number(cleaned);
    if (Number.isNaN(num)) return null;
    return num.toString();
  },
};

const FORMATS: FormatDefinition[] = [
  MT5_DEFINITION,
  MT4_DEFINITION,
  CTRADER_DEFINITION,
];

function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .replace(/[\s_\-\/]+/g, "")
    .trim();
}

function detectFormat(
  headers: string[]
): { format: FormatDefinition; mapping: ColumnMapping } | null {
  const normalized = headers.map(normalizeHeader);
  for (const def of FORMATS) {
    const matchedSignals = def.requiredSignals.filter((signal) =>
      normalized.includes(signal)
    );
    if (matchedSignals.length === def.requiredSignals.length) {
      const mapping: ColumnMapping = {
        symbol: null,
        side: null,
        openTime: null,
        closeTime: null,
        entryPrice: null,
        exitPrice: null,
        size: null,
        pnl: null,
      };
      for (const key of Object.keys(def.mapping) as Array<keyof ColumnMapping>) {
        const sourceHeader = def.mapping[key];
        if (!sourceHeader) continue;
        const idx = normalized.indexOf(sourceHeader);
        if (idx >= 0) {
          const original = headers[idx];
          if (original) mapping[key] = original;
        }
      }
      return { format: def, mapping };
    }
  }
  return null;
}

function inferGenericMapping(headers: string[]): ColumnMapping {
  const normalized = headers.map(normalizeHeader);
  const mapping: ColumnMapping = {
    symbol: null,
    side: null,
    openTime: null,
    closeTime: null,
    entryPrice: null,
    exitPrice: null,
    size: null,
    pnl: null,
  };
  const candidates: Record<keyof ColumnMapping, string[]> = {
    symbol: ["symbol", "pair", "instrument", "ticker", "asset"],
    side: ["side", "type", "direction", "action", "ordertype"],
    openTime: [
      "opentime",
      "opendate",
      "entrytime",
      "entrydate",
      "time",
      "date",
      "timestamp",
    ],
    closeTime: ["closetime", "closedate", "exittime", "exitdate"],
    entryPrice: ["entryprice", "openprice", "price", "fillprice"],
    exitPrice: ["exitprice", "closeprice"],
    size: ["size", "volume", "lots", "lot", "quantity", "qty"],
    pnl: ["pnl", "profit", "p&l", "pl", "netprofit", "realizedpl"],
  };

  for (const key of Object.keys(candidates) as Array<keyof ColumnMapping>) {
    for (const candidate of candidates[key]) {
      const idx = normalized.indexOf(candidate);
      if (idx >= 0) {
        const original = headers[idx];
        if (original) mapping[key] = original;
        break;
      }
    }
  }
  return mapping;
}

function isMappingComplete(mapping: ColumnMapping): boolean {
  return (
    mapping.symbol !== null &&
    mapping.side !== null &&
    mapping.openTime !== null &&
    mapping.entryPrice !== null
  );
}

function parseNumber(raw: string | undefined): string | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const cleaned = raw.replace(/[,\s]/g, "").replace(/[^\d.\-]/g, "");
  if (cleaned === "" || cleaned === "-") return null;
  const num = Number(cleaned);
  if (Number.isNaN(num)) return null;
  return num.toString();
}

function parseSide(raw: string | undefined): ParsedTradeSide | null {
  if (raw === undefined || raw === null) return null;
  const upper = raw.trim().toUpperCase();
  if (upper === "BUY" || upper === "LONG" || upper === "0") return "BUY";
  if (upper === "SELL" || upper === "SHORT" || upper === "1") return "SELL";
  return null;
}

function parseSymbol(raw: string | undefined): string {
  if (!raw) return "";
  return raw.replace(/[^A-Z0-9]/gi, "").toUpperCase();
}

function buildParsedTrades(
  rows: Array<Record<string, string>>,
  mapping: ColumnMapping,
  definition: FormatDefinition | null,
  errors: Array<{ row: number; message: string }>
): ParsedTrade[] {
  const result: ParsedTrade[] = [];
  rows.forEach((row, idx) => {
    const rowIndex = idx + 2;
    const symbolRaw = mapping.symbol ? row[mapping.symbol] : undefined;
    const sideRaw = mapping.side ? row[mapping.side] : undefined;
    const openRaw = mapping.openTime ? row[mapping.openTime] : undefined;
    const closeRaw = mapping.closeTime ? row[mapping.closeTime] : undefined;
    const entryRaw = mapping.entryPrice ? row[mapping.entryPrice] : undefined;
    const exitRaw = mapping.exitPrice ? row[mapping.exitPrice] : undefined;
    const sizeRaw = mapping.size ? row[mapping.size] : undefined;
    const pnlRaw = mapping.pnl ? row[mapping.pnl] : undefined;

    const symbol = parseSymbol(symbolRaw);
    const side = definition?.parseSide
      ? definition.parseSide(sideRaw ?? "")
      : parseSide(sideRaw);
    const parseNum = definition?.parseNumber ?? parseNumber;
    const entry = parseNum(entryRaw ?? "");

    if (!symbol) {
      errors.push({ row: rowIndex, message: "Missing symbol" });
      return;
    }
    if (!side) {
      errors.push({ row: rowIndex, message: "Missing or invalid side" });
      return;
    }
    if (!openRaw) {
      errors.push({ row: rowIndex, message: "Missing open time" });
      return;
    }
    if (!entry) {
      errors.push({ row: rowIndex, message: "Missing or invalid entry price" });
      return;
    }

    result.push({
      rowIndex,
      symbol,
      side,
      openTime: openRaw,
      closeTime: closeRaw && closeRaw.length > 0 ? closeRaw : null,
      entryPrice: entry,
      exitPrice: parseNum(exitRaw ?? "") ?? null,
      size: parseNum(sizeRaw ?? "") ?? null,
      pnl: pnlRaw && pnlRaw.length > 0 ? parseNum(pnlRaw) ?? pnlRaw : null,
      raw: row,
    });
  });
  return result;
}

interface ParseOptions {
  columnMapping?: Partial<ColumnMapping>;
}

export function parseBrokerCSVString(
  csvText: string,
  options: ParseOptions = {}
): ParseResult {
  if (!csvText || csvText.trim().length === 0) {
    return {
      ok: false,
      errors: [],
      message: "Empty CSV content",
    };
  }

  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h: string) => h.trim(),
  });

  if (parsed.errors.length > 0) {
    const fatal = parsed.errors.find((e) => e.type === "Delimiter" || e.type === "FieldMismatch");
    if (fatal && parsed.data.length === 0) {
      return {
        ok: false,
        errors: parsed.errors.map((e) => ({
          row: e.row ?? -1,
          message: e.message,
        })),
        message: "Failed to parse CSV. Check the file format.",
      };
    }
  }

  const rows = parsed.data.filter(
    (row) => Object.values(row).some((v) => v && v.toString().trim() !== "")
  );

  if (rows.length === 0) {
    return {
      ok: false,
      errors: [],
      message: "CSV has no data rows",
    };
  }

  const headers = parsed.meta.fields ?? [];
  if (headers.length === 0) {
    return {
      ok: false,
      errors: [],
      message: "CSV is missing a header row",
    };
  }

  const detected = detectFormat(headers);
  let format: BrokerFormat = "UNKNOWN";
  let definition: FormatDefinition | null = null;
  let mapping: ColumnMapping;

  if (detected) {
    format = detected.format.format;
    definition = detected.format;
    mapping = detected.mapping;
  } else {
    mapping = inferGenericMapping(headers);
    if (options.columnMapping) {
      mapping = { ...mapping, ...options.columnMapping };
    }
    if (isMappingComplete(mapping)) {
      format = "GENERIC";
    } else {
      const missing: string[] = [];
      if (!mapping.symbol) missing.push("symbol");
      if (!mapping.side) missing.push("side");
      if (!mapping.openTime) missing.push("openTime");
      if (!mapping.entryPrice) missing.push("entryPrice");
      return {
        ok: false,
        errors: [],
        message: `Could not detect format. Missing required columns: ${missing.join(", ")}`,
      };
    }
  }

  if (options.columnMapping) {
    mapping = { ...mapping, ...options.columnMapping };
    if (!isMappingComplete(mapping)) {
      return {
        ok: false,
        errors: [],
        message: "Provided column mapping is incomplete",
      };
    }
  }

  const errors: Array<{ row: number; message: string }> = [];
  const parsedTrades = buildParsedTrades(rows, mapping, definition, errors);

  return {
    ok: true,
    detectedFormat: format,
    headers,
    rows,
    columnMapping: mapping,
    parsedTrades,
    skippedRows: errors.length,
    errors,
  };
}

export function parseBrokerCSV(file: File): Promise<ParseResult> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      resolve(parseBrokerCSVString(text));
    };
    reader.onerror = () => {
      resolve({
        ok: false,
        errors: [],
        message: "Failed to read file",
      });
    };
    reader.readAsText(file);
  });
}

export function detectBrokerFormat(headers: string[]): BrokerFormat {
  const detected = detectFormat(headers);
  if (detected) return detected.format.format;
  const mapping = inferGenericMapping(headers);
  return isMappingComplete(mapping) ? "GENERIC" : "UNKNOWN";
}
