import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { accountUpdateRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { parseBrokerCSVString } from "@/lib/csv/parse-broker-csv";
import { csvImportSchema } from "@/lib/validators/account";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const identifier = getClientIdentifier(request.headers);
  const limit = await accountUpdateRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many operations. Slow down." },
      { status: 429 }
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = csvImportSchema.omit({ accountId: true }).safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid CSV payload.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const firstRow = parsed.data.rows[0];
  const headers = firstRow
    ? parsed.data.columnMapping
      ? Object.values(parsed.data.columnMapping).filter((v): v is string => Boolean(v))
      : Object.keys(firstRow)
    : [];
  const seen = new Set<string>();
  const orderedHeaders: string[] = [];
  for (const h of headers) {
    if (seen.has(h)) continue;
    seen.add(h);
    orderedHeaders.push(h);
  }
  const lines: string[] = [];
  if (orderedHeaders.length > 0) lines.push(orderedHeaders.join(","));
  for (const row of parsed.data.rows) {
    lines.push(
      orderedHeaders
        .map((h) => {
          const v = row[h] ?? "";
          if (v.includes(",") || v.includes("\"") || v.includes("\n")) {
            return `"${v.replace(/"/g, '""')}"`;
          }
          return v;
        })
        .join(",")
    );
  }
  const csvText = lines.join("\n");

  const result = parseBrokerCSVString(csvText, {
    columnMapping: parsed.data.columnMapping,
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.message, errors: result.errors },
      { status: 400 }
    );
  }
  return NextResponse.json({
    detectedFormat: result.detectedFormat,
    columnMapping: result.columnMapping,
    parsedTrades: result.parsedTrades,
    skippedRows: result.skippedRows,
    totalRows: result.parsedTrades.length,
    errors: result.errors,
  });
}
