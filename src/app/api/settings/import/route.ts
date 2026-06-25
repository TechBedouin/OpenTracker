import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { accountUpdateRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { parseImportCsv, sourceLabel } from "@/lib/settings/import-parsers";
import {
  createImportJob,
  completeImportJob,
  getImportJobs,
} from "@/lib/queries/settings";
import { importSchema } from "@/lib/validators/settings";
import type { ImportJobSource } from "@prisma/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const jobs = await getImportJobs();
    return NextResponse.json({ jobs });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lookup failed";
    if (message === "UNAUTHENTICATED") {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const identifier = getClientIdentifier(request.headers);
  const limit = await accountUpdateRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many imports. Slow down." },
      { status: 429 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = importSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid import request.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (parsed.data.mode === "commit") {
    const { jobId, mapping: commitMapping } = parsed.data;
    try {
      const job = await getImportJobs(50);
      const found = job.find((j) => j.id === jobId);
      if (!found) {
        return NextResponse.json({ error: "Import job not found." }, { status: 404 });
      }
      const mapping =
        commitMapping ?? (found.mapping && typeof found.mapping === "object" ? found.mapping : undefined);
      const rowCount =
        mapping && typeof mapping === "object" && "rowCount" in mapping
          ? Number((mapping as { rowCount: number }).rowCount) ?? found.rowCount
          : found.rowCount;
      await completeImportJob(jobId, rowCount, mapping);
      return NextResponse.json({ ok: true, jobId, rowCount });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Import commit failed";
      if (message === "IMPORT_JOB_NOT_FOUND") {
        return NextResponse.json({ error: "Import job not found." }, { status: 404 });
      }
      return NextResponse.json({ error: message }, { status: 500 });
    }
  }

  const { source, fileName, csvText } = parsed.data;
  const result = parseImportCsv(csvText, source as ImportJobSource);
  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        source: sourceLabel(result.detectedSource),
        detectedSource: result.detectedSource,
        message: result.message ?? "Could not parse file.",
        headers: result.headers,
        columnMapping: result.columnMapping,
        confidence: result.confidence,
      },
      { status: 400 },
    );
  }

  try {
    const jobId = await createImportJob({
      source: result.detectedSource,
      status: "PREVIEW",
      rowCount: result.rowCount,
      mapping: {
        detectedSource: result.detectedSource,
        columnMapping: result.columnMapping,
        headers: result.headers,
        fileName: fileName ?? null,
        rowCount: result.rowCount,
        confidence: result.confidence,
      },
    });
    return NextResponse.json({
      ok: true,
      jobId,
      source: sourceLabel(result.detectedSource),
      detectedSource: result.detectedSource,
      headers: result.headers,
      columnMapping: result.columnMapping,
      preview: result.preview,
      rowCount: result.rowCount,
      skippedRows: result.skippedRows,
      errors: result.errors,
      confidence: result.confidence,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Import failed";
    if (message === "UNAUTHENTICATED") {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
