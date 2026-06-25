"use client";

import * as React from "react";
import Link from "next/link";
import {
  Calendar,
  FileText,
  Loader2,
  Mail,
  Plus,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ReportList, type ReportListReport } from "@/components/reports/report-list";
import { ReportsEmpty } from "@/components/reports/reports-empty";
import { EmailScheduleForm } from "@/components/reports/email-schedule-form";
import {
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

type ReportType = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY" | "CUSTOM";

const QUICK_ACTIONS: Array<{
  type: ReportType;
  label: string;
  description: string;
}> = [
  { type: "DAILY", label: "Daily", description: "Today's session" },
  { type: "WEEKLY", label: "Weekly", description: "Last 7 days" },
  { type: "MONTHLY", label: "Monthly", description: "This month" },
  { type: "YEARLY", label: "Yearly", description: "Year to date" },
];

export default function ReportsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = React.useState<"ALL" | ReportType>("ALL");

  const { data, isLoading } = useQuery<{ reports: ReportListReport[]; total: number }>({
    queryKey: ["reports", filter],
    queryFn: async () => {
      const params = filter === "ALL" ? "" : `?type=${filter}`;
      const res = await fetch(`/api/reports${params}`);
      if (!res.ok) throw new Error("Could not load reports");
      return res.json() as Promise<{
        reports: ReportListReport[];
        total: number;
      }>;
    },
  });

  const quickMutation = useMutation({
    mutationFn: async (type: ReportType) => {
      const res = await fetch(`/api/reports?quick=1&type=${type}`, {
        method: "GET",
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(err?.error ?? "Could not generate report");
      }
      const data = (await res.json()) as { report: { id: string } };
      return data;
    },
    onSuccess: (data) => {
      toast.success("Report generated");
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      window.location.href = `/reports/${data.report.id}`;
    },
    onError: (error) => toast.error(error.message),
  });

  const reports = data?.reports ?? [];
  const hasData = reports.length > 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <FileText className="h-3.5 w-3.5" aria-hidden />
            Reports
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            The mirror
          </h1>
          <p className="text-sm text-muted-foreground">
            Daily, weekly, and monthly reports. Year Wrapped. Exports. Everything
            you did, compressed.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline">
            <Link href="/reports/builder">
              <Plus className="h-4 w-4" aria-hidden />
              Build custom
            </Link>
          </Button>
          <Button asChild>
            <Link href="/reports/wrapped">
              <Sparkles className="h-4 w-4" aria-hidden />
              Year Wrapped
            </Link>
          </Button>
        </div>
      </header>

      <section>
        <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Quick generate
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {QUICK_ACTIONS.map((action) => (
            <button
              key={action.type}
              type="button"
              onClick={() => quickMutation.mutate(action.type)}
              disabled={quickMutation.isPending}
              className="group flex flex-col items-start gap-1 rounded-xl border border-white/[0.06] bg-zinc-950/40 p-4 text-left transition-all hover:border-primary/40 hover:bg-primary/[0.04]"
            >
              <div className="flex w-full items-center justify-between">
                <Calendar className="h-4 w-4 text-primary" aria-hidden />
                {quickMutation.isPending &&
                quickMutation.variables === action.type ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                ) : null}
              </div>
              <div className="text-sm font-medium text-foreground">
                {action.label}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {action.description}
              </div>
            </button>
          ))}
        </div>
      </section>

      <Card
        variant="elevated"
        className="overflow-hidden border-primary/20 bg-gradient-to-br from-violet-950/30 via-zinc-950/60 to-zinc-950/40"
      >
        <CardContent className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
              <Sparkles className="h-5 w-5" aria-hidden />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-foreground">
                  Year Wrapped
                </h3>
                <Badge variant="default" size="sm">
                  cinematic
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                A 10-slide recap of your year. AI letter to self. Shareable stat
                cards.
              </p>
            </div>
          </div>
          <Button asChild variant="glass">
            <Link href="/reports/wrapped">
              Watch now
            </Link>
          </Button>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            Generated reports
          </h2>
        </div>
        <Tabs
          value={filter}
          onValueChange={(v) => setFilter(v as typeof filter)}
        >
          <TabsList variant="pills">
            <TabsTrigger value="ALL">All</TabsTrigger>
            <TabsTrigger value="DAILY">Daily</TabsTrigger>
            <TabsTrigger value="WEEKLY">Weekly</TabsTrigger>
            <TabsTrigger value="MONTHLY">Monthly</TabsTrigger>
            <TabsTrigger value="YEARLY">Yearly</TabsTrigger>
            <TabsTrigger value="CUSTOM">Custom</TabsTrigger>
          </TabsList>
        </Tabs>
        {isLoading ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            Loading reports…
          </p>
        ) : hasData ? (
          <ReportList reports={reports} />
        ) : (
          <ReportsEmpty hasData={false} />
        )}
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <EmailScheduleForm />
        <Card variant="glass">
          <CardContent className="flex flex-col items-start gap-3 p-5">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Mail className="h-5 w-5" aria-hidden />
            </div>
            <h3 className="text-base font-semibold text-foreground">
              Exports & sharing
            </h3>
            <p className="text-sm text-muted-foreground">
              Tax-ready CSVs, branded PDFs, and 1080×1080 stat cards. Build a
              custom report for any date range and any section combination.
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/reports/builder">
                  <FileText className="h-4 w-4" aria-hidden />
                  Open builder
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
