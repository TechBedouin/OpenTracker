import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { disableTwoFactor, verifyTwoFactorToken } from "@/lib/two-factor";
import { twoFactorRateLimit, getClientIdentifier } from "@/lib/rate-limit";

export const runtime = "nodejs";

const bodySchema = z.object({ code: z.string().min(6).max(8) });

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const identifier = getClientIdentifier(request.headers);
  const limit = await twoFactorRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Try again later." },
      { status: 429 }
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid code." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { twoFactorEnabled: true, twoFactorSecret: true },
  });
  if (!user?.twoFactorEnabled || !user.twoFactorSecret) {
    return NextResponse.json({ error: "2FA is not enabled." }, { status: 400 });
  }

  const valid = await verifyTwoFactorToken(user.twoFactorSecret, parsed.data.code);
  if (!valid) {
    return NextResponse.json({ error: "Invalid code." }, { status: 400 });
  }

  await disableTwoFactor(session.user.id);
  return NextResponse.json({ ok: true });
}
