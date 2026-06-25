import { notFound } from "next/navigation";

import { auth } from "@/lib/auth";
import { getReportData } from "@/lib/queries/reports";
import { ReportViewer } from "@/components/reports/report-viewer";

export const dynamic = "force-dynamic";

interface PageProps {
  params: { id: string };
}

export default async function ReportViewPage({ params }: PageProps) {
  const session = await auth();
  if (!session?.user?.id) {
    notFound();
  }
  const payload = await getReportData(params.id);
  if (!payload) {
    notFound();
  }

  return (
    <ReportViewer
      report={{
        id: payload.report.id,
        type: payload.report.type,
        dateRangeStart: payload.report.dateRangeStart,
        dateRangeEnd: payload.report.dateRangeEnd,
      }}
      data={payload.data}
    />
  );
}
