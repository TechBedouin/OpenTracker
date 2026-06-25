import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import {
  addExampleChart,
  removeExampleChart,
} from "@/lib/queries/playbook";
import { exampleChartInputSchema } from "@/lib/validators/playbook";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const userId = session.user.id;
  const json = await request.json().catch(() => null);
  const parsed = exampleChartInputSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid example data", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const example = await addExampleChart(userId, params.id, {
      chartId: parsed.data.chartId,
      outcome: parsed.data.outcome,
      grade: parsed.data.grade ?? null,
      notes: parsed.data.notes ?? null,
      takenAt: parsed.data.takenAt,
    });
    return NextResponse.json({ example }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    if (message === "Setup not found") {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const userId = session.user.id;
  const url = new URL(request.url);
  const exampleId = url.searchParams.get("exampleId") ?? url.searchParams.get("id");
  if (!exampleId) {
    return NextResponse.json({ error: "exampleId required" }, { status: 400 });
  }
  try {
    const result = await removeExampleChart(userId, params.id, exampleId);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    if (message === "Example not found") {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
