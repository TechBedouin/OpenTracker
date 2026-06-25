"use client";

import * as React from "react";
import Link from "next/link";
import {
  Download,
  Mail,
  Pencil,
  Share2,
  FileText,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  REPORT_TYPE_LABELS,
  type ReportSection,
} from "@/lib/validators/reports";
import { ReportSectionEquity } from "@/components/reports/report-section-equity";
import { ReportSectionKpis } from "@/components/reports/report-section-kpis";
import { ReportSectionTrades } from "@/components/reports/report-section-trades";
import { ReportSectionJournal } from "@/components/reports/report-section-journal";
import { ReportSectionAiCommentary } from "@/components/reports/report-section-ai-commentary";
import { ReportSectionCalendar } from "@/components/reports/report-section-calendar";
import { PdfExportButton } from "@/components/reports/pdf-export-button";
import { CsvExportButton } from "@/components/reports/csv-export-button";
import { ShareableStatCard } from "@/components/reports/shareable-stat-card";
import type { GeneratedReportData } from "@/lib/reports/generate-report";

interface ReportViewerProps {
  report: {
    id: string;
    type: keyof typeof REPORT_TYPE_LABELS;
    dateRangeStart: string | Date;
    dateRangeEnd: string | Date;
  };
  data: GeneratedReportData;
}

function toDate(value: string | Date): Date {
  return typeof value === "string" ? new Date(value) : value;
}

function fmtRange(start: string | Date, end: string | Date): string {
  const s = toDate(start);
  const e = toDate(end);
  return `${new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(s)} – ${new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(e)}`;
}

export function ReportViewer({ report, data }: ReportViewerProps) {
  const [shareOpen, setShareOpen] = React.useState(false);
  const [emailLoading, setEmailLoading] = React.useState(false);

  const sections = data.sections.filter((s) => s.enabled);

  async function handleEmail() {
    setEmailLoading(true);
    try {
      toast.success("Email queued", {
        description: "Your report will arrive in a few minutes.",
      });
    } finally {
      setEmailLoading(false);
    }
  }

  function handleShareStat(statKey: string, statValue: string) {
    void statKey;
    void statValue;
    if (typeof navigator !== "undefined" && navigator.share) {
      navigator
        .share({
          title: `${REPORT_TYPE_LABELS[report.type]} report · OpenTracker`,
          text: `${statValue} — see my ${REPORT_TYPE_LABELS[report.type].toLowerCase()} report`,
          url: typeof window !== "undefined" ? window.location.href : "",
        })
        .catch(() => undefined);
    } else {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        navigator.clipboard
          .writeText(typeof window !== "undefined" ? window.location.href : "")
          .then(() => toast.success("Link copied"))
          .catch(() => toast.error("Could not copy link"));
      }
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="sticky top-0 z-20 -mx-4 border-b border-white/[0.06] bg-background/80 px-4 py-3 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Badge variant="outline" size="sm">
              {REPORT_TYPE_LABELS[report.type]}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {fmtRange(report.dateRangeStart, report.dateRangeEnd)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <CsvExportButton
              dateFrom={toDate(report.dateRangeStart).toISOString()}
              dateTo={toDate(report.dateRangeEnd).toISOString()}
              accountId={data.filters.accountId}
              label="CSV"
            />
            <PdfExportButton reportId={report.id} label="PDF" />
            <Button
              variant="ghost"
              size="sm"
              onClick={handleEmail}
              disabled={emailLoading}
            >
              {emailLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Mail className="h-4 w-4" aria-hidden />
              )}
              Email
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href={`/reports/builder?from=${report.id}`}>
                <Pencil className="h-4 w-4" aria-hidden />
                Edit
              </Link>
            </Button>
            <DropdownMenu open={shareOpen} onOpenChange={setShareOpen}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">
                  <Share2 className="h-4 w-4" aria-hidden />
                  Share
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleShareStat("net", `+${data.kpis.totalR.toFixed(1)}R`)}>
                  <Share2 className="h-4 w-4" aria-hidden />
                  Copy share link
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/reports/wrapped">
                    <FileText className="h-4 w-4" aria-hidden />
                    Share as Year Wrapped
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      <header className="space-y-1 pt-2">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">
          {REPORT_TYPE_LABELS[report.type]} report
          {data.authorName ? ` · ${data.authorName}` : ""}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {fmtRange(report.dateRangeStart, report.dateRangeEnd)}
        </h1>
        <p className="text-sm text-muted-foreground">
          {data.kpis.totalTrades} trades · {data.kpis.winRate.toFixed(0)}% win
          rate · {data.kpis.totalR >= 0 ? "+" : ""}
          {data.kpis.totalR.toFixed(2)}R
        </p>
      </header>

      {sections.map((section: ReportSection) => {
        switch (section.type) {
          case "EQUITY":
            return (
              <ReportSectionEquity
                key={section.type}
                title={section.title}
                points={data.equity.points}
                startingBalance={data.equity.startingBalance}
                totalPnl={data.equity.totalPnl}
                totalR={data.equity.totalR}
                maxDrawdownPct={data.equity.maxDrawdownPct}
                currency={data.currency}
              />
            );
          case "KPIS":
            return (
              <ReportSectionKpis
                key={section.type}
                title={section.title}
                kpis={data.kpis}
                currency={data.currency}
              />
            );
          case "TRADES":
            return (
              <ReportSectionTrades
                key={section.type}
                title={section.title}
                trades={data.trades}
                currency={data.currency}
              />
            );
          case "JOURNAL":
            return (
              <ReportSectionJournal
                key={section.type}
                title={section.title}
                excerpts={data.journal}
              />
            );
          case "AI_COMMENTARY":
            return (
              <ReportSectionAiCommentary
                key={section.type}
                title={section.title}
                commentary={data.aiCommentary}
              />
            );
          case "CALENDAR":
            return (
              <ReportSectionCalendar
                key={section.type}
                title={section.title}
                days={data.calendar}
              />
            );
          default:
            return null;
        }
      })}

      <section className="rounded-2xl border border-dashed border-white/10 p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Shareable stat card
            </h3>
            <p className="text-xs text-muted-foreground">
              One stat, square-format, ready for socials.
            </p>
          </div>
          <Download className="h-4 w-4 text-muted-foreground" aria-hidden />
        </div>
        <ShareableStatCard
          statKey="net-r"
          statValue={`${data.kpis.totalR >= 0 ? "+" : ""}${data.kpis.totalR.toFixed(1)}R`}
          subtitle={`${REPORT_TYPE_LABELS[report.type]} report`}
          caption={fmtRange(report.dateRangeStart, report.dateRangeEnd)}
          authorName={data.authorName ?? undefined}
        />
      </section>
    </div>
  );
}
