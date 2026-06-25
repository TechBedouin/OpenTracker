"use client";

import * as React from "react";
import Link from "next/link";
import { ExternalLink, FileText, Hash, ListChecks, Target, TrendingUp, BarChart3 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Citation } from "@/lib/validators/coach";

interface CitationChipProps {
  citation: Citation;
  size?: "sm" | "default";
  className?: string;
}

const ICON_MAP: Record<Citation["type"], React.ComponentType<{ className?: string }>> = {
  trade: TrendingUp,
  goal: Target,
  rule: ListChecks,
  checkin: FileText,
  pattern: BarChart3,
  stat: Hash,
};

const TYPE_LABELS: Record<Citation["type"], string> = {
  trade: "Trade",
  goal: "Goal",
  rule: "Rule",
  checkin: "Check-in",
  pattern: "Pattern",
  stat: "Stat",
};

export function CitationChip({ citation, size = "sm", className }: CitationChipProps) {
  const Icon = ICON_MAP[citation.type] ?? Hash;
  const label = citation.label;
  const typeLabel = TYPE_LABELS[citation.type];
  const inner = (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-medium text-primary transition-all hover:border-primary/50 hover:bg-primary/15",
        size === "sm" ? "text-[10px]" : "text-xs",
        className,
      )}
    >
      <Icon className={cn(size === "sm" ? "h-2.5 w-2.5" : "h-3 w-3")} aria-hidden />
      <span className="uppercase tracking-wider opacity-70">{typeLabel}</span>
      <span className="font-numeric">{label}</span>
      {citation.href ? (
        <ExternalLink className={cn(size === "sm" ? "h-2 w-2" : "h-2.5 w-2.5", "opacity-60")} aria-hidden />
      ) : null}
    </span>
  );
  if (citation.href) {
    return (
      <Link href={citation.href} className="inline-block">
        {inner}
      </Link>
    );
  }
  return (
    <Badge variant="glass" size={size === "sm" ? "sm" : "default"} className="cursor-default">
      {inner}
    </Badge>
  );
}

interface CitationRowProps {
  citations: Citation[];
  className?: string;
  label?: string;
}

export function CitationRow({ citations, className, label }: CitationRowProps) {
  if (citations.length === 0) return null;
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] bg-white/[0.02] px-4 py-2 text-[11px]",
        className,
      )}
    >
      {label ? (
        <span className="font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
      ) : null}
      {citations.map((c, i) => (
        <CitationChip key={`${c.type}-${c.id}-${i}`} citation={c} />
      ))}
    </div>
  );
}
