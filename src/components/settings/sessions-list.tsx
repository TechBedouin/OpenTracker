"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { format, formatDistanceToNow } from "date-fns";
import { Monitor, Smartphone, Loader2, Trash2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { SessionRow } from "@/lib/queries/settings";

interface SessionsListProps {
  sessions: SessionRow[];
  onRevoked?: () => void;
}

function deviceIcon(os: string | null) {
  if (!os) return Monitor;
  if (os === "iOS" || os === "Android") return Smartphone;
  return Monitor;
}

function formatIp(ip: string | null): string {
  if (!ip) return "Unknown IP";
  return ip;
}

export function SessionsList({ sessions, onRevoked }: SessionsListProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const revoke = (id: string) => {
    setRevokingId(id);
    startTransition(async () => {
      const response = await fetch("/api/settings/sessions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, kind: "session" }),
      });
      setRevokingId(null);
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? "Could not revoke session.");
        return;
      }
      toast.success("Session revoked.");
      if (onRevoked) onRevoked();
      else router.refresh();
    });
  };

  if (sessions.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No active sessions recorded. Your current session will appear here after it is recognized.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-lg border border-white/[0.06]">
      {sessions.map((session) => {
        const Icon = deviceIcon(session.os);
        const isCurrent = session.isCurrent;
        const expired = new Date(session.expires).getTime() < Date.now();
        return (
          <li key={session.id} className="flex items-center gap-3 p-3 sm:p-4">
            <span
              className={cn(
                "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md",
                isCurrent ? "bg-primary/15 text-primary" : "bg-muted/40 text-muted-foreground",
              )}
              aria-hidden
            >
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-foreground">
                  {[session.browser, session.os].filter(Boolean).join(" · ") || "Unknown device"}
                </p>
                {isCurrent ? (
                  <Badge variant="success" size="sm">
                    <CheckCircle2 className="h-3 w-3" aria-hidden />
                    This device
                  </Badge>
                ) : null}
                {expired ? <Badge variant="warning" size="sm">Expired</Badge> : null}
              </div>
              <p className="truncate text-xs text-muted-foreground">
                {formatIp(session.ipAddress)} · signed in {formatDistanceToNow(new Date(session.createdAt), { addSuffix: true })}
              </p>
              <p className="text-[11px] text-muted-foreground/80">
                Expires {format(new Date(session.expires), "MMM d, yyyy HH:mm")}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => revoke(session.id)}
              disabled={isCurrent || isPending}
              aria-label="Revoke session"
              title={isCurrent ? "Sign out instead to end this session" : "Revoke session"}
            >
              {revokingId === session.id ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Trash2 className="h-4 w-4" aria-hidden />
              )}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
