import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { accountUpdateRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { getProfile, updateProfile } from "@/lib/queries/settings";
import { profileSettingsSchema } from "@/lib/validators/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const profile = await getProfile();
    return NextResponse.json(profile);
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
  const parsed = profileSettingsSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Some fields are invalid.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const updated = await updateProfile(parsed.data);
    return NextResponse.json(updated);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save profile";
    if (message === "HANDLE_TAKEN") {
      return NextResponse.json(
        { error: "That handle is already taken." },
        { status: 409 },
      );
    }
    if (message === "UNAUTHENTICATED") {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
