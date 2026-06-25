"use client";

import * as React from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button, type ButtonProps } from "@/components/ui/button";

interface CsvExportButtonProps extends ButtonProps {
  dateFrom?: string;
  dateTo?: string;
  accountId?: string;
  pair?: string[];
  tags?: string[];
  label?: string;
}

export function CsvExportButton({
  dateFrom,
  dateTo,
  accountId,
  pair,
  tags,
  label = "Export CSV",
  variant = "outline",
  size = "sm",
  ...props
}: CsvExportButtonProps) {
  const [loading, setLoading] = React.useState(false);

  async function handleExport() {
    setLoading(true);
    try {
      const body: Record<string, unknown> = {};
      if (dateFrom) body.dateFrom = dateFrom;
      if (dateTo) body.dateTo = dateTo;
      if (accountId) body.accountId = accountId;
      if (pair && pair.length > 0) body.pair = pair;
      if (tags && tags.length > 0) body.tags = tags;

      const res = await fetch("/api/reports/export/csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(err?.error ?? "Export failed");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="?([^"]+)"?/);
      a.download = match?.[1] ?? "opentracker-trades.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("CSV exported");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not export CSV"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={handleExport}
      disabled={loading}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      ) : (
        <Download className="h-4 w-4" aria-hidden />
      )}
      {label}
    </Button>
  );
}
