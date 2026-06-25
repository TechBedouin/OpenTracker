"use client";

import * as React from "react";
import Link from "next/link";
import {
  Calendar,
  GripVertical,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useMutation } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  SECTION_DESCRIPTIONS,
  SECTION_LABELS,
  type ReportSection,
  type ReportBranding,
  sectionTypeEnum,
} from "@/lib/validators/reports";
import {
  dateRangeForType,
  defaultSectionsForType,
} from "@/lib/reports/generate-report";

const SECTION_TYPES = sectionTypeEnum.options;
const TYPE_OPTIONS = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY", "CUSTOM"] as const;

const SECTION_ICONS: Record<ReportSection["type"], React.ReactNode> = {
  EQUITY: <Calendar className="h-4 w-4" aria-hidden />,
  KPIS: <Sparkles className="h-4 w-4" aria-hidden />,
  TRADES: <GripVertical className="h-4 w-4" aria-hidden />,
  JOURNAL: <Calendar className="h-4 w-4" aria-hidden />,
  AI_COMMENTARY: <Sparkles className="h-4 w-4" aria-hidden />,
  CALENDAR: <Calendar className="h-4 w-4" aria-hidden />,
};

interface ReportBuilderProps {
  initial?: {
    type?: (typeof TYPE_OPTIONS)[number];
    dateRangeStart?: string;
    dateRangeEnd?: string;
    sections?: ReportSection[];
    branding?: ReportBranding;
  };
}

function fmtDateInput(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function ReportBuilder({ initial }: ReportBuilderProps) {
  const [type, setType] = React.useState<(typeof TYPE_OPTIONS)[number]>(
    initial?.type ?? "WEEKLY"
  );
  const [dateStart, setDateStart] = React.useState<string>(
    initial?.dateRangeStart ??
      fmtDateInput(dateRangeForType("WEEKLY").start)
  );
  const [dateEnd, setDateEnd] = React.useState<string>(
    initial?.dateRangeEnd ?? fmtDateInput(dateRangeForType("WEEKLY").end)
  );
  const [sections, setSections] = React.useState<ReportSection[]>(
    initial?.sections ?? defaultSectionsForType("WEEKLY")
  );
  const [branding, setBranding] = React.useState<ReportBranding>(
    initial?.branding ?? {
      accent: "#3B82F6",
      showLogo: true,
      showWatermark: true,
    }
  );
  const [templateName, setTemplateName] = React.useState("");
  const [dragIndex, setDragIndex] = React.useState<number | null>(null);
  const [dropIndex, setDropIndex] = React.useState<number | null>(null);

  function applyTypePreset(next: (typeof TYPE_OPTIONS)[number]) {
    setType(next);
    const range = dateRangeForType(next);
    setDateStart(fmtDateInput(range.start));
    setDateEnd(fmtDateInput(range.end));
    setSections(defaultSectionsForType(next));
  }

  function addSection(sectionType: ReportSection["type"]) {
    setSections((cur) => [
      ...cur,
      {
        type: sectionType,
        enabled: true,
        options: {},
        title: SECTION_LABELS[sectionType],
      },
    ]);
  }

  function removeSection(index: number) {
    setSections((cur) => cur.filter((_, i) => i !== index));
  }

  function toggleSection(index: number) {
    setSections((cur) =>
      cur.map((s, i) =>
        i === index ? { ...s, enabled: !s.enabled } : s
      )
    );
  }

  function moveSection(from: number, to: number) {
    setSections((cur) => {
      const next = [...cur];
      const [moved] = next.splice(from, 1);
      if (!moved) return cur;
      next.splice(to, 0, moved);
      return next;
    });
  }

  function onDragStart(index: number) {
    setDragIndex(index);
  }
  function onDragOver(e: React.DragEvent, index: number) {
    e.preventDefault();
    setDropIndex(index);
  }
  function onDrop(index: number) {
    if (dragIndex === null || dragIndex === index) {
      setDragIndex(null);
      setDropIndex(null);
      return;
    }
    moveSection(dragIndex, index);
    setDragIndex(null);
    setDropIndex(null);
  }

  const generateMutation = useMutation({
    mutationFn: async () => {
      const body = {
        type,
        dateRangeStart: new Date(dateStart).toISOString(),
        dateRangeEnd: new Date(
          `${dateEnd}T23:59:59`
        ).toISOString(),
        sections,
        branding,
      };
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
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
      window.location.href = `/reports/${data.report.id}`;
    },
    onError: (error) => toast.error(error.message),
  });

  const saveTemplateMutation = useMutation({
    mutationFn: async () => {
      if (!templateName.trim()) {
        throw new Error("Give the template a name first");
      }
      const body = {
        name: templateName.trim(),
        type,
        sections,
        branding,
      };
      const res = await fetch("/api/reports/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(err?.error ?? "Could not save template");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("Template saved");
      setTemplateName("");
    },
    onError: (error) => toast.error(error.message),
  });

  const enabledCount = sections.filter((s) => s.enabled).length;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)_280px]">
      <aside className="space-y-3">
        <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Section library
        </div>
        <p className="text-xs text-muted-foreground">
          Click to add, or drag from the canvas to reorder.
        </p>
        <div className="space-y-1.5">
          {SECTION_TYPES.map((sectionType) => {
            const used = sections.some((s) => s.type === sectionType);
            return (
              <button
                key={sectionType}
                type="button"
                onClick={() => addSection(sectionType)}
                className={cn(
                  "group flex w-full items-start gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-left transition-all hover:border-primary/40 hover:bg-primary/[0.06]",
                  used && "opacity-60"
                )}
              >
                <span className="mt-0.5 text-primary">
                  {SECTION_ICONS[sectionType]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-foreground">
                    {SECTION_LABELS[sectionType]}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
                    {SECTION_DESCRIPTIONS[sectionType]}
                  </span>
                </span>
                <Plus
                  className="mt-1 h-3.5 w-3.5 text-muted-foreground transition-colors group-hover:text-primary"
                  aria-hidden
                />
              </button>
            );
          })}
        </div>
      </aside>

      <div className="space-y-4">
        <div className="rounded-xl border border-white/[0.06] bg-zinc-950/40 p-5">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Live preview
            </p>
            <h2 className="text-lg font-semibold text-foreground">
              {sections.length} section{sections.length === 1 ? "" : "s"} ·{" "}
              {enabledCount} active
            </h2>
          </div>
          <div className="mt-4 space-y-2">
            {sections.length === 0 ? (
              <div className="rounded-lg border border-dashed border-white/10 py-12 text-center text-sm text-muted-foreground">
                Add a section from the library to get started.
              </div>
            ) : (
              sections.map((section, index) => (
                <div
                  key={`${section.type}-${index}`}
                  draggable
                  onDragStart={() => onDragStart(index)}
                  onDragOver={(e) => onDragOver(e, index)}
                  onDrop={() => onDrop(index)}
                  onDragEnd={() => {
                    setDragIndex(null);
                    setDropIndex(null);
                  }}
                  className={cn(
                    "group flex items-center gap-3 rounded-lg border bg-white/[0.02] px-3 py-2.5 transition-all",
                    dragIndex === index
                      ? "border-primary/50 opacity-50"
                      : "border-white/[0.06]",
                    dropIndex === index && dragIndex !== index
                      ? "border-primary border-dashed"
                      : ""
                  )}
                >
                  <GripVertical
                    className="h-4 w-4 cursor-grab text-muted-foreground active:cursor-grabbing"
                    aria-hidden
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-primary">
                        {SECTION_ICONS[section.type]}
                      </span>
                      <span className="text-sm font-medium text-foreground">
                        {section.title ?? SECTION_LABELS[section.type]}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                      {SECTION_DESCRIPTIONS[section.type]}
                    </div>
                  </div>
                  <Switch
                    checked={section.enabled}
                    onCheckedChange={() => toggleSection(index)}
                    aria-label={`Toggle ${section.type}`}
                  />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removeSection(index)}
                    aria-label="Remove section"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-zinc-950/40 p-4">
          <div className="text-xs text-muted-foreground">
            {sections.length > 0
              ? "Generate to save and open the report."
              : "Add at least one section."}
          </div>
          <Button
            onClick={() => generateMutation.mutate()}
            disabled={generateMutation.isPending || enabledCount === 0}
          >
            {generateMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden />
            )}
            Generate report
          </Button>
        </div>
      </div>

      <aside className="space-y-5">
        <div className="space-y-3">
          <Label>Report type</Label>
          <Select
            value={type}
            onValueChange={(v) => applyTypePreset(v as (typeof TYPE_OPTIONS)[number])}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TYPE_OPTIONS.map((t) => (
                <SelectItem key={t} value={t}>
                  {t.charAt(0) + t.slice(1).toLowerCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-3">
          <Label htmlFor="rb-start">Date range start</Label>
          <Input
            id="rb-start"
            type="date"
            value={dateStart}
            onChange={(e) => setDateStart(e.target.value)}
          />
          <Label htmlFor="rb-end">Date range end</Label>
          <Input
            id="rb-end"
            type="date"
            value={dateEnd}
            onChange={(e) => setDateEnd(e.target.value)}
          />
        </div>
        <div className="space-y-3">
          <Label>Branding</Label>
          <div className="space-y-2">
            <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
              <span className="text-xs text-foreground">Accent</span>
              <input
                type="color"
                value={branding.accent}
                onChange={(e) =>
                  setBranding((b) => ({ ...b, accent: e.target.value }))
                }
                className="h-6 w-8 cursor-pointer rounded border border-white/10 bg-transparent"
                aria-label="Accent color"
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
              <span className="text-xs text-foreground">Watermark</span>
              <Switch
                checked={branding.showWatermark}
                onCheckedChange={(v) =>
                  setBranding((b) => ({ ...b, showWatermark: v }))
                }
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
              <span className="text-xs text-foreground">Logo</span>
              <Switch
                checked={branding.showLogo}
                onCheckedChange={(v) =>
                  setBranding((b) => ({ ...b, showLogo: v }))
                }
              />
            </div>
          </div>
        </div>
        <div className="space-y-2 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
          <Label htmlFor="rb-template">Save as template</Label>
          <Input
            id="rb-template"
            placeholder="Weekly Review v2"
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
          />
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => saveTemplateMutation.mutate()}
            disabled={saveTemplateMutation.isPending}
          >
            {saveTemplateMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Save className="h-4 w-4" aria-hidden />
            )}
            Save template
          </Button>
        </div>
        <Button asChild variant="ghost" size="sm" className="w-full">
          <Link href="/reports">
            <X className="h-4 w-4" aria-hidden />
            Cancel
          </Link>
        </Button>
      </aside>
    </div>
  );
}
