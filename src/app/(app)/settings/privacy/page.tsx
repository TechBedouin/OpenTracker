import type { Metadata } from "next";

import {
  getProfile,
  getAuditLogs,
  setVaultPassphrase,
  verifyVaultPassphrase,
  disableVault,
} from "@/lib/queries/settings";
import { PrivacyVault } from "@/components/settings/privacy-vault";
import { AuditLogViewer } from "@/components/settings/audit-log-viewer";
import { DangerZone } from "@/components/settings/danger-zone";

export const metadata: Metadata = {
  title: "Privacy — OpenTracker Settings",
  description: "Privacy vault, audit log, and account deletion.",
};

interface VaultResult {
  ok: boolean;
  error?: string;
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

async function setVaultAction(passphrase: string): Promise<VaultResult> {
  try {
    await setVaultPassphrase(passphrase);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, "Could not enable vault.") };
  }
}

async function changeVaultAction(
  current: string,
  next: string,
): Promise<VaultResult> {
  try {
    const ok = await verifyVaultPassphrase(current);
    if (!ok) return { ok: false, error: "Current passphrase is incorrect." };
    await setVaultPassphrase(next);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, "Could not change passphrase.") };
  }
}

async function disableVaultAction(current: string): Promise<VaultResult> {
  try {
    const ok = await verifyVaultPassphrase(current);
    if (!ok) return { ok: false, error: "Current passphrase is incorrect." };
    await disableVault();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, "Could not disable vault.") };
  }
}

export default async function SettingsPrivacyPage() {
  const [profile, auditPage] = await Promise.all([
    getProfile(),
    getAuditLogs({ take: 20 }),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Privacy</h1>
        <p className="text-sm text-muted-foreground">
          Control who can see your most sensitive entries, review every action
          taken on your account, and manage deletion.
        </p>
      </header>

      <PrivacyVault
        enabled={profile.vaultEnabled}
        setVault={setVaultAction}
        changeVault={changeVaultAction}
        disableVault={disableVaultAction}
      />

      <AuditLogViewer initial={auditPage} />

      <DangerZone
        hasPassword={profile.hasPassword}
        twoFactorEnabled={profile.twoFactorEnabled}
      />
    </div>
  );
}
