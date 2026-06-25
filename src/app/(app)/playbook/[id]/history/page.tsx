import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, History } from "lucide-react";

import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { SetupHistory } from "@/components/playbook/setup-history";
import { getSetup } from "@/lib/queries/playbook";

export const dynamic = "force-dynamic";

interface PageProps {
  params: { id: string };
}

export default async function SetupHistoryPage({ params }: PageProps) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const setup = await getSetup(params.id);
  if (!setup) notFound();

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href={`/playbook/${setup.id}`}>
          <ArrowLeft className="h-4 w-4" /> Back to setup
        </Link>
      </Button>
      <header>
        <p className="text-xs uppercase tracking-wider text-muted-foreground">
          Version history
        </p>
        <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <History className="h-5 w-5" /> {setup.name}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Every rule change creates a new version. Compare any two to see what
          changed and the impact on the edge.
        </p>
      </header>
      <SetupHistory
        versions={setup.versions.map((v) => ({
          id: v.id,
          version: v.version,
          changeNote: v.changeNote,
          createdAt: v.createdAt.toISOString(),
          snapshot: v.snapshot as never,
        }))}
        currentVersion={setup.currentVersion}
      />
    </div>
  );
}
