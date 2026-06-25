import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listTags } from "@/lib/queries/charts";
import { tagCreateSchema } from "@/lib/validators/chart";

export const runtime = "nodejs";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const url = new URL(request.url);
    const category = url.searchParams.get("category") ?? undefined;
    const tags = await listTags(category ?? undefined);
    return NextResponse.json({ tags });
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
  const json = await request.json().catch(() => null);
  const parsed = tagCreateSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid tag", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const slug = parsed.data.slug || slugify(parsed.data.name);
    const existing = await prisma.tag.findFirst({
      where: { userId: session.user.id, slug },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "A tag with that name already exists" },
        { status: 409 }
      );
    }
    const tag = await prisma.tag.create({
      data: {
        userId: session.user.id,
        name: parsed.data.name,
        slug,
        color: parsed.data.color ?? null,
        category: parsed.data.category,
        parentId: parsed.data.parentId ?? null,
      },
    });
    return NextResponse.json({ tag }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
