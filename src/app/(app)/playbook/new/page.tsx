import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";

import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { SetupForm } from "@/components/playbook/setup-form";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: { template?: string };
}

export default async function NewSetupPage({ searchParams }: PageProps) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return null;
  }

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/playbook">
          <ArrowLeft className="h-4 w-4" /> Back to Playbook
        </Link>
      </Button>
      <header>
        <p className="text-xs uppercase tracking-wider text-muted-foreground">
          New setup
        </p>
        <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <BookOpen className="h-5 w-5" /> Document your edge.
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          A setup is a contract: HTF conditions, LTF conditions, entry trigger,
          SL logic, TP logic, and a pre-trade checklist. The clearer the rules,
          the more honest the adherence score.
        </p>
      </header>
      <SetupForm mode="create" initialValues={searchParams.template ? { name: "" } : undefined} />
    </div>
  );
}
