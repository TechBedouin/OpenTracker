import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { accountUpdateRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import {
  createAccount,
  listAccounts,
  listArchivedAccounts,
} from "@/lib/queries/accounts";
import { createAccountSchema } from "@/lib/validators/account";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const url = new URL(request.url);
  const includeArchived = url.searchParams.get("includeArchived") === "1";
  const accounts = await listAccounts();
  const archived = includeArchived ? await listArchivedAccounts() : [];
  return NextResponse.json({ accounts, archived });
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
      { error: "Too many account operations. Slow down." },
      { status: 429 }
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = createAccountSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid account data.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const created = await createAccount(parsed.data);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not create account";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
