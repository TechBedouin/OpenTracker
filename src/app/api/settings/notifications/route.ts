import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { accountUpdateRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from "@/lib/queries/settings";
import { notificationMatrixSchema } from "@/lib/validators/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const preferences = await getNotificationPreferences();
    return NextResponse.json({ preferences });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lookup failed";
    if (message === "UNAUTHENTICATED") {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const identifier = getClientIdentifier(request.headers);
  const limit = await accountUpdateRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many updates. Slow down." },
      { status: 429 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = notificationMatrixSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid notification settings.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    await updateNotificationPreferences(parsed.data.preferences);
    const preferences = await getNotificationPreferences();
    return NextResponse.json({ preferences });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save notifications";
    if (message === "UNAUTHENTICATED") {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
