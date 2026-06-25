"use client";

import { useState, useTransition } from "react";
import { format } from "date-fns";
import { Download, FileJson, Loader2 } from "lucide-react";
import { toast } from "sonner";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface ExportJobRow {
  id: string;
  status: string;
  sizeBytes: number | null;
  createdAt: string;
  expiresAt: string | null;
}

interface ExportButtonProps {
  recentJobs?: ExportJobRow[];
}

function formatBytes(bytes: number | null): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ExportButton({ recentJobs = [] }: ExportButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [lastSize, setLastSize] = useState<number | null>(null);

  const runExport = () => {
    startTransition(async () => {
      const response = await fetch("/api/settings/export", { method: "POST" });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? "Could not build export.");
        return;
      }
      const blob = await response.blob();
      setLastSize(blob.size);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        response.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ??
        "opentracker-export.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Export downloaded.");
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileJson className="h-4 w-4" aria-hidden />
          Export your data
        </CardTitle>
        <CardDescription>
          Download every trade, screenshot, journal entry, and account as a single JSON file. GDPR-compliant.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={runExport} disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Building export…
              </>
            ) : (
              <>
                <Download className="h-4 w-4" aria-hidden />
                Download JSON
              </>
            )}
          </Button>
          {lastSize !== null ? (
            <span className="text-xs text-muted-foreground">
              Last export: {formatBytes(lastSize)}
            </span>
          ) : null}
        </div>
        {recentJobs.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Recent exports
            </p>
            <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-lg border border-white/[0.06]">
              {recentJobs.slice(0, 5).map((job) => (
                <li key={job.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                  <span className="text-muted-foreground">
                    {format(new Date(job.createdAt), "MMM d, yyyy HH:mm")}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-muted-foreground">
                      {formatBytes(job.sizeBytes)}
                    </span>
                    <Badge variant={job.status === "READY" ? "success" : "outline"} size="sm">
                      {job.status}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
