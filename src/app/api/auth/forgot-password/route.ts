import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import {
  forgotPasswordRateLimit,
  getClientIdentifier,
} from "@/lib/rate-limit";
import { sendPasswordResetEmail } from "@/lib/email";

export const runtime = "nodejs";

const bodySchema = z.object({ email: z.string().email() });

export async function POST(request: Request) {
  const identifier = getClientIdentifier(request.headers);
  const limit = await forgotPasswordRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many reset attempts. Try again later." },
      { status: 429 }
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please enter a valid email." },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase() },
    select: { id: true, email: true, name: true },
  });

  if (user) {
    await sendPasswordResetEmail({
      userId: user.id,
      email: user.email,
      name: user.name,
    });
  }

  return NextResponse.json({ ok: true });
}
