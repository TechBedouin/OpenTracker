"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { Monitor, Smartphone, Loader2, Ban, CheckCircle2, MapPin } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { DeviceRow } from "@/lib/queries/settings";

interface DevicesListProps {
  devices: DeviceRow[];
  onRevoked?: () => void;
}

function deviceIcon(os: string | null) {
  if (!os) return Monitor;
  if (os === "iOS" || os === "Android") return Smartphone;
  return Monitor;
}

export function DevicesList({ devices, onRevoked }: DevicesListProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const revoke = (id: string) => {
    setRevokingId(id);
    startTransition(async () => {
      const response = await fetch("/api/settings/sessions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, kind: "device" }),
      });
      setRevokingId(null);
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? "Could not revoke device.");
        return;
      }
      toast.success("Device revoked.");
      if (onRevoked) onRevoked();
      else router.refresh();
    });
  };

  if (devices.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No devices recorded yet. Your current device will appear here after it is recognized.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-lg border border-white/[0.06]">
      {devices.map((device) => {
        const Icon = deviceIcon(device.os);
        const isCurrent = device.isCurrent;
        const isRevoked = Boolean(device.revokedAt);
        return (
          <li key={device.id} className="flex items-center gap-3 p-3 sm:p-4">
            <span
              className={cn(
                "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md",
                isRevoked
                  ? "bg-muted/30 text-muted-foreground/60"
                  : isCurrent
                    ? "bg-primary/15 text-primary"
                    : "bg-muted/40 text-muted-foreground",
              )}
              aria-hidden
            >
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-foreground">
                  {[device.browser, device.os].filter(Boolean).join(" · ") || "Unknown device"}
                </p>
                {isCurrent ? (
                  <Badge variant="success" size="sm">
                    <CheckCircle2 className="h-3 w-3" aria-hidden />
                    This device
                  </Badge>
                ) : null}
                {isRevoked ? <Badge variant="destructive" size="sm">Revoked</Badge> : null}
              </div>
              <p className="truncate text-xs text-muted-foreground">
                {device.ip ?? "Unknown IP"}
                {device.location ? (
                  <>
                    {" · "}
                    <MapPin className="inline h-3 w-3" aria-hidden /> {device.location}
                  </>
                ) : null}
                {" · last seen "}
                {formatDistanceToNow(new Date(device.lastSeen), { addSuffix: true })}
              </p>
            </div>
            {!isRevoked ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => revoke(device.id)}
                disabled={isCurrent || isPending}
                aria-label="Revoke device"
                title={isCurrent ? "Sign out instead to revoke this device" : "Revoke device"}
              >
                {revokingId === device.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Ban className="h-4 w-4" aria-hidden />
                )}
              </Button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
