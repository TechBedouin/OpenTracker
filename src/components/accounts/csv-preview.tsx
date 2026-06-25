"use client";

import * as React from "react";
import { CheckCircle2, FileSpreadsheet, X } from "lucide-react";
import Decimal from "decimal.js";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type {
  ColumnMapping,
  ParseResult,
  ParsedTrade,
} from "@/lib/csv/parse-broker-csv";

interface CsvPreviewProps {
  result: ParseResult;
  fileName: string;
  onMappingChange?: (mapping: ColumnMapping) => void;
  onConfirm?: (rows: ParsedTrade[]) => void;
  onCancel?: () => void;
  isCommitting?: boolean;
  editableMapping?: boolean;
  confirmLabel?: string;
}

const MAPPING_FIELDS: Array<{ key: keyof ColumnMapping; label: string; required: boolean }> = [
  { key: "symbol", label: "Symbol", required: true },
  { key: "side", label: "Side", required: true },
  { key: "openTime", label: "Open time", required: true },
  { key: "closeTime", label: "Close time", required: false },
  { key: "entryPrice", label: "Entry price", required: true },
  { key: "exitPrice", label: "Exit price", required: false },
  { key: "size", label: "Size", required: false },
  { key: "pnl", label: "P&L", required: false },
];

export function CsvPreview({
  result,
  fileName,
  onMappingChange,
  onConfirm,
  onCancel,
  isCommitting = false,
  editableMapping = true,
  confirmLabel = "Import trades",
}: CsvPreviewProps) {
  const [localMapping, setLocalMapping] = React.useState<ColumnMapping>(
    result.ok ? result.columnMapping : emptyMapping()
  );

  React.useEffect(() => {
    if (result.ok) setLocalMapping(result.columnMapping);
  }, [result]);

  if (!result.ok) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6">
        <div className="flex items-start gap-3">
          <X className="h-5 w-5 text-destructive" aria-hidden />
          <div>
            <p className="text-sm font-semibold text-destructive">Cannot parse this CSV</p>
            <p className="mt-1 text-sm text-muted-foreground">{result.message}</p>
          </div>
        </div>
      </div>
    );
  }

  const handleMappingField = (key: keyof ColumnMapping, value: string) => {
    const next: ColumnMapping = { ...localMapping, [key]: value === "__none__" ? null : value };
    setLocalMapping(next);
    onMappingChange?.(next);
  };

  const previewRows = result.parsedTrades.slice(0, 12);
  const errorIndex = new Set(result.errors.map((e) => e.row));
  const formatBalance = (raw: string | null) => {
    if (!raw) return "—";
    try {
      return new Decimal(raw).toDecimalPlaces(2).toString();
    } catch {
      return raw;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4 text-muted-foreground" aria-hidden />
          <p className="text-sm font-medium">{fileName}</p>
          <Badge variant="secondary" className="font-mono text-[10px] uppercase">
            {result.detectedFormat}
          </Badge>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden />
            {result.parsedTrades.length} parsed
          </span>
          {result.skippedRows > 0 ? (
            <span className="inline-flex items-center gap-1 text-amber-400">
              <X className="h-3.5 w-3.5" aria-hidden />
              {result.skippedRows} skipped
            </span>
          ) : null}
        </div>
      </div>

      {editableMapping ? (
        <div className="rounded-xl border border-border/60 bg-muted/20 p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Column mapping
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {MAPPING_FIELDS.map((field) => (
              <div key={field.key} className="space-y-1.5">
                <label
                  htmlFor={`map-${field.key}`}
                  className="text-xs font-medium text-foreground/80"
                >
                  {field.label}
                  {field.required ? (
                    <span className="ml-0.5 text-destructive">*</span>
                  ) : null}
                </label>
                <Select
                  value={localMapping[field.key] ?? "__none__"}
                  onValueChange={(v) => handleMappingField(field.key, v)}
                >
                  <SelectTrigger id={`map-${field.key}`} size="sm">
                    <SelectValue placeholder="Select column" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">—</SelectItem>
                    {result.headers.map((h) => (
                      <SelectItem key={h} value={h}>
                        {h}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-border/60">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">#</TableHead>
              <TableHead>Symbol</TableHead>
              <TableHead>Side</TableHead>
              <TableHead>Open time</TableHead>
              <TableHead className="text-right">Entry</TableHead>
              <TableHead className="text-right">Exit</TableHead>
              <TableHead className="text-right">Size</TableHead>
              <TableHead className="text-right">P&amp;L</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {previewRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                  No valid rows found. Check the column mapping.
                </TableCell>
              </TableRow>
            ) : (
              previewRows.map((trade) => (
                <TableRow
                  key={trade.rowIndex}
                  className={cn(errorIndex.has(trade.rowIndex) && "bg-destructive/5")}
                >
                  <TableCell className="font-mono text-[10px] text-muted-foreground">
                    {trade.rowIndex}
                  </TableCell>
                  <TableCell className="font-medium">{trade.symbol}</TableCell>
                  <TableCell>
                    <Badge variant={trade.side === "BUY" ? "success" : "destructive"}>
                      {trade.side}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {trade.openTime}
                  </TableCell>
                  <TableCell className="text-right font-numeric tabular-nums">
                    {formatBalance(trade.entryPrice)}
                  </TableCell>
                  <TableCell className="text-right font-numeric tabular-nums text-muted-foreground">
                    {formatBalance(trade.exitPrice)}
                  </TableCell>
                  <TableCell className="text-right font-numeric tabular-nums text-muted-foreground">
                    {formatBalance(trade.size)}
                  </TableCell>
                  <TableCell className="text-right font-numeric tabular-nums">
                    {trade.pnl ?? "—"}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {result.parsedTrades.length > previewRows.length ? (
        <p className="text-xs text-muted-foreground">
          Showing first {previewRows.length} of {result.parsedTrades.length} rows.
        </p>
      ) : null}

      {result.errors.length > 0 ? (
        <details className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs">
          <summary className="cursor-pointer font-medium text-amber-400">
            {result.errors.length} row{result.errors.length === 1 ? "" : "s"} skipped
          </summary>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            {result.errors.slice(0, 10).map((err) => (
              <li key={`${err.row}-${err.message}`} className="font-mono">
                Row {err.row}: {err.message}
              </li>
            ))}
            {result.errors.length > 10 ? (
              <li className="text-muted-foreground">
                …and {result.errors.length - 10} more
              </li>
            ) : null}
          </ul>
        </details>
      ) : null}

      <div className="flex items-center justify-end gap-2">
        {onCancel ? (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={isCommitting}>
            Cancel
          </Button>
        ) : null}
        {onConfirm ? (
          <Button
            type="button"
            onClick={() => onConfirm(result.parsedTrades)}
            disabled={isCommitting || result.parsedTrades.length === 0}
          >
            {isCommitting ? `${confirmLabel}…` : `${confirmLabel} (${result.parsedTrades.length})`}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function emptyMapping(): ColumnMapping {
  return {
    symbol: null,
    side: null,
    openTime: null,
    closeTime: null,
    entryPrice: null,
    exitPrice: null,
    size: null,
    pnl: null,
  };
}

export function CsvFilePicker({
  onFile,
  accept = ".csv,text/csv",
  maxSizeMb = 10,
}: {
  onFile: (file: File) => void;
  accept?: string;
  maxSizeMb?: number;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [error, setError] = React.useState<string | null>(null);

  const handleFile = (file: File) => {
    setError(null);
    const maxBytes = maxSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      setError(`File too large. Max ${maxSizeMb} MB.`);
      return;
    }
    onFile(file);
  };

  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
        }}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files[0];
          if (file) handleFile(file);
        }}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        role="button"
        tabIndex={0}
        className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-10 text-center transition-colors hover:border-primary/40 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        <FileSpreadsheet className="h-8 w-8 text-muted-foreground" aria-hidden />
        <p className="text-sm font-medium">Drop a CSV file here or click to browse</p>
        <p className="text-xs text-muted-foreground">
          We support MT5, MT4, cTrader, and generic broker formats · max {maxSizeMb} MB
        </p>
        <Input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = "";
          }}
        />
      </div>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
