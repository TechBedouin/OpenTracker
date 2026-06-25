import { Decimal } from "decimal.js";

import {
  REPORT_TYPE_LABELS,
  SECTION_LABELS,
  type ReportBranding,
  type ReportSection,
} from "@/lib/validators/reports";

export interface PdfReportData {
  type: keyof typeof REPORT_TYPE_LABELS;
  dateRangeStart: Date;
  dateRangeEnd: Date;
  sections: ReportSection[];
  branding: ReportBranding;
  kpis: {
    totalTrades: number;
    wins: number;
    losses: number;
    winRate: number;
    profitFactor: number;
    expectancy: number;
    totalPnl: number;
    totalR: number;
    maxDrawdownPct: number;
    avgWinR: number;
    avgLossR: number;
  };
  equityPoints: Array<{ date: string; equity: number; drawdownPct: number }>;
  trades: Array<{
    pair: string;
    direction: "LONG" | "SHORT";
    entryTime: string;
    exitTime: string | null;
    pnl: number | null;
    pnlR: number | null;
    grade: string | null;
  }>;
  journalExcerpts: Array<{ date: string; excerpt: string }>;
  aiCommentary: { headline: string; body: string } | null;
  calendarDays: Array<{ date: string; netR: number; trades: number }>;
  currency: string;
  authorName?: string;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtMoney(value: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function fmtR(value: number): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}R`;
}

function fmtPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

function fmtDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function equityPath(
  points: PdfReportData["equityPoints"],
  width: number,
  height: number
): string {
  if (points.length === 0) return `M 0 ${height} L ${width} ${height}`;
  const values = points.map((p) => p.equity);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const stepX = points.length > 1 ? width / (points.length - 1) : width;
  return points
    .map((p, i) => {
      const x = i * stepX;
      const y = height - ((p.equity - min) / span) * height;
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function renderKpis(kpis: PdfReportData["kpis"], currency: string): string {
  const rows: Array<{ label: string; value: string }> = [
    { label: "Total trades", value: String(kpis.totalTrades) },
    { label: "Win rate", value: fmtPercent(kpis.winRate) },
    { label: "Profit factor", value: kpis.profitFactor.toFixed(2) },
    { label: "Expectancy", value: fmtR(kpis.expectancy) },
    { label: "Net P&L", value: fmtMoney(kpis.totalPnl, currency) },
    { label: "Total R", value: fmtR(kpis.totalR) },
    { label: "Max drawdown", value: fmtPercent(kpis.maxDrawdownPct) },
    { label: "Avg win", value: fmtR(kpis.avgWinR) },
    { label: "Avg loss", value: fmtR(kpis.avgLossR) },
  ];
  return `<section class="kpi-grid">${rows
    .map(
      (r) =>
        `<div class="kpi"><div class="kpi-label">${escapeHtml(
          r.label
        )}</div><div class="kpi-value">${escapeHtml(r.value)}</div></div>`
    )
    .join("")}</section>`;
}

function renderEquity(
  points: PdfReportData["equityPoints"],
  accent: string
): string {
  const w = 760;
  const h = 240;
  const path = equityPath(points, w, h);
  return `<section class="page-break"><h2>Equity Curve</h2>
<svg viewBox="0 0 ${w} ${h}" class="equity-svg" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="eq" x1="0" y1="0" x2="0" y2="1">
<stop offset="0%" stop-color="${accent}" stop-opacity="0.35" />
<stop offset="100%" stop-color="${accent}" stop-opacity="0" />
</linearGradient></defs>
<path d="${path} L ${w} ${h} L 0 ${h} Z" fill="url(#eq)" />
<path d="${path}" fill="none" stroke="${accent}" stroke-width="2" />
</svg></section>`;
}

function renderTrades(trades: PdfReportData["trades"]): string {
  const rows = trades
    .slice(0, 80)
    .map(
      (t) =>
        `<tr><td>${escapeHtml(t.pair)}</td><td>${escapeHtml(
          t.direction
        )}</td><td>${escapeHtml(t.entryTime)}</td><td>${
          t.exitTime ? escapeHtml(t.exitTime) : "—"
        }</td><td class="${
          (t.pnl ?? 0) >= 0 ? "pos" : "neg"
        }">${t.pnl === null ? "—" : fmtMoney(t.pnl, "USD")}</td><td class="${
          (t.pnlR ?? 0) >= 0 ? "pos" : "neg"
        }">${t.pnlR === null ? "—" : fmtR(t.pnlR)}</td><td>${
          t.grade ? escapeHtml(t.grade) : "—"
        }</td></tr>`
    )
    .join("");
  return `<section class="page-break"><h2>Trades</h2>
<table class="trades-table"><thead><tr>
<th>Pair</th><th>Dir</th><th>Entry</th><th>Exit</th><th>P&amp;L</th><th>R</th><th>Grade</th>
</tr></thead><tbody>${rows}</tbody></table></section>`;
}

function renderJournal(
  excerpts: PdfReportData["journalExcerpts"]
): string {
  if (excerpts.length === 0) {
    return `<section><h2>Journal</h2><p class="muted">No journal entries in this period.</p></section>`;
  }
  return `<section class="page-break"><h2>Journal Excerpts</h2>${excerpts
    .map(
      (e) =>
        `<blockquote class="journal"><span class="journal-date">${escapeHtml(
          e.date
        )}</span>${escapeHtml(e.excerpt)}</blockquote>`
    )
    .join("")}</section>`;
}

function renderCommentary(
  commentary: PdfReportData["aiCommentary"]
): string {
  if (!commentary) {
    return `<section><h2>AI Commentary</h2><p class="muted">No AI commentary generated for this report.</p></section>`;
  }
  return `<section class="page-break commentary"><h2>AI Commentary</h2>
<h3>${escapeHtml(commentary.headline)}</h3><p>${escapeHtml(
    commentary.body
  )}</p></section>`;
}

function renderCalendar(
  days: PdfReportData["calendarDays"]
): string {
  if (days.length === 0) {
    return `<section><h2>Calendar</h2><p class="muted">No trading days in this period.</p></section>`;
  }
  const cells = days
    .map((d) => {
      const intensity = Math.min(1, Math.abs(d.netR) / 4);
      const positive = d.netR >= 0;
      const color = positive
        ? `rgba(16,185,129,${0.15 + intensity * 0.7})`
        : `rgba(244,63,94,${0.15 + intensity * 0.7})`;
      return `<div class="cal-cell" style="background:${color}" title="${escapeHtml(
        d.date
      )}: ${fmtR(d.netR)}"></div>`;
    })
    .join("");
  return `<section class="page-break"><h2>Calendar</h2><div class="cal-grid">${cells}</div></section>`;
}

export function generatePdfHtml(data: PdfReportData): string {
  const accent = data.branding.accent;
  const rangeLabel = `${fmtDate(data.dateRangeStart)} — ${fmtDate(
    data.dateRangeEnd
  )}`;
  const typeLabel = REPORT_TYPE_LABELS[data.type];
  const title =
    data.branding.title ?? `${typeLabel} Report · ${rangeLabel}`;
  const author = data.branding.authorName ?? data.authorName ?? "OpenTracker";

  const sectionMap: Record<string, (d: PdfReportData) => string> = {
    EQUITY: (d) => renderEquity(d.equityPoints, accent),
    KPIS: (d) => renderKpis(d.kpis, d.currency),
    TRADES: (d) => renderTrades(d.trades),
    JOURNAL: (d) => renderJournal(d.journalExcerpts),
    AI_COMMENTARY: (d) => renderCommentary(d.aiCommentary),
    CALENDAR: (d) => renderCalendar(d.calendarDays),
  };

  const body = data.sections
    .filter((s) => s.enabled)
    .map((section) => {
      const renderer = sectionMap[section.type];
      if (!renderer) return "";
      const heading =
        section.title ?? SECTION_LABELS[section.type] ?? section.type;
      const rendered = renderer(data);
      return rendered.replace(
        /<h2>(.*?)<\/h2>/,
        `<h2>${escapeHtml(heading)}</h2>`
      );
    })
    .join("\n");

  const watermark = data.branding.showWatermark
    ? `<div class="watermark">OpenTracker</div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
@page { size: A4 portrait; margin: 18mm 16mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; background: #ffffff; font-size: 13px; line-height: 1.55; }
.cover { padding: 8mm 0 10mm; border-bottom: 2px solid ${accent}; margin-bottom: 8mm; }
.eyebrow { font-size: 10px; letter-spacing: 0.22em; text-transform: uppercase; color: #64748b; margin-bottom: 6px; }
h1 { font-size: 26px; font-weight: 700; margin: 0 0 4px; color: #0f172a; }
.range { font-size: 13px; color: #475569; }
h2 { font-size: 16px; font-weight: 600; margin: 0 0 10px; color: #0f172a; }
h3 { font-size: 14px; font-weight: 600; margin: 0 0 8px; color: ${accent}; }
section { margin-bottom: 10mm; }
.page-break { break-before: page; page-break-before: always; }
.kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.kpi { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; }
.kpi-label { font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase; color: #64748b; margin-bottom: 6px; }
.kpi-value { font-size: 20px; font-weight: 700; color: #0f172a; font-variant-numeric: tabular-nums; }
.equity-svg { width: 100%; height: auto; border-radius: 12px; background: #f8fafc; }
.trades-table { width: 100%; border-collapse: collapse; font-size: 11px; }
.trades-table th { text-align: left; padding: 6px 8px; background: #f1f5f9; font-weight: 600; color: #475569; border-bottom: 1px solid #e2e8f0; }
.trades-table td { padding: 5px 8px; border-bottom: 1px solid #f1f5f9; font-variant-numeric: tabular-nums; }
.trades-table td.pos { color: #047857; }
.trades-table td.neg { color: #b91c1c; }
.journal { border-left: 3px solid ${accent}; margin: 0 0 12px; padding: 8px 14px; background: #f8fafc; border-radius: 0 8px 8px 0; font-style: italic; }
.journal-date { display: block; font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase; color: #64748b; margin-bottom: 4px; font-style: normal; }
.commentary p { color: #334155; }
.muted { color: #94a3b8; }
.cal-grid { display: grid; grid-template-columns: repeat(20, 1fr); gap: 3px; }
.cal-cell { aspect-ratio: 1; border-radius: 3px; min-height: 16px; }
.watermark { position: fixed; bottom: 8mm; right: 10mm; font-size: 9px; letter-spacing: 0.2em; text-transform: uppercase; color: #cbd5e1; }
</style></head>
<body>
<div class="cover">
<div class="eyebrow">${escapeHtml(typeLabel)} report · ${escapeHtml(
    author
  )}</div>
<h1>${escapeHtml(title)}</h1>
<div class="range">${escapeHtml(rangeLabel)}</div>
</div>
${body}
${watermark}
</body></html>`;
}

export function estimatePdfSizeKb(data: PdfReportData): number {
  const html = generatePdfHtml(data);
  return Math.ceil(new Blob([html]).size / 1024);
}

export function pdfFilename(
  type: keyof typeof REPORT_TYPE_LABELS,
  rangeStart: Date
): string {
  const stamp = rangeStart
    .toISOString()
    .slice(0, 10);
  return `opentracker-${type.toLowerCase()}-${stamp}.pdf`;
}

export type PdfExportPayload = {
  html: string;
  filename: string;
  sizeKb: number;
  mime: string;
};

export function buildPdfPayload(data: PdfReportData): PdfExportPayload {
  return {
    html: generatePdfHtml(data),
    filename: pdfFilename(data.type, data.dateRangeStart),
    sizeKb: estimatePdfSizeKb(data),
    mime: "text/html",
  };
}

export { Decimal };
