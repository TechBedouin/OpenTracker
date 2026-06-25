import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { accountUpdateRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { getApiKeys, addApiKey, revokeApiKey } from "@/lib/queries/settings";
import { createApiKeySchema } from "@/lib/validators/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const keys = await getApiKeys();
    return NextResponse.json({ keys });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lookup failed";
    if (message === "UNAUTHENTICATED") {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const identifier = getClientIdentifier(request.headers);
  const limit = await accountUpdateRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many operations. Slow down." },
      { status: 429 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = createApiKeySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid API key details.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const created = await addApiKey(parsed.data);
    return NextResponse.json({ key: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save API key";
    if (message === "UNAUTHENTICATED") {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

const deleteSchema = z.object({ id: z.string().min(1) });

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const identifier = getClientIdentifier(request.headers);
  const limit = await accountUpdateRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many operations. Slow down." },
      { status: 429 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = deleteSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "API key id is required." }, { status: 400 });
  }

  try {
    await revokeApiKey(parsed.data.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Revoke failed";
    if (message === "UNAUTHENTICATED") {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    if (message === "APIKEY_NOT_FOUND") {
      return NextResponse.json({ error: "API key not found." }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
