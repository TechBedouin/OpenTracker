import { FileText } from "lucide-react";

import { ReportBuilder } from "@/components/reports/report-builder";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Record<string, string | string[] | undefined>;
}

export default function ReportBuilderPage({ searchParams }: PageProps) {
  const from =
    typeof searchParams.from === "string" ? searchParams.from : undefined;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
          <FileText className="h-3.5 w-3.5" aria-hidden />
          Report builder
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">
          Build a custom report
        </h1>
        <p className="text-sm text-muted-foreground">
          Drag sections onto the canvas, pick a date range, brand it, and
          generate. Save as a template to schedule it later.
        </p>
      </header>
      <ReportBuilder key={from ?? "new"} initial={undefined} />
    </div>
  );
}
