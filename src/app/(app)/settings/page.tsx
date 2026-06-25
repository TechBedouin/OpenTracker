import type { Metadata } from "next";
import Link from "next/link";
import {
  Bell,
  Database,
  KeyRound,
  Lock,
  Palette,
  Shield,
  User,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { getProfile } from "@/lib/queries/settings";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Settings — OpenTracker",
  description: "Manage your profile, security, appearance, and data.",
};

interface SettingsSection {
  href: string;
  label: string;
  description: string;
  icon: typeof User;
}

const SECTIONS: SettingsSection[] = [
  {
    href: "/settings/profile",
    label: "Profile",
    description: "Display name, handle, bio, timezone, and avatar.",
    icon: User,
  },
  {
    href: "/settings/security",
    label: "Security",
    description: "Password, two-factor auth, sessions, and devices.",
    icon: Shield,
  },
  {
    href: "/settings/appearance",
    label: "Appearance",
    description: "Theme, accent color, density, font, and motion.",
    icon: Palette,
  },
  {
    href: "/settings/notifications",
    label: "Notifications",
    description: "Per-category delivery matrix and quiet hours.",
    icon: Bell,
  },
  {
    href: "/settings/api-keys",
    label: "API Keys",
    description: "Bring your own AI provider and broker keys.",
    icon: KeyRound,
  },
  {
    href: "/settings/data",
    label: "Data",
    description: "Import from other journals, export everything, GDPR.",
    icon: Database,
  },
  {
    href: "/settings/privacy",
    label: "Privacy",
    description: "Privacy vault, audit log, and account deletion.",
    icon: Lock,
  },
];

export default async function SettingsPage() {
  const profile = await getProfile();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Everything you need to tune OpenTracker to your workflow.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatusPill
          label="2FA"
          ok={profile.twoFactorEnabled}
          okLabel="On"
          offLabel="Off"
        />
        <StatusPill
          label="Vault"
          ok={profile.vaultEnabled}
          okLabel="On"
          offLabel="Off"
        />
        <StatusPill
          label="Email"
          ok={profile.emailVerified}
          okLabel="Verified"
          offLabel="Unverified"
        />
        <StatusPill
          label="Password"
          ok={profile.hasPassword}
          okLabel="Set"
          offLabel="Social"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {SECTIONS.map((section) => {
          const Icon = section.icon;
          return (
            <Link
              key={section.href}
              href={section.href}
              className={cn(
                "group flex items-start gap-4 rounded-xl border border-white/[0.06] bg-card/40 p-4 transition-all",
                "hover:border-white/15 hover:bg-muted/30",
              )}
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">
                  {section.label}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {section.description}
                </p>
              </div>
              <ArrowRight
                className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                aria-hidden
              />
            </Link>
          );
        })}
      </div>
    </div>
  );
}

interface StatusPillProps {
  label: string;
  ok: boolean;
  okLabel: string;
  offLabel: string;
}

function StatusPill({ label, ok, okLabel, offLabel }: StatusPillProps) {
  return (
    <Card className="p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        {ok ? (
          <ShieldCheck className="h-4 w-4 text-success" aria-hidden />
        ) : (
          <CheckCircle2 className="h-4 w-4 text-muted-foreground/50" aria-hidden />
        )}
      </div>
      <p className="mt-1 text-sm font-medium text-foreground">
        {ok ? okLabel : offLabel}
      </p>
    </Card>
  );
}
