"use client";

import { useState, useTransition, useCallback, useRef } from "react";
import {
  Check,
  FileUp,
  Loader2,
  Upload,
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import {
  parseImportCsv,
  normalizeWithMapping,
  MAPPING_FIELDS,
  sourceLabel,
  type ColumnMapping,
  type MigratedTrade,
} from "@/lib/settings/import-parsers";
import { ImportJobSource } from "@prisma/client";

type WizardStep = "source" | "map" | "preview" | "done";

const SOURCES: Array<{ value: ImportJobSource; label: string; hint: string }> = [
  { value: ImportJobSource.TRADEZELLA, label: "TradeZella", hint: "Export CSV from TradeZella" },
  { value: ImportJobSource.TRADERVUE, label: "Tradervue", hint: "Export CSV from Tradervue" },
  { value: ImportJobSource.EDGEWONK, label: "Edgewonk", hint: "Export CSV from Edgewonk" },
  { value: ImportJobSource.GENERIC, label: "Generic CSV", hint: "Any broker or custom CSV" },
];

const EMPTY_MAPPING: ColumnMapping = {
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

const STEP_LABELS: Array<{ key: WizardStep; label: string }> = [
  { key: "source", label: "Source" },
  { key: "map", label: "Map columns" },
  { key: "preview", label: "Preview" },
  { key: "done", label: "Import" },
];

export function ImportWizard() {
  const [step, setStep] = useState<WizardStep>("source");
  const [source, setSource] = useState<ImportJobSource>(ImportJobSource.GENERIC);
  const [fileName, setFileName] = useState<string>("");
  const [csvText, setCsvText] = useState<string>("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Array<Record<string, string>>>([]);
  const [mapping, setMapping] = useState<ColumnMapping>(EMPTY_MAPPING);
  const [trades, setTrades] = useState<MigratedTrade[]>([]);
  const [skipped, setSkipped] = useState(0);
  const [errors, setErrors] = useState<Array<{ row: number; message: string }>>([]);
  const [confidence, setConfidence] = useState(0);
  const [detectedSource, setDetectedSource] = useState<ImportJobSource>(ImportJobSource.GENERIC);
  const [parsing, setParsing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [committedRows, setCommittedRows] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const readFile = useCallback(async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File is too large. Keep CSV exports under 5MB.");
      return;
    }
    setParsing(true);
    setFileName(file.name);
    try {
      const text = await file.text();
      const result = parseImportCsv(text, source);
      setCsvText(text);
      setHeaders(result.headers);
      setRows(result.rows);
      setMapping(result.columnMapping);
      setDetectedSource(result.detectedSource);
      setConfidence(result.confidence);
      if (result.ok) {
        const norm = normalizeWithMapping(result.rows, result.columnMapping);
        setTrades(norm.trades);
        setSkipped(norm.skipped);
        setErrors(norm.errors);
        setStep("map");
      } else if (result.headers.length > 0) {
        setTrades([]);
        setSkipped(result.rows.length);
        setErrors(result.errors);
        setStep("map");
        toast.info(result.message ?? "Map the columns manually.");
      } else {
        toast.error(result.message ?? "Could not parse file.");
      }
    } catch {
      toast.error("Could not read the file.");
    } finally {
      setParsing(false);
    }
  }, [source]);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void readFile(file);
  };

  const updateMapping = (field: keyof ColumnMapping, value: string | null) => {
    const next = { ...mapping, [field]: value === "__none__" ? null : value };
    setMapping(next);
    const norm = normalizeWithMapping(rows, next);
    setTrades(norm.trades);
    setSkipped(norm.skipped);
    setErrors(norm.errors);
  };

  const canAdvanceFromMap = Boolean(mapping.symbol && mapping.openTime);

  const confirmImport = () => {
    startTransition(async () => {
      const previewResponse = await fetch("/api/settings/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "preview", source, fileName, csvText }),
      });
      if (!previewResponse.ok) {
        const data = (await previewResponse.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? "Could not start import.");
        return;
      }
      const previewData = (await previewResponse.json()) as { jobId?: string };
      const jobId = previewData.jobId;
      if (!jobId) {
        toast.error("Import job was not created.");
        return;
      }
      const commitResponse = await fetch("/api/settings/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "commit",
          jobId,
          mapping: {
            detectedSource,
            columnMapping: mapping,
            rowCount: trades.length,
            fileName,
          },
        }),
      });
      if (!commitResponse.ok) {
        const data = (await commitResponse.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? "Could not complete import.");
        return;
      }
      setCommittedRows(trades.length);
      setStep("done");
      toast.success(`${trades.length} rows imported and staged.`);
    });
  };

  const reset = () => {
    setStep("source");
    setFileName("");
    setCsvText("");
    setHeaders([]);
    setRows([]);
    setMapping(EMPTY_MAPPING);
    setTrades([]);
    setSkipped(0);
    setErrors([]);
    setConfidence(0);
    setCommittedRows(0);
    if (fileRef.current) fileRef.current.value = "";
  };

  const currentIndex = STEP_LABELS.findIndex((s) => s.key === step);

  return (
    <div className="space-y-6">
      <nav aria-label="Import progress" className="flex items-center gap-2">
        {STEP_LABELS.map((s, i) => {
          const done = i < currentIndex;
          const active = i === currentIndex;
          return (
            <div key={s.key} className="flex items-center gap-2">
              <span
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full border text-xs font-medium",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : done
                      ? "border-success/40 bg-success/15 text-success"
                      : "border-white/[0.08] text-muted-foreground",
                )}
              >
                {done ? <Check className="h-3 w-3" aria-hidden /> : i + 1}
              </span>
              <span
                className={cn(
                  "text-xs",
                  active ? "font-medium text-foreground" : "text-muted-foreground",
                )}
              >
                {s.label}
              </span>
              {i < STEP_LABELS.length - 1 ? (
                <span className="mx-1 h-px w-6 bg-white/[0.08]" aria-hidden />
              ) : null}
            </div>
          );
        })}
      </nav>

      {step === "source" ? (
        <Card>
          <CardHeader>
            <CardTitle>Where is your data coming from?</CardTitle>
            <CardDescription>
              Pick the source so we can detect columns automatically. You can adjust mapping next.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {SOURCES.map((s) => {
                const active = s.value === source;
                return (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => setSource(s.value)}
                    aria-pressed={active}
                    className={cn(
                      "flex flex-col items-start gap-0.5 rounded-md border p-3 text-left transition-all",
                      active
                        ? "border-primary/50 bg-primary/10"
                        : "border-white/[0.06] hover:border-white/15 hover:bg-muted/30",
                    )}
                  >
                    <span className="text-sm font-medium text-foreground">{s.label}</span>
                    <span className="text-xs text-muted-foreground">{s.hint}</span>
                  </button>
                );
              })}
            </div>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cn(
                "flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-8 text-center transition-colors",
                dragging
                  ? "border-primary/60 bg-primary/5"
                  : "border-white/[0.1] hover:border-white/20",
              )}
            >
              {parsing ? (
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden />
              ) : (
                <Upload className="h-6 w-6 text-muted-foreground" aria-hidden />
              )}
              <p className="text-sm font-medium text-foreground">
                {fileName || "Drop your CSV here"}
              </p>
              <p className="text-xs text-muted-foreground">
                or{" "}
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="text-primary underline-offset-4 hover:underline"
                >
                  browse files
                </button>
              </p>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void readFile(file);
                }}
              />
            </div>
          </CardContent>
        </Card>
      ) : null}

      {step === "map" ? (
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div className="space-y-1.5">
              <CardTitle>Map columns</CardTitle>
              <CardDescription>
                Detected <span className="font-medium text-foreground">{sourceLabel(detectedSource)}</span>{" "}
                with {confidence}% confidence. Match each field to a CSV column.
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={reset}>
              <FileUp className="h-4 w-4" aria-hidden />
              New file
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {MAPPING_FIELDS.map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <label className="flex items-center gap-1 text-xs font-medium text-foreground">
                    {field.label}
                    {field.required ? <span className="text-destructive">*</span> : null}
                  </label>
                  <Select
                    value={mapping[field.key] ?? "__none__"}
                    onValueChange={(v) => updateMapping(field.key, v)}
                  >
                    <SelectTrigger size="sm">
                      <SelectValue placeholder="— None —" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">— None —</SelectItem>
                      {headers.map((h) => (
                        <SelectItem key={h} value={h}>
                          {h}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
            {!canAdvanceFromMap ? (
              <p className="flex items-center gap-2 rounded-md border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
                <AlertTriangle className="h-4 w-4" aria-hidden />
                Symbol and open time are required to continue.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                {trades.length} rows matched · {skipped} skipped
              </p>
            )}
            <div className="flex justify-between">
              <Button variant="outline" size="sm" onClick={reset}>
                <ArrowLeft className="h-4 w-4" aria-hidden />
                Back
              </Button>
              <Button
                size="sm"
                disabled={!canAdvanceFromMap}
                onClick={() => setStep("preview")}
              >
                Preview
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {step === "preview" ? (
        <Card>
          <CardHeader>
            <CardTitle>Preview</CardTitle>
            <CardDescription>
              First {Math.min(10, trades.length)} of {trades.length} mapped rows. Review before importing.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="success" size="sm">{trades.length} matched</Badge>
              <Badge variant={skipped > 0 ? "warning" : "outline"} size="sm">
                {skipped} skipped
              </Badge>
              <Badge variant="outline" size="sm">{sourceLabel(detectedSource)}</Badge>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Symbol</TableHead>
                  <TableHead>Side</TableHead>
                  <TableHead>Open</TableHead>
                  <TableHead>Close</TableHead>
                  <TableHead>Entry</TableHead>
                  <TableHead>Exit</TableHead>
                  <TableHead>P&amp;L</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {trades.slice(0, 10).map((t) => (
                  <TableRow key={t.rowIndex}>
                    <TableCell className="font-medium">{t.symbol}</TableCell>
                    <TableCell>
                      <Badge variant={t.side === "BUY" ? "success" : "destructive"} size="sm">
                        {t.side}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{t.openTime}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {t.closeTime ?? "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{t.entryPrice ?? "—"}</TableCell>
                    <TableCell className="font-mono text-xs">{t.exitPrice ?? "—"}</TableCell>
                    <TableCell className="font-mono text-xs">{t.pnl ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {errors.length > 0 ? (
              <details className="text-xs text-muted-foreground">
                <summary className="cursor-pointer">
                  {errors.length} row{errors.length === 1 ? "" : "s"} skipped
                </summary>
                <ul className="mt-2 space-y-1">
                  {errors.slice(0, 10).map((e, i) => (
                    <li key={i}>
                      Row {e.row}: {e.message}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
            <p className="rounded-md border border-info/20 bg-info/5 p-3 text-xs text-info">
              On confirm, {trades.length} rows are staged to an import job and mapped for your accounts. Broker-specific trade reconstruction runs when you assign an account.
            </p>
            <div className="flex justify-between">
              <Button variant="outline" size="sm" onClick={() => setStep("map")}>
                <ArrowLeft className="h-4 w-4" aria-hidden />
                Back
              </Button>
              <Button size="sm" onClick={confirmImport} disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    Importing…
                  </>
                ) : (
                  <>
                    Confirm import
                    <Check className="h-4 w-4" aria-hidden />
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {step === "done" ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Check className="h-5 w-5 text-success" aria-hidden />
              Import staged
            </CardTitle>
            <CardDescription>
              {committedRows} rows were imported and staged from {fileName || "your file"}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              You can review import jobs in the Data section. To reconstruct trades into a journal, assign an account from the Accounts page.
            </p>
            <Button size="sm" onClick={reset}>
              Import another file
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
