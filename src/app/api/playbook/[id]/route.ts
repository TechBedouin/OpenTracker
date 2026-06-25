import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import {
  deleteSetupRecord,
  getSetup,
  updateSetupRecord,
} from "@/lib/queries/playbook";
import { updateSetupSchema } from "@/lib/validators/playbook";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const setup = await getSetup(params.id);
    if (!setup) {
      return NextResponse.json({ error: "Setup not found" }, { status: 404 });
    }
    return NextResponse.json({ setup });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const userId = session.user.id;
  const json = await request.json().catch(() => null);
  const parsed = updateSetupSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid setup update", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const data = parsed.data;
    const updated = await updateSetupRecord(userId, params.id, {
      name: data.name,
      description: data.description,
      market: data.market,
      session: data.session,
      htfTimeframe: data.htfTimeframe,
      ltfTimeframe: data.ltfTimeframe,
      rrTarget: data.rrTarget,
      status: data.status,
      retiredReason: data.retiredReason,
      tagIds: data.tagIds,
      rules: data.rules?.map((r) => ({
        category: r.category,
        order: r.order,
        field: r.field,
        operator: r.operator,
        value: r.value,
        humanText: r.humanText,
        required: r.required,
        weight: r.weight,
      })),
      checklist: data.checklist?.map((c) => ({
        order: c.order,
        text: c.text,
        type: c.type,
        weight: c.weight,
        required: c.required,
        groupLabel: c.groupLabel ?? null,
      })),
      changeNote: data.changeNote,
    });
    return NextResponse.json({ setup: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    if (message === "Setup not found") {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const userId = session.user.id;
  try {
    const result = await deleteSetupRecord(userId, params.id);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    if (message === "Setup not found") {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
