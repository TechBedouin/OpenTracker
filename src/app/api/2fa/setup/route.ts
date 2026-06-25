import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateTwoFactorSecret } from "@/lib/two-factor";
import { twoFactorRateLimit, getClientIdentifier } from "@/lib/rate-limit";

export const runtime = "nodejs";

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

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { email: true, twoFactorEnabled: true },
  });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
  if (user.twoFactorEnabled) {
    return NextResponse.json(
      { error: "2FA is already enabled. Disable it first to re-enroll." },
      { status: 400 }
    );
  }

  const { secret, qrCodeDataUrl } = await generateTwoFactorSecret(user.email);

  await prisma.user.update({
    where: { id: session.user.id },
    data: { twoFactorSecret: secret },
  });

  return NextResponse.json({ secret, qrCodeDataUrl });
}
