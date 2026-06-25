import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import {
  createSetupRecord,
  listSetups,
} from "@/lib/queries/playbook";
import { createSetupSchema } from "@/lib/validators/playbook";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const market = url.searchParams.get("market");
  const status = url.searchParams.get("status");
  const sessionParam = url.searchParams.get("session");
  const search = url.searchParams.get("search");
  const sort = url.searchParams.get("sort");
  const filters: Record<string, string> = {};
  if (market) filters.market = market;
  if (status) filters.status = status;
  if (sessionParam) filters.session = sessionParam;
  if (search) filters.search = search;
  if (sort) filters.sort = sort;
  try {
    const setups = await listSetups(filters as never);
    return NextResponse.json({ setups });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const userId = session.user.id;
  const json = await request.json().catch(() => null);
  const parsed = createSetupSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid setup data", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const data = parsed.data;
    const { setup } = await createSetupRecord(userId, {
      name: data.name,
      description: data.description ?? null,
      market: data.market,
      session: data.session,
      htfTimeframe: data.htfTimeframe ?? null,
      ltfTimeframe: data.ltfTimeframe ?? null,
      rrTarget: data.rrTarget ?? null,
      status: data.status,
      tagIds: data.tagIds ?? [],
      rules: data.rules.map((r) => ({
        category: r.category,
        order: r.order,
        field: r.field,
        operator: r.operator,
        value: r.value,
        humanText: r.humanText,
        required: r.required,
        weight: r.weight,
      })),
      checklist: data.checklist.map((c) => ({
        order: c.order,
        text: c.text,
        type: c.type,
        weight: c.weight,
        required: c.required,
        groupLabel: c.groupLabel ?? null,
      })),
    });
    return NextResponse.json({ setup }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
