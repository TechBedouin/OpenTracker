import Link from "next/link";
import { notFound } from "next/navigation";

import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import {
  getTrade,
  listAccounts,
  listRecentTags,
  listSetups,
} from "@/lib/queries/trades";
import { TradeForm } from "@/components/trades/trade-form";
import type { UploadedScreenshot } from "@/components/trades/screenshot-upload";

export const dynamic = "force-dynamic";

interface PageProps {
  params: { id: string };
}

export default async function EditTradePage({ params }: PageProps) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return null;
  }
  const trade = await getTrade(params.id);
  if (!trade) {
    notFound();
  }
  if (trade.userId !== userId) {
    notFound();
  }

  const [accountsRaw, setups, recentTags] = await Promise.all([
    listAccounts(),
    listSetups(),
    listRecentTags(20),
  ]);
  const accounts = accountsRaw.map((a) => ({
    id: a.id,
    name: a.name,
    currency: a.currency,
    currentBalance:
      a.currentBalance !== null && a.currentBalance !== undefined
        ? Number(a.currentBalance)
        : null,
  }));

  const screenshots: UploadedScreenshot[] = trade.tradeScreenshots.map(
    (link) => ({
      id: link.screenshot.id,
      url: link.screenshot.originalKey ?? "",
      width: link.screenshot.width,
      height: link.screenshot.height,
      fileSize: link.screenshot.fileSize,
      mimeType: link.screenshot.mimeType,
      role: link.role,
    })
  );

  const isClosed = trade.status === "CLOSED";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/trades/${trade.id}`}>← Back to trade</Link>
        </Button>
        {isClosed ? (
          <p className="rounded-md border border-warning/30 bg-warning/10 px-3 py-1.5 text-xs text-warning">
            Closed trade — entry, SL, and entry time are immutable.
          </p>
        ) : null}
      </div>
      <header>
        <p className="text-xs uppercase tracking-wider text-muted-foreground">
          Edit trade
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          {isClosed ? "Annotate outcome" : "Refine the entry"}
        </h1>
        <p className="text-sm text-muted-foreground">
          Every save writes a row to your edit log. The form is pre-filled —
          edit and save.
        </p>
      </header>
      <TradeForm
        mode="edit"
        tradeId={trade.id}
        accounts={accounts}
        setups={setups}
        recentTags={recentTags.map((t) => t.name)}
        initialScreenshots={screenshots}
        defaultValues={{
          accountId: trade.accountId,
          setupId: trade.setupId,
          pair: trade.pair as never,
          direction: trade.direction as never,
          session: trade.session as never,
          status: trade.status as never,
          entry: Number(trade.entry).toString(),
          stopLoss: Number(trade.stopLoss).toString(),
          takeProfit: trade.takeProfit ? Number(trade.takeProfit).toString() : undefined,
          exit: trade.exit ? Number(trade.exit).toString() : undefined,
          lotSize: Number(trade.lotSize).toString(),
          riskPct: Number(trade.riskPct).toString(),
          riskAmount: trade.riskAmount ? Number(trade.riskAmount).toString() : undefined,
          rrPlanned: trade.rrPlanned ? Number(trade.rrPlanned).toString() : undefined,
          rrActual: trade.rrActual ? Number(trade.rrActual).toString() : undefined,
          pips: trade.pips ? Number(trade.pips).toString() : undefined,
          pnl: trade.pnl ? Number(trade.pnl).toString() : undefined,
          pnlR: trade.pnlR ? Number(trade.pnlR).toString() : undefined,
          htfBias: trade.htfBias as never,
          ltfSetup: trade.ltfSetup,
          whyITookThis: trade.whyITookThis,
          confidenceEntry: trade.confidenceEntry,
          emotionEntry: trade.emotionEntry as never,
          emotionMid: trade.emotionMid as never,
          emotionClose: trade.emotionClose as never,
          regretScore: trade.regretScore,
          wouldTakeAgain: trade.wouldTakeAgain,
          lessonsLearned: trade.lessonsLearned,
          tags: trade.tags,
          preFlightPassed: trade.preFlightPassed,
          preFlightSkips: trade.preFlightSkips as never,
          grade: trade.grade as never,
          entryTime: trade.entryTime,
          exitTime: trade.exitTime,
        }}
      />
    </div>
  );
}
