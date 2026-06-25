import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { signInRateLimit, getClientIdentifier } from "@/lib/rate-limit";

export const runtime = "nodejs";

const bodySchema = z.object({ email: z.string().email() });

export async function POST(request: Request) {
  const identifier = getClientIdentifier(request.headers);
  const limit = await signInRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Try again later." },
      { status: 429 }
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ exists: false });
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase() },
    select: { twoFactorEnabled: true },
  });
  if (!user) {
    return NextResponse.json({ exists: false, twoFactorEnabled: false });
  }
  return NextResponse.json({ exists: true, twoFactorEnabled: user.twoFactorEnabled });
}
