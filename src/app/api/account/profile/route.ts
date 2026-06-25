import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { accountUpdateRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { profileSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      handle: true,
      bio: true,
      timezone: true,
      locale: true,
      currency: true,
      image: true,
      emailVerified: true,
    },
  });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
  return NextResponse.json(user);
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const identifier = getClientIdentifier(request.headers);
  const limit = await accountUpdateRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many updates. Slow down." },
      { status: 429 }
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = profileSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Some fields are invalid.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { name, handle, bio, timezone, locale, currency } = parsed.data;
  const normalizedHandle = handle && handle.length > 0 ? handle : null;

  if (normalizedHandle) {
    const conflict = await prisma.user.findFirst({
      where: { handle: normalizedHandle, NOT: { id: session.user.id } },
      select: { id: true },
    });
    if (conflict) {
      return NextResponse.json(
        { error: "That handle is already taken." },
        { status: 409 }
      );
    }
  }

  const updated = await prisma.user.update({
    where: { id: session.user.id },
    data: {
      name,
      handle: normalizedHandle,
      bio: bio && bio.length > 0 ? bio : null,
      timezone,
      locale,
      currency,
    },
    select: {
      id: true,
      name: true,
      email: true,
      handle: true,
      bio: true,
      timezone: true,
      locale: true,
      currency: true,
      image: true,
    },
  });

  return NextResponse.json(updated);
}
