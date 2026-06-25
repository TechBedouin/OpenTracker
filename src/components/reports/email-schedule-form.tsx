"use client";

import * as React from "react";
import { Calendar, Loader2, Mail, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CADENCE_LABELS,
  DAY_OF_WEEK_LABELS,
} from "@/lib/validators/reports";

interface Schedule {
  id: string;
  cadence: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
  dayOfWeek: number | null;
  dayOfMonth: number | null;
  hour: number;
  timezone: string;
  emailEnabled: boolean;
  active: boolean;
  nextRunAt: string | null;
  template: { name: string } | null;
}

interface Template {
  id: string;
  name: string;
  type: string;
  isDefault: boolean;
}

const TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Tokyo",
  "Asia/Singapore",
  "Australia/Sydney",
];

function fmtNextRun(iso: string | null): string {
  if (!iso) return "Pending";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function EmailScheduleForm() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery<{
    schedules: Schedule[];
    templates: Template[];
  }>({
    queryKey: ["reports", "schedules"],
    queryFn: async () => {
      const res = await fetch("/api/reports/schedule");
      if (!res.ok) throw new Error("Could not load schedules");
      return res.json() as Promise<{
        schedules: Schedule[];
        templates: Template[];
      }>;
    },
  });

  const [cadence, setCadence] = React.useState<
    "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY"
  >("WEEKLY");
  const [templateId, setTemplateId] = React.useState<string>("");
  const [dayOfWeek, setDayOfWeek] = React.useState("0");
  const [dayOfMonth, setDayOfMonth] = React.useState("1");
  const [hour, setHour] = React.useState("19");
  const [timezone, setTimezone] = React.useState("UTC");
  const [emailEnabled, setEmailEnabled] = React.useState(true);

  const templates = React.useMemo(() => data?.templates ?? [], [data?.templates]);
  React.useEffect(() => {
    if (templateId === "" && templates.length > 0) {
      setTemplateId(templates[0]?.id ?? "");
    }
  }, [templates, templateId]);

  const createMutation = useMutation({
    mutationFn: async () => {
      const body: Record<string, unknown> = {
        templateId,
        cadence,
        hour: Number(hour),
        timezone,
        emailEnabled,
        active: true,
      };
      if (cadence === "WEEKLY") body.dayOfWeek = Number(dayOfWeek);
      if (cadence === "MONTHLY") body.dayOfMonth = Number(dayOfMonth);
      const res = await fetch("/api/reports/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(err?.error ?? "Could not create schedule");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("Schedule created");
      queryClient.invalidateQueries({ queryKey: ["reports", "schedules"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/reports/schedule?id=${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Could not delete schedule");
      return res.json();
    },
    onSuccess: () => {
      toast.success("Schedule removed");
      queryClient.invalidateQueries({ queryKey: ["reports", "schedules"] });
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Card variant="glass">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Mail className="h-4 w-4 text-primary" aria-hidden />
          Email schedules
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Daily, weekly, monthly, or yearly reports delivered to your inbox.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sched-cadence">Cadence</Label>
            <Select value={cadence} onValueChange={(v) => setCadence(v as typeof cadence)}>
              <SelectTrigger id="sched-cadence">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(CADENCE_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sched-template">Template</Label>
            <Select value={templateId} onValueChange={setTemplateId}>
              <SelectTrigger id="sched-template">
                <SelectValue placeholder="Pick a template" />
              </SelectTrigger>
              <SelectContent>
                {templates.length === 0 ? (
                  <SelectItem value="_none" disabled>
                    No templates yet — build one first
                  </SelectItem>
                ) : (
                  templates.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                      {t.isDefault ? " · default" : ""}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
          {cadence === "WEEKLY" ? (
            <div className="space-y-1.5">
              <Label htmlFor="sched-dow">Day of week</Label>
              <Select value={dayOfWeek} onValueChange={setDayOfWeek}>
                <SelectTrigger id="sched-dow">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DAY_OF_WEEK_LABELS.map((label, idx) => (
                    <SelectItem key={label} value={String(idx)}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          {cadence === "MONTHLY" ? (
            <div className="space-y-1.5">
              <Label htmlFor="sched-dom">Day of month</Label>
              <Select value={dayOfMonth} onValueChange={setDayOfMonth}>
                <SelectTrigger id="sched-dom">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                    <SelectItem key={d} value={String(d)}>
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="sched-hour">Hour (24h)</Label>
            <Select value={hour} onValueChange={setHour}>
              <SelectTrigger id="sched-hour">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: 24 }, (_, i) => i).map((h) => (
                  <SelectItem key={h} value={String(h)}>
                    {String(h).padStart(2, "0")}:00
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sched-tz">Timezone</Label>
            <Select value={timezone} onValueChange={setTimezone}>
              <SelectTrigger id="sched-tz">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIMEZONES.map((tz) => (
                  <SelectItem key={tz} value={tz}>
                    {tz}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <div>
            <div className="text-sm font-medium text-foreground">
              Email delivery
            </div>
            <div className="text-xs text-muted-foreground">
              Toggle off to generate in-app only.
            </div>
          </div>
          <Switch
            checked={emailEnabled}
            onCheckedChange={setEmailEnabled}
            aria-label="Email delivery"
          />
        </div>
        <Button
          onClick={() => createMutation.mutate()}
          disabled={
            createMutation.isPending ||
            templateId === "" ||
            templateId === "_none"
          }
        >
          {createMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Calendar className="h-4 w-4" aria-hidden />
          )}
          Add schedule
        </Button>

        <div className="space-y-2 pt-2">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Active schedules
          </div>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : (data?.schedules ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No schedules yet. Add one above.
            </p>
          ) : (
            <div className="space-y-2">
              {(data?.schedules ?? []).map((schedule) => (
                <div
                  key={schedule.id}
                  className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant="default" size="sm">
                        {CADENCE_LABELS[schedule.cadence]}
                      </Badge>
                      <span className="truncate text-sm font-medium text-foreground">
                        {schedule.template?.name ?? "Untitled template"}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      <span>
                        {String(schedule.hour).padStart(2, "0")}:00 {schedule.timezone}
                      </span>
                      {schedule.emailEnabled ? (
                        <Badge variant="success" size="sm">
                          email
                        </Badge>
                      ) : null}
                      <span>· next {fmtNextRun(schedule.nextRunAt)}</span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => deleteMutation.mutate(schedule.id)}
                    aria-label="Delete schedule"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
