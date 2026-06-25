import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  enableTwoFactor,
  verifyTwoFactorToken,
  generateBackupCodes,
  consumeBackupCode,
} from "@/lib/two-factor";
import { twoFactorRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { sendTwoFactorEnabledEmail } from "@/lib/email";

export const runtime = "nodejs";

const verifySchema = z.object({
  code: z.string().min(6).max(8),
});

const challengeSchema = z.object({
  code: z.string().min(6).max(8),
});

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
  const parsed = verifySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid 6-digit code." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      twoFactorSecret: true,
      twoFactorEnabled: true,
    },
  });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
  if (user.twoFactorEnabled) {
    return NextResponse.json({ error: "2FA is already enabled." }, { status: 400 });
  }
  if (!user.twoFactorSecret) {
    return NextResponse.json(
      { error: "Start 2FA setup before verifying." },
      { status: 400 }
    );
  }

  const valid = await verifyTwoFactorToken(user.twoFactorSecret, parsed.data.code);
  if (!valid) {
    return NextResponse.json({ error: "Invalid code." }, { status: 400 });
  }

  const backupCodes = generateBackupCodes();
  await enableTwoFactor(user.id, user.twoFactorSecret, backupCodes);
  await sendTwoFactorEnabledEmail({ email: user.email, name: user.name });

  return NextResponse.json({ ok: true, backupCodes });
}

export async function PUT(request: Request) {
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
  const parsed = challengeSchema.safeParse(json);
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

  const validTotp = await verifyTwoFactorToken(
    user.twoFactorSecret,
    parsed.data.code
  );
  if (!validTotp) {
    const validBackup = await consumeBackupCode(session.user.id, parsed.data.code);
    if (!validBackup) {
      return NextResponse.json({ error: "Invalid code." }, { status: 400 });
    }
  }
  return NextResponse.json({ ok: true });
}
