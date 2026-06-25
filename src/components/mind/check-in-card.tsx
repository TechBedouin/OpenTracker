"use client";

import * as React from "react";
import { Brain, Clock, Edit3, Mic, Moon, Sparkles, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DqsBadge } from "@/components/mind/dqs-badge";
import { CheckInForm } from "@/components/mind/check-in-form";
import type { CheckInRecord } from "@/lib/queries/mind";

interface CheckInCardProps {
  checkIn: CheckInRecord;
  onUpdated?: (next: CheckInRecord) => void;
  className?: string;
}

const TYPE_META: Record<CheckInRecord["type"], { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  MORNING: { label: "Morning ritual", icon: Sun },
  PRE_TRADE: { label: "Pre-trade", icon: Brain },
  POST_TRADE: { label: "Post-trade", icon: Sparkles },
};

export function CheckInCard({ checkIn, onUpdated, className }: CheckInCardProps) {
  const [editing, setEditing] = React.useState(false);
  const [local, setLocal] = React.useState(checkIn);
  React.useEffect(() => {
    setLocal(checkIn);
  }, [checkIn]);
  const meta = TYPE_META[local.type];
  const Icon = meta.icon;

  return (
    <Card className={cn("border-white/[0.06]", className)}>
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary/15 text-primary">
            <Icon className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <CardTitle className="text-sm">{meta.label}</CardTitle>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              {formatTime(local.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {local.dqs !== null && local.dqs !== undefined ? (
            <DqsBadge score={local.dqs} size="sm" showLabel={false} />
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setEditing((v) => !v)}
            aria-label={editing ? "Close editor" : "Edit check-in"}
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {typeof local.mood === "number" ? (
            <Chip label="Mood" value={`${local.mood}/10`} />
          ) : null}
          {typeof local.energy === "number" ? (
            <Chip label="Energy" value={`${local.energy}/10`} />
          ) : null}
          {typeof local.confidence === "number" ? (
            <Chip label="Confidence" value={`${local.confidence}/10`} />
          ) : null}
          {typeof local.gutFeel === "number" ? (
            <Chip label="Gut" value={`${local.gutFeel}/10`} />
          ) : null}
          {typeof local.sleepHours === "number" ? (
            <Chip
              label="Sleep"
              value={`${local.sleepHours.toFixed(1)}h`}
              icon={<Moon className="h-3 w-3" aria-hidden />}
            />
          ) : null}
          {local.fomo ? <Chip label="FOMO" variant="destructive" /> : null}
          {local.hesitation ? <Chip label="Hesitated" variant="warning" /> : null}
          {local.voiceNote ? (
            <Chip
              label={`Voice ${local.voiceNote.durationSec}s`}
              icon={<Mic className="h-3 w-3" aria-hidden />}
            />
          ) : null}
        </div>
        {local.lesson ? (
          <p className="rounded-md border border-white/[0.06] bg-white/[0.02] p-3 text-sm text-foreground/90">
            {local.lesson}
          </p>
        ) : null}
        {local.intention ? (
          <p className="flex items-start gap-2 text-xs italic text-muted-foreground">
            <Clock className="mt-0.5 h-3 w-3" aria-hidden /> {local.intention}
          </p>
        ) : null}
        {editing ? (
          <CheckInForm
            checkInId={local.id}
            defaults={{
              mood: local.mood ?? undefined,
              energy: local.energy ?? undefined,
              confidence: local.confidence ?? undefined,
              satisfaction: local.satisfaction ?? undefined,
              regret: local.regret ?? undefined,
              relief: local.relief ?? undefined,
              frustration: local.frustration ?? undefined,
              lesson: local.lesson ?? undefined,
              intention: local.intention ?? undefined,
              gutFeel: local.gutFeel ?? undefined,
            }}
            onSaved={(values) => {
              setLocal((prev) => ({
                ...prev,
                ...values,
              }));
              setEditing(false);
              onUpdated?.({ ...local, ...values });
            }}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}

function Chip({
  label,
  value,
  icon,
  variant,
}: {
  label: string;
  value?: string;
  icon?: React.ReactNode;
  variant?: "default" | "destructive" | "warning" | "info";
}) {
  return (
    <Badge variant={variant ?? "default"} size="sm">
      {icon}
      {value ? `${label} ${value}` : label}
    </Badge>
  );
}

function formatTime(date: Date): string {
  const d = new Date(date);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
