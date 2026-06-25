"use client";

import * as React from "react";
import { FileDown, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button, type ButtonProps } from "@/components/ui/button";
import type {
  ReportBranding,
  ReportFilters,
  ReportSection,
} from "@/lib/validators/reports";

interface PdfExportButtonProps extends Omit<ButtonProps, "type"> {
  reportId?: string;
  type?: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY" | "CUSTOM";
  dateRangeStart?: string;
  dateRangeEnd?: string;
  sections?: ReportSection[];
  branding?: ReportBranding;
  filters?: ReportFilters;
  label?: string;
}

export function PdfExportButton({
  reportId,
  type,
  dateRangeStart,
  dateRangeEnd,
  sections,
  branding,
  filters,
  label = "Export PDF",
  variant = "outline",
  size = "sm",
  ...props
}: PdfExportButtonProps) {
  const [loading, setLoading] = React.useState(false);

  async function handleExport() {
    setLoading(true);
    try {
      const body: Record<string, unknown> = {};
      if (reportId) body.reportId = reportId;
      if (type) body.type = type;
      if (dateRangeStart) body.dateRangeStart = dateRangeStart;
      if (dateRangeEnd) body.dateRangeEnd = dateRangeEnd;
      if (sections) body.sections = sections;
      if (branding) body.branding = branding;
      if (filters) body.filters = filters;

      const res = await fetch("/api/reports/export/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(err?.error ?? "PDF generation failed");
      }
      const data = (await res.json()) as {
        html: string;
        filename: string;
        sizeKb: number;
      };
      const blob = new Blob([data.html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = data.filename.endsWith(".pdf")
        ? data.filename
        : `${data.filename}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`PDF ready · ${data.sizeKb} KB`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not export PDF"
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
        <FileDown className="h-4 w-4" aria-hidden />
      )}
      {label}
    </Button>
  );
}
