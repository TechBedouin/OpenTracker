"use client";

import * as React from "react";
import { AlertTriangle, Brain, CheckCircle2, Copy, RefreshCw, ThumbsDown, ThumbsUp, User } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { CitationRow } from "@/components/coach/citation-chip";
import { BreathingDot } from "@/components/ui/breathing-dot";
import { COACH_TONE_LABELS } from "@/lib/coach/system-prompts";
import type { Citation } from "@/lib/validators/coach";
import type { Tone } from "@/lib/validators/coach";

interface ChatMessageProps {
  role: "USER" | "ASSISTANT" | "SYSTEM" | "TOOL";
  content: string;
  citations?: Citation[];
  tone?: Tone;
  isStreaming?: boolean;
  createdAt?: string;
  onRegenerate?: () => void;
  onFeedback?: (kind: "up" | "down") => void;
  feedback?: "up" | "down" | null;
}

function formatTime(value: string | Date | undefined): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function ChatMessage({
  role,
  content,
  citations,
  tone,
  isStreaming = false,
  createdAt,
  onRegenerate,
  onFeedback,
  feedback = null,
}: ChatMessageProps) {
  const isUser = role === "USER";
  const isAssistant = role === "ASSISTANT";

  async function handleCopy() {
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Could not copy");
    }
  }

  return (
    <div
      className={cn(
        "flex w-full gap-3 px-1 py-3",
        isUser ? "flex-row-reverse" : "flex-row",
      )}
    >
      <div
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
          isUser
            ? "border-primary/30 bg-primary/15 text-primary"
            : isAssistant
              ? "border-white/10 bg-gradient-to-br from-zinc-800 to-zinc-900 text-foreground"
              : "border-white/10 bg-zinc-800 text-muted-foreground",
        )}
        aria-hidden
      >
        {isUser ? (
          <User className="h-4 w-4" />
        ) : isAssistant ? (
          <Brain className="h-4 w-4" />
        ) : (
          <AlertTriangle className="h-4 w-4" />
        )}
      </div>

      <div
        className={cn(
          "flex max-w-[min(720px,90%)] flex-col gap-1.5",
          isUser ? "items-end" : "items-start",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground",
            isUser ? "flex-row-reverse" : "flex-row",
          )}
        >
          {isAssistant ? (
            <span>
              Edge Coach{tone ? ` · ${COACH_TONE_LABELS[tone]}` : ""}
            </span>
          ) : isUser ? (
            <span>You</span>
          ) : (
            <span>System</span>
          )}
          {createdAt ? <span aria-hidden>·</span> : null}
          {createdAt ? <span>{formatTime(createdAt)}</span> : null}
        </div>

        <div
          className={cn(
            "rounded-2xl border px-4 py-3 text-sm leading-relaxed shadow-2xl shadow-black/20",
            isUser
              ? "rounded-tr-sm border-primary/20 bg-primary/10 text-foreground"
              : isAssistant
                ? "rounded-tl-sm border-white/[0.06] bg-zinc-950/60 text-foreground/95"
                : "rounded-tl-sm border-warning/20 bg-warning/10 text-warning-foreground",
          )}
        >
          <MessageContent content={content} isStreaming={isStreaming} />
          {isAssistant && isStreaming ? (
            <span className="ml-1 inline-flex items-center">
              <BreathingDot variant="warning" size="sm" />
            </span>
          ) : null}
        </div>

        {isAssistant && citations && citations.length > 0 ? (
          <CitationRow citations={citations} label="Cited" />
        ) : null}

        {isAssistant && !isStreaming ? (
          <div className="flex items-center gap-1 px-1 text-[10px]">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-foreground"
              aria-label="Copy message"
            >
              <Copy className="h-3 w-3" aria-hidden /> Copy
            </button>
            {onRegenerate ? (
              <button
                type="button"
                onClick={onRegenerate}
                className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-foreground"
                aria-label="Regenerate"
              >
                <RefreshCw className="h-3 w-3" aria-hidden /> Retry
              </button>
            ) : null}
            {onFeedback ? (
              <>
                <button
                  type="button"
                  onClick={() => onFeedback("up")}
                  className={cn(
                    "inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors",
                    feedback === "up"
                      ? "bg-success/15 text-success"
                      : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground",
                  )}
                  aria-label="Helpful"
                >
                  <ThumbsUp className="h-3 w-3" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => onFeedback("down")}
                  className={cn(
                    "inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors",
                    feedback === "down"
                      ? "bg-destructive/15 text-destructive"
                      : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground",
                  )}
                  aria-label="Not helpful"
                >
                  <ThumbsDown className="h-3 w-3" aria-hidden />
                </button>
              </>
            ) : null}
            {feedback === "up" ? (
              <span className="inline-flex items-center gap-1 px-1 text-success">
                <CheckCircle2 className="h-3 w-3" aria-hidden /> Logged
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function MessageContent({ content, isStreaming }: { content: string; isStreaming: boolean }) {
  if (!content && isStreaming) {
    return <span className="text-muted-foreground">…</span>;
  }
  return <div className="whitespace-pre-wrap break-words">{content}</div>;
}
