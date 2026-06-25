import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { getReportData } from "@/lib/queries/reports";
import { generateReport } from "@/lib/reports/generate-report";
import {
  buildPdfPayload,
  pdfFilename,
} from "@/lib/reports/pdf-export";
import { pdfExportSchema } from "@/lib/validators/reports";
import {
  defaultSectionsForType,
  dateRangeForType,
} from "@/lib/reports/generate-report";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => ({}));
  const parsed = pdfExportSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid PDF request", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    let kpis: Awaited<ReturnType<typeof generateReport>>["kpis"] | null = null;
    let equity: Awaited<ReturnType<typeof generateReport>>["equity"] | null = null;
    let trades: Awaited<ReturnType<typeof generateReport>>["trades"] = [];
    let journal: Awaited<ReturnType<typeof generateReport>>["journal"] = [];
    let aiCommentary: Awaited<ReturnType<typeof generateReport>>["aiCommentary"] = null;
    let calendar: Awaited<ReturnType<typeof generateReport>>["calendar"] = [];
    let dateRangeStart: Date;
    let dateRangeEnd: Date;
    let type: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY" | "CUSTOM";
    let sections = parsed.data.sections;
    let branding = parsed.data.branding;
    let currency = "USD";
    let authorName: string | null = null;

    if (parsed.data.reportId) {
      const payload = await getReportData(parsed.data.reportId);
      if (!payload) {
        return NextResponse.json(
          { error: "Report not found" },
          { status: 404 }
        );
      }
      kpis = payload.data.kpis;
      equity = payload.data.equity;
      trades = payload.data.trades;
      journal = payload.data.journal;
      aiCommentary = payload.data.aiCommentary;
      calendar = payload.data.calendar;
      dateRangeStart = payload.report.dateRangeStart;
      dateRangeEnd = payload.report.dateRangeEnd;
      type = payload.report.type;
      sections = sections ?? payload.data.sections;
      branding = branding ?? payload.data.branding;
      currency = payload.data.currency;
      authorName = payload.data.authorName;
    } else {
      type = parsed.data.type ?? "CUSTOM";
      const range =
        parsed.data.dateRangeStart && parsed.data.dateRangeEnd
          ? { start: parsed.data.dateRangeStart, end: parsed.data.dateRangeEnd }
          : dateRangeForType(type);
      dateRangeStart = range.start;
      dateRangeEnd = range.end;
      const finalSections = sections ?? defaultSectionsForType(type);
      const data = await generateReport({
        userId: session.user.id,
        type,
        dateRangeStart,
        dateRangeEnd,
        sections: finalSections,
        branding,
        filters: parsed.data.filters,
      });
      kpis = data.kpis;
      equity = data.equity;
      trades = data.trades;
      journal = data.journal;
      aiCommentary = data.aiCommentary;
      calendar = data.calendar;
      currency = data.currency;
      authorName = data.authorName;
      sections = finalSections;
      branding = branding ?? data.branding;
    }

    const payload = buildPdfPayload({
      type,
      dateRangeStart,
      dateRangeEnd,
      sections: sections ?? defaultSectionsForType(type),
      branding: branding ?? {
        accent: "#3B82F6",
        showLogo: true,
        showWatermark: true,
      },
      kpis,
      equityPoints: (equity?.points ?? []).map((p) => ({
        date: p.date,
        equity: p.equity,
        drawdownPct: p.drawdownPct,
      })),
      trades: trades.map((t) => ({
        pair: t.pairLabel,
        direction: t.direction,
        entryTime: t.entryTime,
        exitTime: t.exitTime,
        pnl: t.pnl,
        pnlR: t.pnlR,
        grade: t.grade,
      })),
      journalExcerpts: journal.map((j) => ({ date: j.date, excerpt: j.excerpt })),
      aiCommentary,
      calendarDays: calendar.map((d) => ({
        date: d.date,
        netR: d.netR,
        trades: d.trades,
      })),
      currency,
      authorName: authorName ?? undefined,
    });

    const filename = pdfFilename(type, dateRangeStart);
    return NextResponse.json({
      html: payload.html,
      filename,
      sizeKb: payload.sizeKb,
      download: `/api/reports/export/pdf/download?name=${encodeURIComponent(filename)}`,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
