import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { accountUpdateRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { appendAuditLog } from "@/lib/settings/audit-log";
import { passwordChangeSchema } from "@/lib/validators/settings";
import {
  recordCurrentDevice,
  getRequestContextFromHeaders,
} from "@/lib/queries/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const identifier = getClientIdentifier(request.headers);
  const limit = await accountUpdateRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Try again shortly." },
      { status: 429 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = passwordChangeSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid password details.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { hashedPassword: true },
  });
  if (!user?.hashedPassword) {
    return NextResponse.json(
      { error: "This account uses social sign-in. Set a password via your provider." },
      { status: 400 },
    );
  }

  const valid = await bcrypt.compare(parsed.data.currentPassword, user.hashedPassword);
  if (!valid) {
    return NextResponse.json(
      { error: "Current password is incorrect." },
      { status: 400 },
    );
  }

  const hashed = await bcrypt.hash(parsed.data.newPassword, 12);
  const ctx = getRequestContextFromHeaders(request.headers);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: session.user.id },
      data: { hashedPassword: hashed },
    }),
    prisma.userSession.deleteMany({ where: { userId: session.user.id } }),
  ]);
  await appendAuditLog({
    userId: session.user.id,
    action: "password.change",
    ip: ctx.ip,
    userAgent: ctx.userAgent,
  });
  await recordCurrentDevice().catch(() => undefined);

  return NextResponse.json({ ok: true });
}
