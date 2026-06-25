"use client";

import * as React from "react";
import Link from "next/link";
import {
  Calendar,
  FileText,
  Loader2,
  MoreHorizontal,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  REPORT_TYPE_LABELS,
  REPORT_STATUS_LABELS,
} from "@/lib/validators/reports";

export interface ReportListReport {
  id: string;
  type: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY" | "CUSTOM";
  dateRangeStart: string | Date;
  dateRangeEnd: string | Date;
  status: "PENDING" | "GENERATING" | "READY" | "FAILED";
  fileSizeKb: number | null;
  generatedAt: string | Date | null;
  createdAt: string | Date;
  template: { name: string } | null;
}

interface ReportListProps {
  reports: ReportListReport[];
}

function toDate(value: string | Date): Date {
  return typeof value === "string" ? new Date(value) : value;
}

function fmtRange(start: string | Date, end: string | Date): string {
  const s = toDate(start);
  const e = toDate(end);
  const sameDay = s.toISOString().slice(0, 10) === e.toISOString().slice(0, 10);
  const fmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: sameDay ? "numeric" : undefined,
  });
  return sameDay ? fmt.format(s) : `${fmt.format(s)} – ${fmt.format(e)}`;
}

const STATUS_VARIANT: Record<
  ReportListReport["status"],
  "default" | "success" | "warning" | "destructive"
> = {
  PENDING: "warning",
  GENERATING: "warning",
  READY: "success",
  FAILED: "destructive",
};

export function ReportList({ reports }: ReportListProps) {
  const queryClient = useQueryClient();
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/reports/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(err?.error ?? "Could not delete report");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("Report deleted");
      queryClient.invalidateQueries({ queryKey: ["reports"] });
    },
    onError: (error) => toast.error(error.message),
  });

  if (reports.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        No reports in this view yet.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {reports.map((report) => {
        const isReady = report.status === "READY";
        const isGenerating = report.status === "GENERATING";
        return (
          <Card
            key={report.id}
            variant="glass"
            className={cn(
              "transition-all duration-base ease-out-quart hover:border-white/15",
              isGenerating && "opacity-80"
            )}
          >
            <CardContent className="flex items-center gap-4 p-4">
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                {isGenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <FileText className="h-4 w-4" aria-hidden />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" size="sm">
                    {REPORT_TYPE_LABELS[report.type]}
                  </Badge>
                  {report.template ? (
                    <span className="truncate text-xs text-muted-foreground">
                      {report.template.name}
                    </span>
                  ) : null}
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-sm font-medium text-foreground">
                  <Calendar className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                  <span>{fmtRange(report.dateRangeStart, report.dateRangeEnd)}</span>
                </div>
                <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                  <span>
                    {report.generatedAt
                      ? `Generated ${new Intl.DateTimeFormat("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        }).format(toDate(report.generatedAt))}`
                      : "Not generated yet"}
                  </span>
                  {report.fileSizeKb ? (
                    <span>· {report.fileSizeKb} KB</span>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={STATUS_VARIANT[report.status]} size="sm">
                  {REPORT_STATUS_LABELS[report.status]}
                </Badge>
                {isReady ? (
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/reports/${report.id}`}>Open</Link>
                  </Button>
                ) : null}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-sm" aria-label="More">
                      <MoreHorizontal className="h-4 w-4" aria-hidden />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {isReady ? (
                      <DropdownMenuItem asChild>
                        <Link href={`/reports/${report.id}`}>
                          <FileText className="h-4 w-4" aria-hidden />
                          View report
                        </Link>
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() => deleteMutation.mutate(report.id)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
