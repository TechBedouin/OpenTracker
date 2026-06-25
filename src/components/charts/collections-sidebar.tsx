"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";

interface CollectionItem {
  id: string;
  name: string;
  description: string | null;
  isSmart: boolean;
  _count: { screenshots: number };
}

interface CollectionsSidebarProps {
  collections: CollectionItem[];
  activeId?: string;
  className?: string;
  onCreate?: (name: string) => Promise<void>;
}

export function CollectionsSidebar({
  collections,
  activeId,
  className,
  onCreate,
}: CollectionsSidebarProps) {
  return (
    <aside
      className={cn(
        "space-y-2 rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-3",
        className
      )}
    >
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Collections
        </h3>
        {onCreate ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="New collection"
            onClick={async () => {
              const name = window.prompt("Collection name:", "New collection");
              if (name) await onCreate(name);
            }}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
          </Button>
        ) : null}
      </div>
      <ul className="space-y-0.5">
        <li>
          <Link
            href="/charts"
            className={cn(
              "flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
              !activeId
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground"
            )}
          >
            <span className="inline-flex items-center gap-2">
              <BookOpen className="h-3.5 w-3.5" aria-hidden />
              All charts
            </span>
          </Link>
        </li>
        {collections.length === 0 ? (
          <li className="px-2 py-1.5 text-xs text-muted-foreground">
            No collections yet.
          </li>
        ) : (
          collections.map((c) => (
            <li key={c.id}>
              <Link
                href={`/charts?collectionId=${c.id}`}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                  activeId === c.id
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground"
                )}
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  <span
                    className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: c.isSmart ? "#22c55e" : "#94a3b8" }}
                    aria-hidden
                  />
                  <span className="truncate">{c.name}</span>
                </span>
                <span className="shrink-0 text-[10px] text-muted-foreground">
                  {c._count.screenshots}
                </span>
              </Link>
            </li>
          ))
        )}
      </ul>
    </aside>
  );
}

interface CollectionCreatorProps {
  onCreated?: (id: string) => void;
}

export function CollectionCreator({ onCreated }: CollectionCreatorProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (input: {
      name: string;
      isSmart: boolean;
      queryJson?: Record<string, unknown>;
      screenshotIds?: string[];
    }) => {
      const res = await fetch("/api/charts/collections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(err?.error ?? "Could not create collection");
      }
      return res.json() as Promise<{ collection: { id: string } }>;
    },
    onSuccess: (data) => {
      toast.success("Collection created");
      onCreated?.(data.collection.id);
      void queryClient.invalidateQueries({ queryKey: ["charts"] });
      router.refresh();
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Create failed";
      toast.error(message);
    },
  });

  return {
    create: (
      name: string,
      screenshotIds: string[] = [],
      isSmart = false,
      queryJson?: Record<string, unknown>
    ) =>
      mutation.mutateAsync({
        name,
        isSmart,
        queryJson,
        screenshotIds: screenshotIds.length > 0 ? screenshotIds : undefined,
      }),
    isCreating: mutation.isPending,
  };
}
