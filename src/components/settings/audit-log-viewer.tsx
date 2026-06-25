"use client";

import { useState, useTransition } from "react";
import { formatDistanceToNow } from "date-fns";
import { Loader2, ShieldCheck, ShieldAlert, History } from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AuditLogPage } from "@/lib/queries/settings";

const ACTION_LABELS: Record<string, string> = {
  "password.change": "Changed password",
  "session.revoke": "Revoked a session",
  "device.revoke": "Revoked a device",
  "apikey.add": "Added an API key",
  "apikey.revoke": "Revoked an API key",
  "notifications.update": "Updated notification settings",
  "import.commit": "Committed an import",
  "export.create": "Created a data export",
  "vault.enable": "Enabled the privacy vault",
  "vault.disable": "Disabled the privacy vault",
  "account.delete": "Scheduled account deletion",
};

function labelFor(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

interface AuditLogViewerProps {
  initial: AuditLogPage;
}

export function AuditLogViewer({ initial }: AuditLogViewerProps) {
  const [items, setItems] = useState(initial.items);
  const [cursor, setCursor] = useState<string | null>(initial.nextCursor);
  const [hasMore, setHasMore] = useState(initial.hasMore);
  const [isPending, startTransition] = useTransition();

  const loadMore = () => {
    if (!cursor) return;
    startTransition(async () => {
      const response = await fetch(
        `/api/settings/audit-log?take=20&cursor=${encodeURIComponent(cursor)}`,
      );
      if (!response.ok) return;
      const page = (await response.json()) as AuditLogPage;
      setItems((prev) => [...prev, ...page.items]);
      setCursor(page.nextCursor);
      setHasMore(page.hasMore);
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="h-4 w-4" aria-hidden />
          Audit log
        </CardTitle>
        <CardDescription>
          Append-only, tamper-evident record of account actions. Each entry is
          HMAC-signed.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No audit entries yet. Actions like password changes, API key
            updates, and exports will appear here.
          </p>
        ) : (
          <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-lg border border-white/[0.06]">
            {items.map((entry) => (
              <li key={entry.id} className="flex items-start gap-3 p-3 sm:p-4">
                <span
                  className={cn(
                    "mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md",
                    entry.verified
                      ? "bg-success/15 text-success"
                      : "bg-destructive/15 text-destructive",
                  )}
                  aria-hidden
                >
                  {entry.verified ? (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5" />
                  )}
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-foreground">
                      {labelFor(entry.action)}
                    </p>
                    <Badge variant="outline" size="sm">
                      {entry.action}
                    </Badge>
                    {!entry.verified ? (
                      <Badge variant="destructive" size="sm">
                        Tampered
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {entry.ip ?? "Unknown IP"}
                    {entry.userAgent ? ` · ${entry.userAgent.slice(0, 80)}` : ""}
                    {" · "}
                    {formatDistanceToNow(new Date(entry.createdAt), {
                      addSuffix: true,
                    })}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {hasMore ? (
          <div className="flex justify-center pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadMore}
              disabled={isPending}
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Loading…
                </>
              ) : (
                "Load more"
              )}
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
