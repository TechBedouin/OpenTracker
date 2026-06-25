import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { accountUpdateRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import {
  getThemePreference,
  updateThemePreference,
  themeTokensForCurrentUser,
} from "@/lib/queries/settings";
import { themeSettingsSchema } from "@/lib/validators/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const pref = await getThemePreference();
    return NextResponse.json(themeTokensForCurrentUser(pref));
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
  const parsed = themeSettingsSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid theme settings.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const pref = await updateThemePreference(parsed.data);
    return NextResponse.json(themeTokensForCurrentUser(pref));
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save theme";
    if (message === "UNAUTHENTICATED") {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
