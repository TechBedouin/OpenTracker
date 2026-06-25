import { createHmac, timingSafeEqual, scryptSync } from "node:crypto";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import type { Prisma, AuditLog } from "@prisma/client";

const AUDIT_SALT = "opentracker:audit-hmac:v1";
const KEY_LEN = 32;

function getSigningKey(): string {
  const secret = env.NEXTAUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) {
    if (env.NODE_ENV === "production") {
      throw new Error("Audit log signing key is not configured");
    }
    return scryptSync("opentracker-dev-audit-key", AUDIT_SALT, KEY_LEN).toString("hex");
  }
  return scryptSync(secret, AUDIT_SALT, KEY_LEN).toString("hex");
}

export interface AuditEntryInput {
  userId: string;
  action: string;
  resource?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown> | null;
}

function canonicalMessage(input: {
  userId: string | null;
  action: string;
  resource: string | null;
  ip: string | null;
  userAgent: string | null;
  metadata: string;
  createdAt: string;
}): string {
  return [
    input.userId ?? "",
    input.action,
    input.resource ?? "",
    input.ip ?? "",
    input.userAgent ?? "",
    input.metadata,
    input.createdAt,
  ].join("|");
}

function computeHmac(message: string): string {
  return createHmac("sha256", getSigningKey()).update(message).digest("hex");
}

export async function appendAuditLog(input: AuditEntryInput): Promise<AuditLog> {
  const createdAt = new Date();
  const metadataJson = input.metadata ? JSON.stringify(input.metadata) : "";
  const hmac = computeHmac(
    canonicalMessage({
      userId: input.userId,
      action: input.action,
      resource: input.resource ?? null,
      ip: input.ip ?? null,
      userAgent: input.userAgent ?? null,
      metadata: metadataJson,
      createdAt: createdAt.toISOString(),
    }),
  );

  return prisma.auditLog.create({
    data: {
      userId: input.userId,
      action: input.action,
      resource: input.resource ?? null,
      ip: input.ip ?? null,
      userAgent: input.userAgent ?? null,
      metadata: input.metadata
        ? (input.metadata as Prisma.InputJsonValue)
        : undefined,
      hmac,
      createdAt,
    },
  });
}

export function verifyAuditHmac(entry: {
  userId: string | null;
  action: string;
  resource: string | null;
  ip: string | null;
  userAgent: string | null;
  metadata: unknown;
  hmac: string;
  createdAt: Date;
}): boolean {
  if (!entry.hmac) return false;
  const metadataJson =
    entry.metadata && typeof entry.metadata === "object"
      ? JSON.stringify(entry.metadata)
      : "";
  const expected = computeHmac(
    canonicalMessage({
      userId: entry.userId,
      action: entry.action,
      resource: entry.resource,
      ip: entry.ip,
      userAgent: entry.userAgent,
      metadata: metadataJson,
      createdAt: entry.createdAt.toISOString(),
    }),
  );
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(entry.hmac, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function maskSensitiveValue(value: string, keep = 4): string {
  if (value.length <= keep) return "•".repeat(value.length);
  return `${value.slice(0, keep)}${"•".repeat(Math.min(value.length - keep, 12))}`;
}
