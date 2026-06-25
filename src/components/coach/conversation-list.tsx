"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Flame, Heart, MessageCircle, MoreHorizontal, Pin, PinOff, Plus, Search, Shield, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import type { ConversationListItem } from "@/lib/queries/coach";
import type { Tone } from "@/lib/validators/coach";

const TONE_ICON: Record<Tone, React.ComponentType<{ className?: string }>> = {
  MENTOR: MessageCircle,
  DRILL_SERGEANT: Shield,
  THERAPIST: Heart,
  PEER: Flame,
};

interface ConversationListProps {
  initialConversations: ConversationListItem[];
}

async function fetchConversations(): Promise<ConversationListItem[]> {
  const res = await fetch("/api/coach/conversations", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load");
  const data = (await res.json()) as { conversations: ConversationListItem[] };
  return data.conversations;
}

export function ConversationList({ initialConversations }: ConversationListProps) {
  const router = useRouter();
  const params = useParams<{ id?: string }>();
  const activeId = params?.id;
  const queryClient = useQueryClient();
  const [search, setSearch] = React.useState("");

  const { data: conversations = initialConversations, isFetching } = useQuery({
    queryKey: ["coach", "conversations"],
    queryFn: fetchConversations,
    initialData: initialConversations,
    refetchOnWindowFocus: true,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/coach/conversations/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
    },
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({ queryKey: ["coach", "conversations"] });
      if (activeId === id) router.push("/coach");
      toast.success("Conversation deleted");
    },
    onError: () => toast.error("Could not delete"),
  });

  const pinMutation = useMutation({
    mutationFn: async ({ id, pinned }: { id: string; pinned: boolean }) => {
      const res = await fetch(`/api/coach/conversations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinned }),
      });
      if (!res.ok) throw new Error("Pin failed");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["coach", "conversations"] });
    },
    onError: () => toast.error("Could not update"),
  });

  const filtered = React.useMemo(() => {
    if (!search.trim()) return conversations;
    const q = search.toLowerCase();
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.lastMessagePreview ?? "").toLowerCase().includes(q),
    );
  }, [conversations, search]);

  const pinned = filtered.filter((c) => c.pinned);
  const recent = filtered.filter((c) => !c.pinned);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] p-3">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            AI Coach
          </p>
          <h2 className="text-sm font-semibold">Conversations</h2>
        </div>
        <Button asChild size="sm" variant="default">
          <Link href="/coach/new">
            <Plus className="h-3.5 w-3.5" aria-hidden /> New
          </Link>
        </Button>
      </div>

      <div className="px-3 py-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search conversations…"
          startIcon={<Search className="h-3.5 w-3.5" />}
          className="h-9 text-xs"
          aria-label="Search conversations"
        />
      </div>

      <ScrollArea className="flex-1 min-h-0">
        <div className="space-y-3 px-2 pb-4">
          {isFetching && conversations.length === 0 ? (
            <div className="space-y-2 p-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : null}

          {pinned.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Pinned
              </p>
              {pinned.map((c) => (
                <ConversationRow
                  key={c.id}
                  conversation={c}
                  active={c.id === activeId}
                  onDelete={(id) => deleteMutation.mutate(id)}
                  onPin={(id, pinned) => pinMutation.mutate({ id, pinned })}
                />
              ))}
            </div>
          ) : null}

          {recent.length > 0 ? (
            <div className="space-y-1">
              {pinned.length > 0 ? (
                <p className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Recent
                </p>
              ) : null}
              {recent.map((c) => (
                <ConversationRow
                  key={c.id}
                  conversation={c}
                  active={c.id === activeId}
                  onDelete={(id) => deleteMutation.mutate(id)}
                  onPin={(id, pinned) => pinMutation.mutate({ id, pinned })}
                />
              ))}
            </div>
          ) : null}

          {!isFetching && filtered.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-muted-foreground">
              {search ? "No matches" : "No conversations yet"}
            </div>
          ) : null}
        </div>
      </ScrollArea>
    </div>
  );
}

interface ConversationRowProps {
  conversation: ConversationListItem;
  active: boolean;
  onDelete: (id: string) => void;
  onPin: (id: string, pinned: boolean) => void;
}

function ConversationRow({ conversation, active, onDelete, onPin }: ConversationRowProps) {
  const Icon = TONE_ICON[conversation.tone] ?? MessageCircle;
  return (
    <div
      className={cn(
        "group relative flex w-full flex-col gap-1 rounded-lg border border-transparent px-3 py-2 transition-colors",
        active
          ? "border-primary/30 bg-primary/10"
          : "hover:border-white/[0.06] hover:bg-white/[0.03]",
      )}
    >
      <Link href={`/coach/${conversation.id}`} className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Icon
            className={cn(
              "h-3.5 w-3.5 shrink-0",
              active ? "text-primary" : "text-muted-foreground",
            )}
            aria-hidden
          />
          <span className="truncate text-sm font-medium text-foreground">
            {conversation.title}
          </span>
          {conversation.pinned ? (
            <Pin className="ml-auto h-3 w-3 text-primary" aria-hidden />
          ) : null}
        </div>
        {conversation.lastMessagePreview ? (
          <p className="line-clamp-1 text-[11px] text-muted-foreground">
            {conversation.lastMessagePreview}
          </p>
        ) : null}
        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
          <span className="font-numeric">{conversation.messageCount} msg</span>
          <span>{formatRelative(conversation.lastMessageAt ?? conversation.updatedAt)}</span>
        </div>
      </Link>
      <div className="absolute right-2 top-2 hidden gap-0.5 group-hover:flex">
        <button
          type="button"
          onClick={() => onPin(conversation.id, !conversation.pinned)}
          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-white/[0.06] hover:text-foreground"
          aria-label={conversation.pinned ? "Unpin" : "Pin"}
          title={conversation.pinned ? "Unpin" : "Pin"}
        >
          {conversation.pinned ? <PinOff className="h-3 w-3" aria-hidden /> : <Pin className="h-3 w-3" aria-hidden />}
        </button>
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Delete this conversation?")) {
              onDelete(conversation.id);
            }
          }}
          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          aria-label="Delete"
          title="Delete"
        >
          <Trash2 className="h-3 w-3" aria-hidden />
        </button>
      </div>
      {conversation.pinned ? null : (
        <MoreHorizontal
          className="absolute right-2 top-2 h-3.5 w-3.5 text-muted-foreground group-hover:hidden"
          aria-hidden
        />
      )}
    </div>
  );
}

function formatRelative(value: Date | string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return "now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
