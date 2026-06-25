import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { twoFactorRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { verifyTwoFactorToken, consumeBackupCode } from "@/lib/two-factor";
import { softDeleteAccount } from "@/lib/queries/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  confirm: z.literal("DELETE", {
    errorMap: () => ({ message: "Type DELETE to confirm" }),
  }),
  password: z.string().min(1, "Enter your password to confirm"),
  code: z.string().min(6).max(8).optional(),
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
      { status: 429 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid confirmation.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      hashedPassword: true,
      twoFactorEnabled: true,
      twoFactorSecret: true,
      deletedAt: true,
    },
  });
  if (!user) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }
  if (user.deletedAt) {
    return NextResponse.json(
      { error: "This account is already scheduled for deletion." },
      { status: 400 },
    );
  }
  if (!user.hashedPassword) {
    return NextResponse.json(
      { error: "This account uses social sign-in and can't be deleted here." },
      { status: 400 },
    );
  }

  const { compare } = await import("bcryptjs");
  const passwordValid = await compare(parsed.data.password, user.hashedPassword);
  if (!passwordValid) {
    return NextResponse.json(
      { error: "Password is incorrect." },
      { status: 400 },
    );
  }

  if (user.twoFactorEnabled && user.twoFactorSecret) {
    if (!parsed.data.code) {
      return NextResponse.json(
        { error: "Enter your 2FA code to confirm deletion." },
        { status: 400 },
      );
    }
    const totpOk = await verifyTwoFactorToken(user.twoFactorSecret, parsed.data.code);
    if (!totpOk) {
      const backupOk = await consumeBackupCode(session.user.id, parsed.data.code);
      if (!backupOk) {
        return NextResponse.json(
          { error: "2FA code is incorrect." },
          { status: 400 },
        );
      }
    }
  }

  try {
    await softDeleteAccount();
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Deletion failed";
    if (message === "UNAUTHENTICATED") {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
