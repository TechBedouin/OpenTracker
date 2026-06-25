"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ImageIcon, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  EXAMPLE_OUTCOME_LABELS,
  exampleGradeEnum,
  exampleOutcomeEnum,
} from "@/lib/validators/playbook";

export interface SetupExampleItem {
  id: string;
  chartId: string;
  outcome: string;
  grade: string | null;
  notes: string | null;
  takenAt: Date | string;
}

interface SetupExamplesProps {
  setupId: string;
  examples: SetupExampleItem[];
  className?: string;
}

const GRADE_VARIANT: Record<string, "success" | "info" | "warning" | "outline"> = {
  A_PLUS: "success",
  A: "success",
  B: "info",
  C: "warning",
};

function formatDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function SetupExamples({ setupId, examples, className }: SetupExamplesProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [deleting, setDeleting] = React.useState<string | null>(null);
  const [chartId, setChartId] = React.useState("");
  const [outcome, setOutcome] = React.useState<string>("win");
  const [grade, setGrade] = React.useState<string>("");
  const [notes, setNotes] = React.useState("");
  const [takenAt, setTakenAt] = React.useState<string>(
    new Date().toISOString().slice(0, 10)
  );

  function reset() {
    setChartId("");
    setOutcome("win");
    setGrade("");
    setNotes("");
    setTakenAt(new Date().toISOString().slice(0, 10));
  }

  async function onAdd() {
    if (!chartId.trim()) {
      toast.error("Chart ID is required");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch(`/api/playbook/${setupId}/examples`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chartId: chartId.trim(),
          outcome,
          grade: grade || null,
          notes: notes || null,
          takenAt: new Date(takenAt).toISOString(),
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        const message =
          (body && typeof body === "object" && "error" in body
            ? String((body as { error: unknown }).error)
            : null) ?? "Failed to add example";
        toast.error(message);
        return;
      }
      toast.success("Example added");
      reset();
      setOpen(false);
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
        `/api/playbook/${setupId}/examples?id=${id}`,
        { method: "DELETE" }
      );
      if (!response.ok) {
        toast.error("Failed to delete example");
        return;
      }
      toast.success("Example removed");
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error";
      toast.error(message);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Example charts ({examples.length})
        </h3>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline">
              <Plus className="h-3.5 w-3.5" /> Add example
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Link a chart from Chart Vault</DialogTitle>
              <DialogDescription>
                Reference a saved chart that demonstrates this setup.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Chart ID
                </label>
                <Input
                  value={chartId}
                  onChange={(event) => setChartId(event.target.value)}
                  placeholder="Paste a Chart Vault ID"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Outcome
                  </label>
                  <Select value={outcome} onValueChange={setOutcome}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {exampleOutcomeEnum.options.map((opt) => (
                        <SelectItem key={opt} value={opt}>
                          {EXAMPLE_OUTCOME_LABELS[opt]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Grade
                  </label>
                  <Select
                    value={grade || "none"}
                    onValueChange={(value) =>
                      setGrade(value === "none" ? "" : value)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="No grade" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No grade</SelectItem>
                      {exampleGradeEnum.options.map((g) => (
                        <SelectItem key={g} value={g}>
                          {g.replace("_PLUS", "+")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Date taken
                </label>
                <Input
                  type="date"
                  value={takenAt}
                  onChange={(event) => setTakenAt(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Notes
                </label>
                <Textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="What made this example a great reference?"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button onClick={onAdd} disabled={submitting}>
                {submitting ? "Saving…" : "Add example"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {examples.length === 0 ? (
        <Card variant="glass">
          <CardContent className="flex flex-col items-center gap-2 p-6 text-center text-sm text-muted-foreground">
            <ImageIcon className="h-5 w-5" />
            <p>No example charts linked yet.</p>
            <p className="text-xs">
              Link the A+ setups from Chart Vault so future-you has visual
              references.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {examples.map((example) => (
            <Card key={example.id} variant="glass">
              <CardContent className="space-y-2 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs text-muted-foreground">
                      {formatDate(example.takenAt)}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-medium text-foreground">
                      Chart {example.chartId.slice(0, 8)}
                    </p>
                  </div>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => onDelete(example.id)}
                    disabled={deleting === example.id}
                    aria-label="Delete example"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge
                    variant={
                      example.outcome === "win"
                        ? "success"
                        : example.outcome === "loss"
                          ? "destructive"
                          : "outline"
                    }
                    size="sm"
                  >
                    {EXAMPLE_OUTCOME_LABELS[
                      example.outcome as keyof typeof EXAMPLE_OUTCOME_LABELS
                    ] ?? example.outcome}
                  </Badge>
                  {example.grade ? (
                    <Badge
                      variant={
                        GRADE_VARIANT[example.grade] ?? "outline"
                      }
                      size="sm"
                    >
                      <Star className="h-3 w-3" />
                      {example.grade.replace("_PLUS", "+")}
                    </Badge>
                  ) : null}
                </div>
                {example.notes ? (
                  <p className="line-clamp-3 text-xs text-muted-foreground">
                    {example.notes}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
