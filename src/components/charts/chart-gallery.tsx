"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LayoutGrid,
  LayoutList,
  LayoutTemplate,
  Sparkles,
  Clock,
  Trash2,
  Archive,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ChartCard,
  type ChartCardData,
} from "@/components/charts/chart-card";
import { cn } from "@/lib/utils";
import {
  type chartFiltersSchema,
  type chartViewEnum,
} from "@/lib/validators/chart";

type ViewMode = z.infer<typeof chartViewEnum>;
type ChartFilters = z.infer<typeof chartFiltersSchema>;

const VIEW_STORAGE_KEY = "edge.charts.view";

interface ChartsListResponse {
  charts: ChartCardData[];
  total: number;
  stats: {
    total: number;
    aplus: number;
    untagged: number;
    analyzed: number;
    trash: number;
    archived: number;
  };
}

function toQuery(filters: ChartFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      for (const item of value) params.append(key, String(item));
    } else {
      params.set(key, String(value));
    }
  }
  return params.toString();
}

interface ChartGalleryProps {
  initialFilters: ChartFilters;
  initialData: ChartsListResponse;
  onCreateCollection?: (screenshotIds: string[]) => Promise<void>;
  onCreateCollectionNamed?: (
    name: string,
    screenshotIds: string[]
  ) => Promise<void>;
}

export function ChartGallery({
  initialFilters,
  initialData,
  onCreateCollection,
  onCreateCollectionNamed,
}: ChartGalleryProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [view, setView] = React.useState<ViewMode>("grid");
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const query = toQuery(initialFilters);

  React.useEffect(() => {
    try {
      const stored = window.localStorage.getItem(VIEW_STORAGE_KEY);
      if (
        stored === "grid" ||
        stored === "masonry" ||
        stored === "list" ||
        stored === "timeline"
      ) {
        setView(stored);
      }
    } catch {
      // ignore
    }
  }, []);

  function setAndPersistView(next: ViewMode) {
    setView(next);
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }

  const { data, isLoading, isFetching } = useQuery<ChartsListResponse>({
    queryKey: ["charts", query],
    queryFn: async () => {
      const res = await fetch(`/api/charts?${query}`, { cache: "no-store" });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(err?.error ?? "Could not load charts");
      }
      return res.json();
    },
    initialData,
  });

  const charts = data?.charts ?? [];
  const total = data?.total ?? 0;

  const aplusMutation = useMutation({
    mutationFn: async ({ id, isAplus }: { id: string; isAplus: boolean }) => {
      const res = await fetch(`/api/charts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAplus }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(err?.error ?? "Could not update chart");
      }
      return res.json();
    },
    onMutate: async ({ id, isAplus }) => {
      await queryClient.cancelQueries({ queryKey: ["charts"] });
      const previous = queryClient.getQueryData<ChartsListResponse>([
        "charts",
        query,
      ]);
      if (previous) {
        queryClient.setQueryData<ChartsListResponse>(["charts", query], {
          ...previous,
          charts: previous.charts.map((c) =>
            c.id === id ? { ...c, isAplus } : c
          ),
        });
      }
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(["charts", query], ctx.previous);
      }
      const message = err instanceof Error ? err.message : "Update failed";
      toast.error(message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["charts"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/charts/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(err?.error ?? "Could not delete chart");
      }
      return id;
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["charts"] });
      const previous = queryClient.getQueryData<ChartsListResponse>([
        "charts",
        query,
      ]);
      if (previous) {
        queryClient.setQueryData<ChartsListResponse>(["charts", query], {
          ...previous,
          charts: previous.charts.filter((c) => c.id !== id),
          total: previous.total - 1,
        });
      }
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(["charts", query], ctx.previous);
      }
      const message = err instanceof Error ? err.message : "Delete failed";
      toast.error(message);
    },
    onSuccess: (id) => {
      toast.success("Chart deleted");
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      void queryClient.invalidateQueries({ queryKey: ["charts"] });
    },
  });

  function handleDelete(id: string) {
    const confirmed = window.confirm(
      "Delete this chart permanently? This cannot be undone."
    );
    if (confirmed) deleteMutation.mutate(id);
  }

  function handleAplusToggle(id: string, next: boolean) {
    aplusMutation.mutate({ id, isAplus: next });
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleBulkAplus() {
    if (selected.size === 0) return;
    const ids = Array.from(selected);
    const res = await fetch("/api/charts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: "set_aplus",
        chartIds: ids,
        isAplus: true,
      }),
    });
    if (!res.ok) {
      toast.error("Bulk action failed");
      return;
    }
    toast.success(`Marked ${ids.length} chart${ids.length === 1 ? "" : "s"} as A+`);
    setSelected(new Set());
    void queryClient.invalidateQueries({ queryKey: ["charts"] });
    router.refresh();
  }

  async function handleBulkTrash() {
    if (selected.size === 0) return;
    const ids = Array.from(selected);
    const res = await fetch("/api/charts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ operation: "trash", chartIds: ids }),
    });
    if (!res.ok) {
      toast.error("Could not move to trash");
      return;
    }
    toast.success(`Moved ${ids.length} chart${ids.length === 1 ? "" : "s"} to trash`);
    setSelected(new Set());
    void queryClient.invalidateQueries({ queryKey: ["charts"] });
    router.refresh();
  }

  async function handleBulkArchive() {
    if (selected.size === 0) return;
    const ids = Array.from(selected);
    const res = await fetch("/api/charts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ operation: "archive", chartIds: ids }),
    });
    if (!res.ok) {
      toast.error("Could not archive");
      return;
    }
    toast.success(`Archived ${ids.length} chart${ids.length === 1 ? "" : "s"}`);
    setSelected(new Set());
    void queryClient.invalidateQueries({ queryKey: ["charts"] });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-3">
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted-foreground">
            <span className="font-numeric font-semibold text-foreground">
              {total}
            </span>{" "}
            chart{total === 1 ? "" : "s"}
            {isFetching ? (
              <span className="ml-2 text-xs text-muted-foreground">· syncing…</span>
            ) : null}
          </p>
          {selected.size > 0 ? (
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-primary/15 px-2 py-0.5 text-xs text-primary">
                {selected.size} selected
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleBulkAplus}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden /> Mark A+
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleBulkArchive}
              >
                <Archive className="h-3.5 w-3.5" aria-hidden /> Archive
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleBulkTrash}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden /> Trash
              </Button>
              {onCreateCollectionNamed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    const name = window.prompt(
                      "Collection name:",
                      "New collection"
                    );
                    if (!name) return;
                    await onCreateCollectionNamed(
                      name,
                      Array.from(selected)
                    );
                    setSelected(new Set());
                  }}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden /> Collection
                </Button>
              ) : onCreateCollection ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    await onCreateCollection(Array.from(selected));
                    setSelected(new Set());
                  }}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden /> Collection
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelected(new Set())}
              >
                Clear
              </Button>
            </div>
          ) : null}
        </div>
        <div className="flex items-center gap-1">
          <span className="mr-2 text-xs text-muted-foreground">View</span>
          <Button
            type="button"
            variant={view === "grid" ? "default" : "ghost"}
            size="icon-sm"
            onClick={() => setAndPersistView("grid")}
            aria-label="Grid view"
            aria-pressed={view === "grid"}
          >
            <LayoutGrid className="h-4 w-4" aria-hidden />
          </Button>
          <Button
            type="button"
            variant={view === "masonry" ? "default" : "ghost"}
            size="icon-sm"
            onClick={() => setAndPersistView("masonry")}
            aria-label="Masonry view"
            aria-pressed={view === "masonry"}
          >
            <LayoutTemplate className="h-4 w-4" aria-hidden />
          </Button>
          <Button
            type="button"
            variant={view === "list" ? "default" : "ghost"}
            size="icon-sm"
            onClick={() => setAndPersistView("list")}
            aria-label="List view"
            aria-pressed={view === "list"}
          >
            <LayoutList className="h-4 w-4" aria-hidden />
          </Button>
          <Button
            type="button"
            variant={view === "timeline" ? "default" : "ghost"}
            size="icon-sm"
            onClick={() => setAndPersistView("timeline")}
            aria-label="Timeline view"
            aria-pressed={view === "timeline"}
          >
            <Clock className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-64 w-full" />
          ))}
        </div>
      ) : charts.length === 0 ? null : view === "list" ? (
        <div className="space-y-1.5">
          {charts.map((c) => (
            <div key={c.id} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={selected.has(c.id)}
                onChange={() => toggleSelect(c.id)}
                aria-label={`Select chart ${c.id}`}
                className="h-3.5 w-3.5"
              />
              <ChartCard
                chart={c}
                view="list"
                onDelete={handleDelete}
                onAplusToggle={handleAplusToggle}
                className="flex-1"
              />
            </div>
          ))}
        </div>
      ) : view === "timeline" ? (
        <div className="space-y-1.5">
          {charts.map((c) => (
            <ChartCard
              key={c.id}
              chart={c}
              view="timeline"
              onDelete={handleDelete}
              onAplusToggle={handleAplusToggle}
            />
          ))}
        </div>
      ) : (
        <div
          className={cn(
            view === "masonry"
              ? "columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4"
              : "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          )}
        >
          {charts.map((c) => (
            <div key={c.id} className="relative">
              <input
                type="checkbox"
                checked={selected.has(c.id)}
                onChange={() => toggleSelect(c.id)}
                aria-label={`Select chart ${c.id}`}
                className={cn(
                  "absolute left-3 top-3 z-10 h-4 w-4 cursor-pointer rounded border-white/20 bg-zinc-950/70",
                  "opacity-0 transition-opacity group-hover:opacity-100",
                  selected.has(c.id) && "opacity-100"
                )}
              />
              <ChartCard
                chart={c}
                view={view}
                onDelete={handleDelete}
                onAplusToggle={handleAplusToggle}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
