import { redirect } from "next/navigation";
import { Sparkles } from "lucide-react";

import { auth } from "@/lib/auth";
import { getWrappedData } from "@/lib/queries/reports";
import { YearWrapped } from "@/components/reports/year-wrapped";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Record<string, string | string[] | undefined>;
}

export default async function YearWrappedPage({ searchParams }: PageProps) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  const now = new Date();
  const defaultYear = now.getFullYear() - 1;
  const yearRaw =
    typeof searchParams.year === "string"
      ? Number(searchParams.year)
      : defaultYear;
  const year = Number.isFinite(yearRaw) ? yearRaw : defaultYear;

  const data = await getWrappedData(year);

  return (
    <div className="fixed inset-0 z-40 -mx-4 -my-6 sm:-mx-6 lg:-mx-8">
      <YearWrapped data={data} shareUrl={`/reports/shared/wrapped-${year}-${session.user.id.slice(-8)}`} />
      <noscript>
        <div className="flex h-full items-center justify-center p-8 text-center text-white/70">
          <div className="space-y-3">
            <Sparkles className="mx-auto h-8 w-8 text-primary" aria-hidden />
            <p>
              Year Wrapped needs JavaScript to play the cinematic. Enable it to
              watch your {year} in trading.
            </p>
          </div>
        </div>
      </noscript>
    </div>
  );
}
