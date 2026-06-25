import { authenticator } from "otplib";
import QRCode from "qrcode";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

import { prisma } from "@/lib/db";

const ISSUER = "OpenTracker";
const BACKUP_CODE_COUNT = 10;
const BACKUP_CODE_LENGTH = 8;
const TOTP_WINDOW = 1;

authenticator.options = { window: TOTP_WINDOW };

export interface TwoFactorSecret {
  secret: string;
  uri: string;
  qrCodeDataUrl: string;
}

export async function generateTwoFactorSecret(
  email: string
): Promise<TwoFactorSecret> {
  const secret = authenticator.generateSecret();
  const uri = authenticator.keyuri(email, ISSUER, secret);
  const qrCodeDataUrl = await QRCode.toDataURL(uri, {
    margin: 1,
    width: 256,
    color: { dark: "#000000", light: "#ffffff" },
  });
  return { secret, uri, qrCodeDataUrl };
}

export function verifyTwoFactorToken(
  secret: string,
  token: string
): Promise<boolean> {
  return Promise.resolve(authenticator.verify({ token, secret }));
}

export function generateBackupCodes(): string[] {
  const codes: string[] = [];
  for (let i = 0; i < BACKUP_CODE_COUNT; i += 1) {
    const raw = randomBytes(BACKUP_CODE_LENGTH)
      .toString("base64")
      .replace(/[+/=]/g, "")
      .toUpperCase()
      .slice(0, BACKUP_CODE_LENGTH);
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4)}`);
  }
  return codes;
}

export async function hashBackupCodes(codes: string[]): Promise<string[]> {
  return Promise.all(codes.map((code) => bcrypt.hash(code.replace(/-/g, ""), 10)));
}

export async function enableTwoFactor(
  userId: string,
  secret: string,
  backupCodes: string[]
): Promise<void> {
  const hashed = await hashBackupCodes(backupCodes);
  await prisma.user.update({
    where: { id: userId },
    data: {
      twoFactorSecret: secret,
      twoFactorEnabled: true,
      twoFactorBackupCodes: JSON.stringify(hashed),
    },
  });
}

export async function disableTwoFactor(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      twoFactorSecret: null,
      twoFactorEnabled: false,
      twoFactorBackupCodes: null,
    },
  });
}

export async function getBackupCodes(userId: string): Promise<string[] | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { twoFactorBackupCodes: true },
  });
  if (!user?.twoFactorBackupCodes) return null;
  try {
    const parsed = JSON.parse(user.twoFactorBackupCodes);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function consumeBackupCode(
  userId: string,
  code: string
): Promise<boolean> {
  const hashed = await getBackupCodes(userId);
  if (!hashed || hashed.length === 0) return false;
  const normalized = code.replace(/[-\s]/g, "").toUpperCase();
  let matchedIndex = -1;
  for (let i = 0; i < hashed.length; i += 1) {
    const entry = hashed[i];
    if (!entry) continue;
    const ok = await bcrypt.compare(normalized, entry);
    if (ok) {
      matchedIndex = i;
      break;
    }
  }
  if (matchedIndex === -1) return false;
  const remaining = hashed.filter((_, i) => i !== matchedIndex);
  await prisma.user.update({
    where: { id: userId },
    data: { twoFactorBackupCodes: JSON.stringify(remaining) },
  });
  return true;
}

export const TWO_FACTOR_BACKUP_COUNT = BACKUP_CODE_COUNT;
