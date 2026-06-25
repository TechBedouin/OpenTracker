import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { auth } from "@/lib/auth";
import { getAccountSettings, listBrokers } from "@/lib/queries/accounts";
import { Breadcrumbs } from "@/components/app/breadcrumbs";
import { Button } from "@/components/ui/button";
import { AccountSettingsForm } from "@/components/accounts/account-settings-form";

export const metadata: Metadata = {
  title: "Account settings — OpenTracker",
  description: "Edit account details, status, and balance.",
};

export const dynamic = "force-dynamic";

export default async function AccountSettingsPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await auth();
  if (!session?.user?.id) return null;

  let account;
  try {
    account = await getAccountSettings(params.id);
  } catch {
    notFound();
  }

  const brokers = await listBrokers().catch(() => []);
  const isPaused = account.status === "PAUSED";
  const isArchived = account.status === "ARCHIVED";

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Accounts", href: "/accounts" },
          { label: account.name, href: `/accounts/${account.id}` },
          { label: "Settings" },
        ]}
      />
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{account.name} settings</h1>
          <p className="text-sm text-muted-foreground">
            Edit details, status, and balance. Changes are immediate.
          </p>
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link href={`/accounts/${account.id}`}>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Back to account
          </Link>
        </Button>
      </header>

      <AccountSettingsForm
        account={account}
        brokers={brokers}
        isPaused={isPaused}
        isArchived={isArchived}
      />
    </div>
  );
}
