import type { Metadata } from "next";

import {
  getProfile,
  getSessions,
  getDevices,
} from "@/lib/queries/settings";
import { SecurityCard } from "@/components/settings/security-card";
import { SessionsList } from "@/components/settings/sessions-list";
import { DevicesList } from "@/components/settings/devices-list";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Security — OpenTracker Settings",
  description: "Password, two-factor authentication, sessions, and devices.",
};

export default async function SettingsSecurityPage() {
  const [profile, sessions, devices] = await Promise.all([
    getProfile(),
    getSessions(),
    getDevices(),
  ]);

  const activeSessions = sessions.filter(
    (s) => new Date(s.expires).getTime() > Date.now(),
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Security</h1>
        <p className="text-sm text-muted-foreground">
          Keep your account locked down. Change your password, manage 2FA, and
          revoke sessions or devices you don&apos;t recognize.
        </p>
      </header>

      <SecurityCard
        hasPassword={profile.hasPassword}
        twoFactorEnabled={profile.twoFactorEnabled}
        email={profile.email}
      />

      <Card>
        <CardHeader>
          <CardTitle>Active sessions</CardTitle>
          <CardDescription>
            {activeSessions.length} active of {sessions.length} recorded. Revoke
            any you don&apos;t recognize.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SessionsList sessions={sessions} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Devices</CardTitle>
          <CardDescription>
            Devices that have signed in to your account. Revoking a device
            forces it to re-authenticate.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DevicesList devices={devices} />
        </CardContent>
      </Card>
    </div>
  );
}
