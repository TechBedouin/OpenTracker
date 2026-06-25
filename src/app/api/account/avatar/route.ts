import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { accountUpdateRateLimit, getClientIdentifier } from "@/lib/rate-limit";

export const runtime = "nodejs";

const MAX_SIZE = 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

const bodySchema = z.object({
  dataUrl: z
    .string()
    .startsWith("data:image/")
    .max(MAX_SIZE * 2, "Avatar is too large."),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const identifier = getClientIdentifier(request.headers);
  const limit = await accountUpdateRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many uploads. Try again shortly." },
      { status: 429 }
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Avatar must be a PNG, JPEG, or WEBP under 1MB." },
      { status: 400 }
    );
  }

  const match = parsed.data.dataUrl.match(/^data:(image\/[a-z0-9+.-]+);base64,(.+)$/);
  if (!match) {
    return NextResponse.json(
      { error: "Avatar must be a base64 image data URL." },
      { status: 400 }
    );
  }
  const mime = match[1]?.toLowerCase();
  if (!mime || !ALLOWED_TYPES.has(mime)) {
    return NextResponse.json(
      { error: "Only PNG, JPEG, or WEBP are allowed." },
      { status: 400 }
    );
  }
  const buffer = Buffer.from(match[2] ?? "", "base64");
  if (buffer.byteLength === 0) {
    return NextResponse.json({ error: "Avatar is empty." }, { status: 400 });
  }
  if (buffer.byteLength > MAX_SIZE) {
    return NextResponse.json(
      { error: "Avatar must be under 1MB." },
      { status: 400 }
    );
  }

  const placeholderUrl = `pending://avatars/${session.user.id}-${Date.now()}.${mime.split("/")[1] ?? "png"}`;

  await prisma.user.update({
    where: { id: session.user.id },
    data: { image: placeholderUrl },
  });

  return NextResponse.json({
    ok: true,
    url: placeholderUrl,
    note: "Avatar upload to R2 will be wired in the storage agent.",
  });
}
