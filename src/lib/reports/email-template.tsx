import type { GeneratedReportData } from "@/lib/reports/generate-report";

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface WeeklyEmailData {
  report: GeneratedReportData;
  weekStart: string;
  weekEnd: string;
  recipient: string;
  appUrl: string;
  reportUrl: string;
  wrappedUrl?: string;
}

function fmtR(value: number): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}R`;
}

function fmtMoney(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function fmtDateShort(iso: string): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(d);
}

function sparkline(values: number[], width = 120, height = 28): string {
  if (values.length < 2) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const step = width / (values.length - 1);
  const points = values
    .map((v, i) => {
      const x = i * step;
      const y = height - ((v - min) / span) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const first = values[0] ?? 0;
  const last = values[values.length - 1] ?? 0;
  const color = last >= first ? "#10b981" : "#f43f5e";
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="display:block;margin:12px 0;">
<polyline points="${points}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" />
</svg>`;
}

export function weeklyReportEmail(input: WeeklyEmailData): {
  to: string;
  subject: string;
  html: string;
  text: string;
} {
  const { report, weekStart, weekEnd, recipient, appUrl, reportUrl } = input;
  const k = report.kpis;
  const totalR = k.totalR;
  const netPnl = k.totalPnl;
  const wins = k.wins;
  const losses = k.losses;

  const subject = `Your Week in Review — ${fmtDateShort(weekStart)}-${fmtDateShort(
    weekEnd
  )} · ${fmtR(totalR)} · ${wins}/${losses} W/L`;

  const spark = sparkline(report.equity.points.map((p) => p.cumR));

  const recentTrades = report.trades.slice(0, 5);
  const tradesList = recentTrades
    .map(
      (t) =>
        `<tr><td style="padding:6px 0;color:#d4d4d8;">${escapeHtml(
          t.pairLabel
        )} · ${escapeHtml(t.direction.toLowerCase())}</td><td style="text-align:right;padding:6px 0;color:${
          (t.pnlR ?? 0) >= 0 ? "#34d399" : "#fb7185"
        };">${t.pnlR === null ? "open" : fmtR(t.pnlR)}</td></tr>`
    )
    .join("");

  const lessonExcerpt = report.journal[0]?.excerpt ?? "";
  const ai = report.aiCommentary;

  const hero = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-bottom:24px;">
<tr><td style="background:linear-gradient(135deg,#0a1430,#0a1220);border-radius:12px;padding:24px;">
<div style="font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#6b6b75;margin-bottom:8px;">${escapeHtml(
    fmtDateShort(weekStart)
  )} — ${escapeHtml(fmtDateShort(weekEnd))}</div>
<div style="font-size:32px;font-weight:700;color:#fafafa;line-height:1.1;">${fmtR(
    totalR
  )}</div>
<div style="font-size:13px;color:#a1a1aa;margin-top:4px;">${fmtMoney(
    netPnl
  )} net · ${k.winRate.toFixed(0)}% win rate · ${k.totalTrades} trades</div>
${spark}
</td></tr></table>`;

  const tradesBlock = tradesList
    ? `<h2 style="margin:24px 0 8px 0;font-size:14px;font-weight:600;color:#fafafa;letter-spacing:0.06em;text-transform:uppercase;">Recent trades</h2>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">${tradesList}</table>`
    : "";

  const journalBlock = lessonExcerpt
    ? `<h2 style="margin:24px 0 8px 0;font-size:14px;font-weight:600;color:#fafafa;letter-spacing:0.06em;text-transform:uppercase;">From your journal</h2>
<p style="margin:0;font-size:14px;line-height:1.6;color:#d4d4d8;font-style:italic;border-left:2px solid #3b82f6;padding-left:12px;">${escapeHtml(
        lessonExcerpt
      )}</p>`
    : "";

  const aiBlock = ai
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:20px 0;background:#0e1a2e;border:1px solid #1a2a4a;border-radius:10px;">
<tr><td style="padding:16px;">
<div style="font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#3b82f6;margin-bottom:6px;">AI insight</div>
<div style="font-size:15px;font-weight:600;color:#fafafa;margin-bottom:6px;">${escapeHtml(
      ai.headline
    )}</div>
<div style="font-size:13px;line-height:1.55;color:#d4d4d8;">${escapeHtml(
      ai.body
    )}</div>
</td></tr></table>`
    : "";

  const wrappedCta = input.wrappedUrl
    ? `<div style="margin-top:12px;"><a href="${input.wrappedUrl}" style="display:inline-block;padding:10px 20px;font-size:13px;font-weight:600;color:#ffffff;text-decoration:none;background:#7c3aed;border-radius:8px;">Watch Year Wrapped →</a></div>`
    : "";

  const cta = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
<tr>
<td style="background:#3b82f6;border-radius:10px;"><a href="${reportUrl}" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">Open full report →</a></td>
</tr>
</table>${wrappedCta}`;

  const content = `${hero}${aiBlock}${tradesBlock}${journalBlock}${cta}<p style="margin-top:24px;font-size:12px;color:#6b6b75;">You are receiving this because weekly email reports are on. Manage schedules in <a href="${appUrl}/reports" style="color:#6b6b75;">Reports</a>.</p>`;

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Weekly Review</title></head>
<body style="margin:0;padding:0;background:#0a0a0c;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e7e7ea;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#0a0a0c;padding:32px 16px;">
<tr><td align="center">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="560" style="max-width:560px;background:#131316;border:1px solid #1f1f25;border-radius:16px;padding:40px;">
<tr><td>
<div style="font-size:13px;letter-spacing:0.18em;text-transform:uppercase;color:#6b6b75;margin-bottom:24px;">OpenTracker · Weekly Review</div>
${content}
</td></tr>
</table>
</td></tr>
</table></body></html>`;

  const text = `Weekly Review — ${fmtDateShort(weekStart)} to ${fmtDateShort(weekEnd)}.

${fmtR(totalR)} · ${fmtMoney(netPnl)} · ${k.winRate.toFixed(0)}% win rate · ${wins} wins / ${losses} losses.

Recent trades:
${recentTrades
  .map(
    (t) =>
      `- ${t.pairLabel} ${t.direction}: ${t.pnlR === null ? "open" : fmtR(t.pnlR)}`
  )
  .join("\n")}

${ai ? `AI insight: ${ai.headline}\n${ai.body}\n` : ""}
Open full report: ${reportUrl}
${input.wrappedUrl ? `Watch Year Wrapped: ${input.wrappedUrl}` : ""}`;

  return { to: recipient, subject, html, text };
}
