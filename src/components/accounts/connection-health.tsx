"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, XCircle } from "lucide-react";
import type { SyncStatus } from "@prisma/client";

import { BreathingDot } from "@/components/ui/breathing-dot";
import { cn } from "@/lib/utils";

interface ConnectionHealthProps {
  status: SyncStatus;
  lastSyncAt: Date | string | null;
  className?: string;
  showLabel?: boolean;
}

function relativeTime(date: Date | string | null): string {
  if (!date) return "Never synced";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "Never synced";
  const diff = Date.now() - d.getTime();
  const seconds = Math.floor(diff / 1000);
  if (seconds < 5) return "Just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString();
}

const statusConfig: Record<
  SyncStatus,
  { label: string; tone: string; icon: React.ReactNode; dotVariant: "success" | "warning" | "destructive" | "info" | "neutral" | "primary" }
> = {
  OK: {
    label: "Synced",
    tone: "text-emerald-400",
    icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />,
    dotVariant: "success",
  },
  SYNCING: {
    label: "Syncing",
    tone: "text-sky-400",
    icon: <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />,
    dotVariant: "primary",
  },
  STALE: {
    label: "Stale",
    tone: "text-amber-400",
    icon: <AlertCircle className="h-3.5 w-3.5" aria-hidden />,
    dotVariant: "warning",
  },
  ERROR: {
    label: "Error",
    tone: "text-rose-400",
    icon: <XCircle className="h-3.5 w-3.5" aria-hidden />,
    dotVariant: "destructive",
  },
  NEVER: {
    label: "Never",
    tone: "text-muted-foreground",
    icon: <RefreshCw className="h-3.5 w-3.5" aria-hidden />,
    dotVariant: "neutral",
  },
};

export function ConnectionHealth({
  status,
  lastSyncAt,
  className,
  showLabel = true,
}: ConnectionHealthProps) {
  const config = statusConfig[status];

  return (
    <div className={cn("inline-flex items-center gap-2", className)}>
      {status === "SYNCING" ? (
        <BreathingDot
          variant={config.dotVariant}
          size="sm"
          pulseRing
          speed="fast"
        />
      ) : (
        <BreathingDot variant={config.dotVariant} size="sm" pulseRing={false} />
      )}
      {showLabel ? (
        <div className="flex min-w-0 items-center gap-1.5 text-xs">
          <span className={cn("font-medium uppercase tracking-wider", config.tone)}>
            {config.label}
          </span>
          <span className="text-muted-foreground">·</span>
          <span className="text-muted-foreground tabular-nums">
            {relativeTime(lastSyncAt)}
          </span>
        </div>
      ) : null}
    </div>
  );
}

export { relativeTime as formatRelativeSyncTime };
