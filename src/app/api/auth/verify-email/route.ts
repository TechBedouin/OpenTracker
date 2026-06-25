import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { accountUpdateRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { sendVerificationEmail } from "@/lib/email";
import { auth } from "@/lib/auth";

export const runtime = "nodejs";

const bodySchema = z.object({ email: z.string().email().optional() });

export async function POST(request: Request) {
  const session = await auth();
  const identifier = getClientIdentifier(request.headers);
  const limit = await accountUpdateRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Try again shortly." },
      { status: 429 }
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  let target: { id: string; email: string; name: string | null } | null = null;
  if (session?.user?.id) {
    target = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, email: true, name: true },
    });
  } else if (parsed.data.email) {
    target = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
      select: { id: true, email: true, name: true },
    });
  }

  if (!target) {
    return NextResponse.json({ ok: true });
  }

  await sendVerificationEmail({
    userId: target.id,
    email: target.email,
    name: target.name,
  });
  return NextResponse.json({ ok: true });
}
