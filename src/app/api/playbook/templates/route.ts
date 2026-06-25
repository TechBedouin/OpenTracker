import { NextResponse } from "next/server";

import { listTemplates } from "@/lib/playbook/templates";

export const runtime = "nodejs";

export async function GET() {
  const templates = listTemplates();
  return NextResponse.json({ templates });
}
