import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/db";
import { accountUpdateRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { passwordSchema } from "@/lib/validators";

export const runtime = "nodejs";

const bodySchema = z.object({
  token: z.string().min(20),
  password: passwordSchema,
});

export async function POST(request: Request) {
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
    return NextResponse.json(
      { error: "Invalid request. Password does not meet strength rules." },
      { status: 400 }
    );
  }

  const record = await prisma.verificationToken.findUnique({
    where: { token: parsed.data.token },
  });
  if (!record || record.expires < new Date()) {
    await prisma.verificationToken
      .delete({ where: { token: parsed.data.token } })
      .catch(() => null);
    return NextResponse.json(
      { error: "This reset link is invalid or has expired." },
      { status: 400 }
    );
  }
  if (!record.identifier.endsWith(":reset")) {
    return NextResponse.json(
      { error: "This token cannot be used to reset a password." },
      { status: 400 }
    );
  }

  const userId = record.identifier.replace(/:reset$/, "");
  const hashedPassword = await bcrypt.hash(parsed.data.password, 12);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { hashedPassword },
    }),
    prisma.userSession.deleteMany({ where: { userId } }),
    prisma.verificationToken.delete({ where: { token: parsed.data.token } }),
  ]);

  return NextResponse.json({ ok: true });
}
