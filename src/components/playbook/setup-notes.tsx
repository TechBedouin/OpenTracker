"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, MessageSquare, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export interface SetupNoteItem {
  id: string;
  body: string;
  createdAt: Date | string;
}

interface SetupNotesProps {
  setupId: string;
  notes: SetupNoteItem[];
  className?: string;
}

function formatDateTime(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function SetupNotes({ setupId, notes, className }: SetupNotesProps) {
  const router = useRouter();
  const [body, setBody] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [deleting, setDeleting] = React.useState<string | null>(null);

  async function onAdd() {
    if (body.trim().length < 1) {
      toast.error("Note body required");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch(`/api/playbook/${setupId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: body.trim() }),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => null);
        const message =
          (err && typeof err === "object" && "error" in err
            ? String((err as { error: unknown }).error)
            : null) ?? "Failed to add note";
        toast.error(message);
        return;
      }
      setBody("");
      toast.success("Note added");
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function onDelete(id: string) {
    setDeleting(id);
    try {
      const response = await fetch(
        `/api/playbook/${setupId}/notes?id=${id}`,
        { method: "DELETE" }
      );
      if (!response.ok) {
        toast.error("Failed to delete note");
        return;
      }
      toast.success("Note removed");
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error";
      toast.error(message);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className={cn("space-y-4", className)}>
      <Card variant="glass">
        <CardContent className="space-y-3 p-4">
          <p className="text-sm font-semibold text-foreground">Add a note</p>
          <Textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Why did you add this setup? What are you testing? Post-trade reflections…"
            className="min-h-[100px]"
          />
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-muted-foreground">
              Notes are private to you.
            </p>
            <Button onClick={onAdd} disabled={submitting} size="sm">
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Add note
            </Button>
          </div>
        </CardContent>
      </Card>

      {notes.length === 0 ? (
        <Card variant="glass">
          <CardContent className="flex flex-col items-center gap-2 p-6 text-center text-sm text-muted-foreground">
            <MessageSquare className="h-5 w-5" />
            <p>No notes yet.</p>
            <p className="text-xs">
              Capture the "why" behind this setup, post-trade reflections, or
              related experiments.
            </p>
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-2">
          {notes.map((note) => (
            <li
              key={note.id}
              className="rounded-lg border border-white/[0.05] bg-zinc-950/40 p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-[11px] text-muted-foreground">
                  {formatDateTime(note.createdAt)}
                </p>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => onDelete(note.id)}
                  disabled={deleting === note.id}
                  aria-label="Delete note"
                >
                  {deleting === note.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">
                {note.body}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}


