import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/db";
import {
  getClientIdentifier,
  signUpRateLimit,
} from "@/lib/rate-limit";
import { sendVerificationEmail } from "@/lib/email";
import { signUpSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const identifier = getClientIdentifier(request.headers);
  const limit = await signUpRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many sign-up attempts. Try again later." },
      { status: 429 }
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = signUpSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid sign-up details." },
      { status: 400 }
    );
  }
  const { name, email, password } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json(
      { error: "An account with that email already exists." },
      { status: 409 }
    );
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const handle = await ensureHandle(name);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      handle,
      hashedPassword,
      timezone: "UTC",
      locale: "en-US",
      currency: "USD",
    },
    select: { id: true, name: true, email: true },
  });

  await sendVerificationEmail({
    userId: user.id,
    email: user.email,
    name: user.name,
  });

  return NextResponse.json({ ok: true, userId: user.id });
}

async function ensureHandle(name: string): Promise<string> {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "")
    .slice(0, 24) || "trader";
  for (let i = 0; i < 10; i += 1) {
    const candidate = i === 0 ? base : `${base}${i}`;
    const exists = await prisma.user.findUnique({
      where: { handle: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }
  return `${base}${Math.random().toString(36).slice(2, 8)}`;
}
