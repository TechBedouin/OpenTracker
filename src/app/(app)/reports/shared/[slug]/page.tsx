import { notFound } from "next/navigation";
import { Sparkles } from "lucide-react";

import { getPublicWrapped } from "@/lib/queries/reports";
import { YearWrapped } from "@/components/reports/year-wrapped";

export const revalidate = 3600;

interface PageProps {
  params: { slug: string };
}

export default async function SharedWrappedPage({ params }: PageProps) {
  const data = await getPublicWrapped(params.slug);
  if (!data) {
    notFound();
  }

  return (
    <div className="fixed inset-0 z-40 -mx-4 -my-6 sm:-mx-6 lg:-mx-8">
      <YearWrapped
        data={data}
        shareUrl={`/reports/shared/${params.slug}`}
      />
      <noscript>
        <div className="flex h-full items-center justify-center p-8 text-center text-white/70">
          <div className="space-y-3">
            <Sparkles className="mx-auto h-8 w-8 text-primary" aria-hidden />
            <p>
              Year Wrapped needs JavaScript to play the cinematic. Enable it to
              watch {data.displayName}&apos;s {data.year} in trading.
            </p>
          </div>
        </div>
      </noscript>
    </div>
  );
}

export async function generateMetadata({ params }: PageProps) {
  const data = await getPublicWrapped(params.slug);
  if (!data) {
    return { title: "Year Wrapped · OpenTracker" };
  }
  const r = data.overview.totalR;
  const rLabel = `${r >= 0 ? "+" : ""}${r.toFixed(1)}R`;
  return {
    title: `${data.displayName}'s ${data.year} in trading · ${rLabel}`,
    description: `${data.volume.tradeCount} trades across ${data.volume.pairsCount} pairs. Watch the cinematic on OpenTracker.`,
    openGraph: {
      title: `${data.displayName}'s ${data.year} in trading`,
      description: `${rLabel} · ${data.volume.tradeCount} trades · ${data.volume.pairsCount} pairs`,
    },
  };
}
