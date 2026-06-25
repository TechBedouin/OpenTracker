"use client";

import * as React from "react";
import { ArrowRight, CalendarDays, Loader2, MessageCircle, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface WeeklyReviewReaderProps {
  review: {
    id: string;
    period: string;
    type: string;
    content: string;
    createdAt: string;
    metrics?: Record<string, unknown> | null;
    focusAreas?: string[] | null;
  };
  className?: string;
  onDiscussWithCoach?: (prompt: string) => void;
}

function formatDate(d: string): string {
  return new Date(d).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function renderMarkdown(content: string): React.ReactNode {
  const blocks: React.ReactNode[] = [];
  const lines = content.split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (line.startsWith("# ")) {
      blocks.push(
        <h1
          key={`h1-${i}`}
          className="mt-6 font-serif text-2xl font-semibold tracking-tight text-foreground first:mt-0"
        >
          {line.slice(2)}
        </h1>,
      );
      i += 1;
    } else if (line.startsWith("## ")) {
      blocks.push(
        <h2
          key={`h2-${i}`}
          className="mt-6 font-serif text-lg font-semibold tracking-tight text-foreground"
        >
          {line.slice(3)}
        </h2>,
      );
      i += 1;
    } else if (line.startsWith("### ")) {
      blocks.push(
        <h3
          key={`h3-${i}`}
          className="mt-4 font-serif text-base font-semibold tracking-tight text-foreground/90"
        >
          {line.slice(4)}
        </h3>,
      );
      i += 1;
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      const items: string[] = [];
      while (i < lines.length && (lines[i] ?? "").match(/^[-*]\s+/)) {
        items.push((lines[i] ?? "").replace(/^[-*]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-2 space-y-1.5 pl-5">
          {items.map((item, idx) => (
            <li
              key={idx}
              className="list-disc text-sm leading-relaxed text-foreground/90 marker:text-primary"
            >
              {renderInline(item)}
            </li>
          ))}
        </ul>,
      );
    } else if (line.trim() === "") {
      i += 1;
    } else {
      const para: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim() !== "" && !(lines[i] ?? "").match(/^[#-]/)) {
        para.push(lines[i] ?? "");
        i += 1;
      }
      blocks.push(
        <p
          key={`p-${i}`}
          className="my-2 text-sm leading-relaxed text-foreground/85"
        >
          {renderInline(para.join(" "))}
        </p>,
      );
    }
  }
  return blocks;
}

function renderInline(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    if (match[1]) {
      parts.push(
        <strong key={`b-${key}`} className="font-semibold text-foreground">
          {match[1]}
        </strong>,
      );
    } else if (match[2]) {
      parts.push(
        <em key={`i-${key}`} className="italic text-foreground/90">
          {match[2]}
        </em>,
      );
    } else if (match[3]) {
      parts.push(
        <code
          key={`c-${key}`}
          className="rounded bg-white/[0.06] px-1 py-0.5 font-mono text-[11px]"
        >
          {match[3]}
        </code>,
      );
    }
    lastIndex = match.index + match[0].length;
    key += 1;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export function WeeklyReviewReader({ review, className, onDiscussWithCoach }: WeeklyReviewReaderProps) {
  const router = useRouter();
  const [discussing, setDiscussing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const metrics = review.metrics ?? {};
  const totalR = typeof metrics.totalR === "number" ? metrics.totalR : null;
  const winRate = typeof metrics.winRate === "number" ? metrics.winRate : null;
  const totalTrades = typeof metrics.totalTrades === "number" ? metrics.totalTrades : null;
  const avgR = typeof metrics.avgR === "number" ? metrics.avgR : null;

  async function handleDiscuss() {
    setDiscussing(true);
    setError(null);
    try {
      const res = await fetch("/api/coach/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Review discussion: ${review.period}`,
          tone: "MENTOR",
          mode: "REVIEW",
          seedPrompt: `Discuss this week's review with me. Review period: ${review.period}.\n\n${review.content}\n\nWhat is the single most important thing I should focus on?`,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Could not start chat");
      }
      const data = (await res.json()) as { conversation: { id: string } };
      router.push(`/coach/${data.conversation.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not start chat";
      setError(msg);
    } finally {
      setDiscussing(false);
    }
  }

  return (
    <article
      className={cn(
        "mx-auto flex max-w-[680px] flex-col gap-4 rounded-2xl border border-white/[0.08] bg-zinc-950/40 p-6 font-serif",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
          <CalendarDays className="h-3 w-3" aria-hidden />
          {formatDate(review.createdAt)}
        </div>
        <Badge variant="info" size="sm">
          {review.type}
        </Badge>
      </div>

      {totalTrades !== null ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Metric label="Trades" value={String(totalTrades)} />
          <Metric
            label="Win rate"
            value={winRate !== null ? `${winRate.toFixed(0)}%` : "—"}
          />
          <Metric
            label="Total R"
            value={totalR !== null ? `${totalR >= 0 ? "+" : ""}${totalR.toFixed(2)}` : "—"}
            tone={totalR !== null && totalR >= 0 ? "success" : "destructive"}
          />
          <Metric
            label="Avg R"
            value={avgR !== null ? `${avgR >= 0 ? "+" : ""}${avgR.toFixed(2)}` : "—"}
          />
        </div>
      ) : null}

      <div className="prose prose-invert max-w-none">{renderMarkdown(review.content)}</div>

      {Array.isArray(review.focusAreas) && review.focusAreas.length > 0 ? (
        <div className="mt-2 rounded-xl border border-primary/20 bg-primary/5 p-3">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
            <Sparkles className="h-3 w-3" aria-hidden /> Next week's focus
          </p>
          <ul className="mt-2 space-y-1">
            {review.focusAreas.map((area, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-foreground/90">
                <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-primary" aria-hidden />
                <span>{area}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex items-center justify-end gap-2 border-t border-white/[0.06] pt-3">
        {error ? <span className="text-xs text-destructive">{error}</span> : null}
        <Button
          variant="default"
          onClick={handleDiscuss}
          disabled={discussing}
        >
          {discussing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <MessageCircle className="h-3.5 w-3.5" aria-hidden />
          )}
          Discuss with Coach
        </Button>
        {onDiscussWithCoach ? (
          <Button variant="outline" onClick={() => onDiscussWithCoach(review.content)}>
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> To chat
          </Button>
        ) : null}
      </div>
    </article>
  );
}

function Metric({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "success" | "destructive";
}) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1 font-numeric text-lg font-semibold tabular-nums",
          tone === "success" && "text-emerald-400",
          tone === "destructive" && "text-destructive",
        )}
      >
        {value}
      </p>
    </div>
  );
}
