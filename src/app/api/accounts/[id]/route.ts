import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { accountUpdateRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import {
  deleteAccount,
  getAccount,
  updateAccount,
} from "@/lib/queries/accounts";
import { updateAccountSchema } from "@/lib/validators/account";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const account = await getAccount(params.id);
    return NextResponse.json(account);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lookup failed";
    if (message === "ACCOUNT_NOT_FOUND") {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const identifier = getClientIdentifier(request.headers);
  const limit = await accountUpdateRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many updates. Slow down." },
      { status: 429 }
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = updateAccountSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid account data.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const updated = await updateAccount(params.id, parsed.data);
    return NextResponse.json(updated);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Update failed";
    if (message === "ACCOUNT_NOT_FOUND") {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const identifier = getClientIdentifier(request.headers);
  const limit = await accountUpdateRateLimit.check(identifier);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many operations. Slow down." },
      { status: 429 }
    );
  }

  try {
    await deleteAccount(params.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Delete failed";
    if (message === "ACCOUNT_NOT_FOUND") {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
