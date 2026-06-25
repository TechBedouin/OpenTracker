import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { SetupForm } from "@/components/playbook/setup-form";
import { getSetup } from "@/lib/queries/playbook";
import type { CreateSetupInput } from "@/lib/validators/playbook";

export const dynamic = "force-dynamic";

interface PageProps {
  params: { id: string };
}

export default async function EditSetupPage({ params }: PageProps) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const setup = await getSetup(params.id);
  if (!setup) notFound();

  const initialValues: Partial<CreateSetupInput> = {
    name: setup.name,
    description: setup.description ?? "",
    market: setup.market as CreateSetupInput["market"],
    session: (setup.session ?? "ANY") as CreateSetupInput["session"],
    htfTimeframe: setup.htfTimeframe,
    ltfTimeframe: setup.ltfTimeframe,
    rrTarget: setup.rrTarget,
    status: setup.status as CreateSetupInput["status"],
    rules: setup.rules.map((r) => ({
      category: r.category,
      order: r.order,
      field: r.field,
      operator: r.operator as CreateSetupInput["rules"][number]["operator"],
      value: r.value as CreateSetupInput["rules"][number]["value"],
      humanText: r.humanText,
      required: r.required,
      weight: r.weight,
    })),
    checklist: setup.checklist.map((c) => ({
      order: c.order,
      text: c.text,
      type: c.type,
      weight: c.weight,
      required: c.required,
      groupLabel: c.groupLabel,
    })),
    tagIds: setup.tags.map((t) => t.id),
  };

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href={`/playbook/${setup.id}`}>
          <ArrowLeft className="h-4 w-4" /> Back to setup
        </Link>
      </Button>
      <header>
        <p className="text-xs uppercase tracking-wider text-muted-foreground">
          Edit setup
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          {setup.name}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Editing rules or checklist items will create a new version. Previous
          versions are preserved in history.
        </p>
      </header>
      <SetupForm
        mode="edit"
        setupId={setup.id}
        initialValues={initialValues}
      />
    </div>
  );
}
