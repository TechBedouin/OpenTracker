import Link from "next/link";
import { notFound } from "next/navigation";

import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { getTrade } from "@/lib/queries/trades";
import { TradeDetail } from "@/components/trades/trade-detail";

export const dynamic = "force-dynamic";

interface PageProps {
  params: { id: string };
}

export default async function TradeDetailPage({ params }: PageProps) {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }
  const trade = await getTrade(params.id);
  if (!trade) {
    notFound();
  }
  return (
    <div className="space-y-4">
      <div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/trades">← All trades</Link>
        </Button>
      </div>
      <TradeDetail
        trade={trade}
        currency={trade.account.currency}
        canEdit={trade.userId === session.user.id}
      />
    </div>
  );
}
