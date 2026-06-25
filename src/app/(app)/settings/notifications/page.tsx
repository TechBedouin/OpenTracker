import type { Metadata } from "next";

import { getNotificationPreferences } from "@/lib/queries/settings";
import { NotificationMatrix } from "@/components/settings/notification-matrix";

export const metadata: Metadata = {
  title: "Notifications — OpenTracker Settings",
  description: "Per-category notification delivery matrix and quiet hours.",
};

export default async function SettingsNotificationsPage() {
  const preferences = await getNotificationPreferences();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
        <p className="text-sm text-muted-foreground">
          Choose exactly what reaches you, on which channel, and when. Toggle a
          cell to change it — changes save automatically.
        </p>
      </header>

      <NotificationMatrix initial={preferences} />
    </div>
  );
}
