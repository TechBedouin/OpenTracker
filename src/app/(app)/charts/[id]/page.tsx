import Link from "next/link";
import { notFound } from "next/navigation";

import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { getChart, listTags } from "@/lib/queries/charts";
import { ChartDetail } from "@/components/charts/chart-detail";

export const dynamic = "force-dynamic";

interface PageProps {
  params: { id: string };
}

export default async function ChartDetailPage({ params }: PageProps) {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }
  const chart = await getChart(params.id);
  if (!chart) {
    notFound();
  }
  const tags = await listTags();
  return (
    <div className="space-y-4">
      <div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/charts">← All charts</Link>
        </Button>
      </div>
      <ChartDetail
        chart={{
          ...chart,
          capturedAt: chart.capturedAt,
          uploadedAt: chart.uploadedAt,
          aiAnalyzedAt: chart.aiAnalyzedAt,
          annotations: chart.annotations,
          detections: chart.detections.map((d) => ({
            id: d.id,
            type: d.type,
            bbox: d.bbox,
            confidence: d.confidence,
            priceLevel: d.priceLevel ? d.priceLevel.toString() : null,
            timeframe: d.timeframe,
            accepted: d.accepted,
            rejected: d.rejected,
          })),
          tradeLinks: chart.tradeLinks.map((link) => ({
            id: link.id,
            role: link.role,
            order: link.order,
            trade: {
              id: link.trade.id,
              pair: link.trade.pair,
              direction: link.trade.direction,
              entryTime: link.trade.entryTime,
              pnl: link.trade.pnl ? link.trade.pnl.toString() : null,
              pnlR: link.trade.pnlR ? link.trade.pnlR.toString() : null,
              status: link.trade.status,
            },
          })),
        }}
        canEdit={chart.userId === session.user.id}
        availableTags={tags.map((t) => ({
          id: t.id,
          name: t.name,
          slug: t.slug,
          color: t.color,
          category: t.category,
        }))}
      />
    </div>
  );
}
