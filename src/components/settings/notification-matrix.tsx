"use client";

import { useState, useTransition } from "react";
import { Loader2, Moon } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import type { NotificationPrefValues } from "@/lib/validators/settings";
import { NotifCategory, NotifChannel } from "@prisma/client";

interface NotificationMatrixProps {
  initial: NotificationPrefValues[];
}

const CATEGORY_LABELS: Record<NotifCategory, string> = {
  [NotifCategory.TRADE_ALERTS]: "Trade alerts",
  [NotifCategory.AI_COACH]: "AI Coach",
  [NotifCategory.RISK_ENGINE]: "Risk engine",
  [NotifCategory.REPORTS]: "Reports",
  [NotifCategory.BILLING]: "Billing",
  [NotifCategory.PRODUCT]: "Product updates",
  [NotifCategory.MARKETING]: "Marketing",
};

const CATEGORY_DESCRIPTIONS: Record<NotifCategory, string> = {
  [NotifCategory.TRADE_ALERTS]: "Trade opened, closed, drawdown breaches",
  [NotifCategory.AI_COACH]: "New analysis, coaching plans, pattern alerts",
  [NotifCategory.RISK_ENGINE]: "Risk events, lockouts, rule deviations",
  [NotifCategory.REPORTS]: "Scheduled and completed reports",
  [NotifCategory.BILLING]: "Receipts and billing lifecycle",
  [NotifCategory.PRODUCT]: "Changelog and feature announcements",
  [NotifCategory.MARKETING]: "Tips, offers, and newsletters",
};

const CHANNEL_LABELS: Record<NotifChannel, string> = {
  [NotifChannel.PUSH]: "Push",
  [NotifChannel.EMAIL]: "Email",
  [NotifChannel.IN_APP]: "In-app",
};

const ORDERED_CATEGORIES = [
  NotifCategory.TRADE_ALERTS,
  NotifCategory.AI_COACH,
  NotifCategory.RISK_ENGINE,
  NotifCategory.REPORTS,
  NotifCategory.BILLING,
  NotifCategory.PRODUCT,
  NotifCategory.MARKETING,
];

const ORDERED_CHANNELS = [NotifChannel.PUSH, NotifChannel.EMAIL, NotifChannel.IN_APP];
const QUIET_CHANNELS: NotifChannel[] = [NotifChannel.PUSH, NotifChannel.EMAIL];

export function NotificationMatrix({ initial }: NotificationMatrixProps) {
  const [prefs, setPrefs] = useState<NotificationPrefValues[]>(initial);
  const [isPending, startTransition] = useTransition();

  const find = (category: NotifCategory, channel: NotifChannel) =>
    prefs.find((p) => p.category === category && p.channel === channel);

  const persist = (next: NotificationPrefValues[]) => {
    startTransition(async () => {
      const response = await fetch("/api/settings/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences: next }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? "Could not save notification settings.");
        setPrefs(initial);
        return;
      }
      const data = (await response.json()) as { preferences: NotificationPrefValues[] };
      setPrefs(data.preferences);
    });
  };

  const toggle = (category: NotifCategory, channel: NotifChannel, enabled: boolean) => {
    const next = prefs.map((p) =>
      p.category === category && p.channel === channel ? { ...p, enabled } : p,
    );
    setPrefs(next);
    persist(next);
  };

  const quietRow = (category: NotifCategory) => find(category, NotifChannel.PUSH);
  const quietStart = quietRow(NotifCategory.TRADE_ALERTS)?.quietStart ?? "";
  const quietEnd = quietRow(NotifCategory.TRADE_ALERTS)?.quietEnd ?? "";

  const updateQuietHours = (start: string, end: string) => {
    const next = prefs.map((p) =>
      QUIET_CHANNELS.includes(p.channel)
        ? { ...p, quietStart: start || undefined, quietEnd: end || undefined }
        : p,
    );
    setPrefs(next);
    persist(next);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Delivery matrix</CardTitle>
          <CardDescription>
            Choose which notifications reach you on each channel. Changes save automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  <th className="py-2 pr-4 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Category
                  </th>
                  {ORDERED_CHANNELS.map((channel) => (
                    <th
                      key={channel}
                      className="px-3 py-2 text-center text-xs font-medium uppercase tracking-wider text-muted-foreground"
                    >
                      {CHANNEL_LABELS[channel]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ORDERED_CATEGORIES.map((category) => (
                  <tr key={category} className="border-b border-white/[0.04] last:border-0">
                    <td className="py-3 pr-4">
                      <p className="font-medium text-foreground">{CATEGORY_LABELS[category]}</p>
                      <p className="text-xs text-muted-foreground">
                        {CATEGORY_DESCRIPTIONS[category]}
                      </p>
                    </td>
                    {ORDERED_CHANNELS.map((channel) => {
                      const row = find(category, channel);
                      return (
                        <td key={channel} className="px-3 py-3 text-center">
                          <Switch
                            checked={row?.enabled ?? false}
                            onCheckedChange={(checked) => toggle(category, channel, checked)}
                            aria-label={`${CATEGORY_LABELS[category]} via ${CHANNEL_LABELS[channel]}`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Moon className="h-4 w-4" aria-hidden />
            Quiet hours
          </CardTitle>
          <CardDescription>
            Pause push and email deliveries between these times. Times use your set timezone. In-app notifications are unaffected.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              From
              <Input
                type="time"
                value={quietStart}
                onChange={(e) => updateQuietHours(e.target.value, quietEnd)}
                className="h-9 w-32"
                disabled={isPending}
              />
            </label>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              To
              <Input
                type="time"
                value={quietEnd}
                onChange={(e) => updateQuietHours(quietStart, e.target.value)}
                className="h-9 w-32"
                disabled={isPending}
              />
            </label>
            {(quietStart || quietEnd) ? (
              <button
                type="button"
                onClick={() => updateQuietHours("", "")}
                className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Clear
              </button>
            ) : null}
            {isPending ? (
              <Loader2 className={cn("h-4 w-4 animate-spin text-muted-foreground")} aria-hidden />
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
