import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { twoFactorRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { getSessions, revokeSession, getDevices, revokeDevice } from "@/lib/queries/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const [sessions, devices] = await Promise.all([getSessions(), getDevices()]);
    return NextResponse.json({ sessions, devices });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lookup failed";
    if (message === "UNAUTHENTICATED") {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

const bodySchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["session", "device"]).default("session"),
});

export async function DELETE(request: Request) {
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
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    if (parsed.data.kind === "device") {
      await revokeDevice(parsed.data.id);
    } else {
      await revokeSession(parsed.data.id);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Revoke failed";
    if (message === "UNAUTHENTICATED") {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    if (message === "SESSION_NOT_FOUND" || message === "DEVICE_NOT_FOUND") {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
    if (message === "CANNOT_REVOKE_CURRENT") {
      return NextResponse.json(
        { error: "You can't revoke your current device here. Use sign out instead." },
        { status: 400 },
      );
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

