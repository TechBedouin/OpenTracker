"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CsvFilePicker, CsvPreview } from "@/components/accounts/csv-preview";
import { parseBrokerCSV } from "@/lib/csv/parse-broker-csv";
import type { ColumnMapping, ParseResult, ParsedTrade } from "@/lib/csv/parse-broker-csv";

interface CsvImportProps {
  accountId: string;
  accountCurrency: string;
  onSuccess?: () => void;
}

export function CsvImport({ accountId, accountCurrency, onSuccess }: CsvImportProps) {
  const router = useRouter();
  const [file, setFile] = React.useState<File | null>(null);
  const [result, setResult] = React.useState<ParseResult | null>(null);
  const [mapping, setMapping] = React.useState<ColumnMapping | null>(null);
  const [isParsing, setIsParsing] = React.useState(false);
  const [isCommitting, setIsCommitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleFile = async (f: File) => {
    setError(null);
    setIsParsing(true);
    setFile(f);
    try {
      const res = await parseBrokerCSV(f);
      setResult(res);
      if (res.ok) setMapping(res.columnMapping);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse file");
    } finally {
      setIsParsing(false);
    }
  };

  const handleConfirm = async (rows: ParsedTrade[]) => {
    if (!file) return;
    setIsCommitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/accounts/${accountId}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: rows.map((r) => r.raw),
          fileName: file.name,
          columnMapping: mapping,
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { error?: string; imported?: number; skipped?: number; tradeImportId?: string }
        | null;
      if (!response.ok) {
        throw new Error(data?.error ?? "Failed to import trades");
      }
      toast.success(`Imported ${data?.imported ?? 0} trades · ${data?.skipped ?? 0} skipped`);
      onSuccess?.();
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Import failed";
      setError(message);
      toast.error(message);
    } finally {
      setIsCommitting(false);
    }
  };

  const reset = () => {
    setFile(null);
    setResult(null);
    setMapping(null);
    setError(null);
  };

  return (
    <div className="space-y-4">
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Import error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {isParsing ? (
        <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/20 p-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Parsing CSV…
        </div>
      ) : null}

      {!file ? (
        <CsvFilePicker onFile={handleFile} />
      ) : result ? (
        <div className="space-y-3">
          <CsvPreview
            result={result}
            fileName={file.name}
            onMappingChange={setMapping}
            onConfirm={handleConfirm}
            onCancel={reset}
            isCommitting={isCommitting}
            confirmLabel="Import to account"
          />
          <p className="text-xs text-muted-foreground">
            P&amp;L is preserved in original currency. Equity, balance, and metrics on this account
            use {accountCurrency}.
          </p>
        </div>
      ) : null}
    </div>
  );
}
