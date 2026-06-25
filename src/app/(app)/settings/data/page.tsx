import type { Metadata } from "next";
import { format } from "date-fns";

import { getImportJobs, getExportJobs } from "@/lib/queries/settings";
import { ImportWizard } from "@/components/settings/import-wizard";
import { ExportButton } from "@/components/settings/export-button";
import { sourceLabel } from "@/lib/settings/import-parsers";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Data — OpenTracker Settings",
  description: "Import from other journals, export everything, GDPR controls.",
};

function statusVariant(status: string): "success" | "warning" | "outline" {
  if (status === "COMMITTED" || status === "READY") return "success";
  if (status === "FAILED" || status === "CANCELLED") return "warning";
  return "outline";
}

export default async function SettingsDataPage() {
  const [importJobs, exportJobs] = await Promise.all([
    getImportJobs(10),
    getExportJobs(10),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Data</h1>
        <p className="text-sm text-muted-foreground">
          Bring your history from another journal, or take everything with you.
          Your data is yours.
        </p>
      </header>

      <ImportWizard />

      <ExportButton recentJobs={exportJobs} />

      {importJobs.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Recent imports</CardTitle>
            <CardDescription>
              Your latest import jobs and their status.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-lg border border-white/[0.06]">
              {importJobs.map((job) => (
                <li
                  key={job.id}
                  className="flex items-center justify-between gap-3 p-3 text-sm sm:p-4"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">
                      {sourceLabel(job.source)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {job.rowCount} rows ·{" "}
                      {format(new Date(job.startedAt), "MMM d, yyyy HH:mm")}
                      {job.completedAt
                        ? ` · done ${format(new Date(job.completedAt), "MMM d")}`
                        : ""}
                    </p>
                  </div>
                  <Badge variant={statusVariant(job.status)} size="sm">
                    {job.status}
                  </Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>GDPR &amp; your data</CardTitle>
          <CardDescription>
            OpenTracker is open source. You can export or delete everything at
            any time.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            The JSON export above includes every entity tied to your account
            with foreign keys resolved — trades, screenshots, journal entries,
            accounts, settings, and audit log.
          </p>
          <p>
            Account deletion starts a 30-day soft-delete window. Sign in during
            that period to recover; after that, all data is permanently erased
            and only an anonymized audit record is retained.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
