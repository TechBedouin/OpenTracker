import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { auth } from "@/lib/auth";
import { listBrokers } from "@/lib/queries/accounts";
import { Button } from "@/components/ui/button";
import { Breadcrumbs } from "@/components/app/breadcrumbs";
import { AccountWizard } from "@/components/accounts/account-wizard";

export const metadata: Metadata = {
  title: "Add account — OpenTracker",
  description: "Set up a new trading account.",
};

export const dynamic = "force-dynamic";

export default async function NewAccountPage() {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  const brokers = await listBrokers().catch(() => []);

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Accounts", href: "/accounts" },
          { label: "New account" },
        ]}
      />
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Add account</h1>
          <p className="text-sm text-muted-foreground">
            Pick the account type, choose how to add it, then enter the details.
          </p>
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/accounts">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Back to accounts
          </Link>
        </Button>
      </header>

      <AccountWizard brokers={brokers} />
    </div>
  );
}
