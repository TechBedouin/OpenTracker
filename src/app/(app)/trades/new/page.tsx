import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listAccounts, listRecentTags, listSetups } from "@/lib/queries/trades";
import { TradeForm } from "@/components/trades/trade-form";

export const dynamic = "force-dynamic";

export default async function NewTradePage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return null;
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

  if (accounts.length === 0) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm">
          <Link href="/trades">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back to trades
          </Link>
        </Button>
        <Card>
          <CardHeader>
            <CardTitle>Add an account first</CardTitle>
            <CardDescription>
              You need at least one trading account to log a trade. Once you
              create one, come back to log your setup.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/account">Go to accounts</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm">
        <Link href="/trades">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to trades
        </Link>
      </Button>
      <header>
        <p className="text-xs uppercase tracking-wider text-muted-foreground">
          New trade
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          Log a trade, in your own words.
        </h1>
        <p className="text-sm text-muted-foreground">
          The form below is a teaching surface. Take 90 seconds; future-you
          will replay this in 6 months.
        </p>
      </header>
      <TradeForm
        mode="create"
        accounts={accounts}
        setups={setups}
        recentTags={recentTags.map((t) => t.name)}
        defaultValues={{
          accountId: accounts[0]?.id,
          status: "OPEN",
        }}
      />
    </div>
  );
}
