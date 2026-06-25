import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listCollections } from "@/lib/queries/charts";
import { collectionCreateSchema } from "@/lib/validators/chart";

export const runtime = "nodejs";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const collections = await listCollections();
    return NextResponse.json({ collections });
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
  const parsed = collectionCreateSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid collection", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const collection = await prisma.collection.create({
      data: {
        userId: session.user.id,
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        isSmart: parsed.data.isSmart,
        queryJson:
          parsed.data.queryJson && Object.keys(parsed.data.queryJson).length > 0
            ? (parsed.data.queryJson as object)
            : undefined,
        screenshots:
          parsed.data.screenshotIds && parsed.data.screenshotIds.length > 0
            ? { connect: parsed.data.screenshotIds.map((id) => ({ id })) }
            : undefined,
      },
      include: {
        _count: { select: { screenshots: true } },
      },
    });
    return NextResponse.json({ collection }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
