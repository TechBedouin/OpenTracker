"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Brain, Sparkles, Square } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ChatInput, type ChatAttachment } from "@/components/coach/chat-input";
import { ChatMessage } from "@/components/coach/chat-message";
import { QuickPromptBar, type QuickPrompt } from "@/components/coach/quick-prompt-bar";
import { ToneSwitcher } from "@/components/coach/tone-switcher";
import { EmptyState } from "@/components/ui/empty-state";
import { COACH_TONE_LABELS } from "@/lib/coach/system-prompts";
import type { Citation, Tone } from "@/lib/validators/coach";

export interface ChatMessageRecord {
  id: string;
  role: "USER" | "ASSISTANT" | "SYSTEM" | "TOOL";
  content: string;
  citations?: Citation[];
  toolCalls?: unknown;
  createdAt: string;
}

interface ChatInterfaceProps {
  conversationId: string;
  initialMessages: ChatMessageRecord[];
  initialTone: Tone;
  contextSummary: {
    totalTrades: number;
    winRate: string;
    avgR: string;
    streak: string;
    openPositions: number;
    todayPnl: number;
  };
}

const STORAGE_KEY = (id: string) => `coach:feedback:${id}`;

export function ChatInterface({
  conversationId,
  initialMessages,
  initialTone,
  contextSummary,
}: ChatInterfaceProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [messages, setMessages] = React.useState<ChatMessageRecord[]>(initialMessages);
  const [draft, setDraft] = React.useState("");
  const [tone, setTone] = React.useState<Tone>(initialTone);
  const [isStreaming, setIsStreaming] = React.useState(false);
  const [attachments, setAttachments] = React.useState<ChatAttachment[]>([]);
  const [feedback, setFeedback] = React.useState<Record<string, "up" | "down" | null>>({});
  const [error, setError] = React.useState<string | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    setMessages(initialMessages);
  }, [conversationId, initialMessages]);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY(conversationId));
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, "up" | "down" | null>;
        setFeedback(parsed);
      } else {
        setFeedback({});
      }
    } catch {
      setFeedback({});
    }
  }, [conversationId]);

  React.useEffect(() => {
    if (messages.length === 0) return;
    const last = messages[messages.length - 1];
    if (!last) return;
    if (last.role === "ASSISTANT" && !isStreaming) {
      scrollToBottom();
    }
  }, [messages, isStreaming]);

  React.useEffect(() => {
    if (isStreaming) scrollToBottom();
  }, [isStreaming]);

  const sendMessageRef = React.useRef<(content: string, attachments?: ChatAttachment[]) => Promise<void>>(
    async () => {},
  );
  React.useEffect(() => {
    sendMessageRef.current = sendMessage;
  });

  React.useEffect(() => {
    function onVoice(event: Event) {
      const custom = event as CustomEvent<{ text?: string }>;
      const text = custom.detail?.text ?? "";
      if (text.trim() && !isStreaming) {
        void sendMessageRef.current(text);
      }
    }
    window.addEventListener("coach:voice", onVoice);
    return () => window.removeEventListener("coach:voice", onVoice);
  }, [isStreaming]);

  function scrollToBottom() {
    const el = scrollRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    });
  }

  function persistFeedback(next: Record<string, "up" | "down" | null>) {
    setFeedback(next);
    try {
      window.localStorage.setItem(STORAGE_KEY(conversationId), JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  async function sendMessage(content: string, attachmentsToSend: ChatAttachment[] = []) {
    if (!content.trim() || isStreaming) return;
    setError(null);
    const userMessage: ChatMessageRecord = {
      id: `temp-${Date.now()}`,
      role: "USER",
      content: content.trim(),
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMessage]);
    setDraft("");
    setAttachments([]);
    setIsStreaming(true);

    const assistantId = `temp-${Date.now()}-assistant`;
    const assistantPlaceholder: ChatMessageRecord = {
      id: assistantId,
      role: "ASSISTANT",
      content: "",
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, assistantPlaceholder]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(`/api/coach/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: content.trim(),
          attachments: attachmentsToSend.map((a) => ({
            kind: a.kind,
            url: a.url,
            mimeType: a.mimeType,
            width: a.width,
            height: a.height,
          })),
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        throw new Error(`Coach returned ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullText = "";
      let citations: Citation[] = [];
      let resolvedAssistantId: string | null = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const raw of lines) {
          const line = raw.replace(/\r$/, "");
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (payload === "[DONE]") continue;
          try {
            const event = JSON.parse(payload) as {
              type?: string;
              content?: string;
              messageId?: string;
              userMessageId?: string;
              citations?: Citation[];
            };
            if (event.type === "user" && event.userMessageId) {
              setMessages((prev) =>
                prev.map((m) => (m.id === userMessage.id ? { ...m, id: event.userMessageId! } : m)),
              );
            } else if (event.type === "citations" && Array.isArray(event.citations)) {
              citations = event.citations;
            } else if (event.type === "assistant" && event.messageId) {
              resolvedAssistantId = event.messageId;
            } else if (event.type === "token" && typeof event.content === "string") {
              fullText += event.content;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: fullText, citations: citations.length ? citations : m.citations }
                    : m,
                ),
              );
            } else if (event.type === "error" && typeof event.content === "string") {
              throw new Error(event.content);
            }
          } catch (err) {
            if (err instanceof Error && err.message) {
              throw err;
            }
          }
        }
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: fullText, citations: citations.length ? citations : m.citations, id: resolvedAssistantId ?? m.id }
            : m,
        ),
      );
      void queryClient.invalidateQueries({ queryKey: ["coach", "conversations"] });
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Coach failed";
      if (err instanceof DOMException && err.name === "AbortError") {
        toast("Stopped");
      } else {
        setError(message);
        toast.error(message);
      }
      setMessages((prev) => prev.filter((m) => m.id !== assistantId));
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  }

  function stopStreaming() {
    if (abortRef.current) {
      abortRef.current.abort();
    }
  }

  function handleQuickPrompt(prompt: QuickPrompt) {
    if (isStreaming) return;
    void sendMessage(prompt.prompt);
  }

  function handleFeedback(messageId: string, kind: "up" | "down") {
    const next: Record<string, "up" | "down" | null> = { ...feedback };
    next[messageId] = next[messageId] === kind ? null : kind;
    persistFeedback(next);
    if (next[messageId]) toast.success("Logged");
  }

  async function handleRegenerate(messageId: string) {
    if (isStreaming) return;
    const idx = messages.findIndex((m) => m.id === messageId);
    if (idx < 1) return;
    const userMessage = messages[idx - 1];
    if (!userMessage || userMessage.role !== "USER") return;
    setMessages((prev) => prev.slice(0, idx));
    await sendMessage(userMessage.content);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-zinc-950/40 px-4 py-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
            Context loaded
          </span>
          <span className="font-numeric">{contextSummary.totalTrades} trades</span>
          <span aria-hidden>·</span>
          <span className="font-numeric">WR {contextSummary.winRate}</span>
          <span aria-hidden>·</span>
          <span className="font-numeric">avg {contextSummary.avgR}</span>
          <span aria-hidden>·</span>
          <span className="font-numeric">streak {contextSummary.streak}</span>
          <span aria-hidden>·</span>
          <span className="font-numeric">{contextSummary.openPositions} open</span>
        </div>
        <ToneSwitcher value={tone} onChange={setTone} size="sm" />
      </div>

      <div
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto px-4 py-2 scrollbar-thin"
        aria-live="polite"
        aria-busy={isStreaming}
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-6 py-12">
            <EmptyState
              icon={<Brain className="h-6 w-6" aria-hidden />}
              title="Start the conversation"
              description="Pick a quick prompt or write your own. The coach sees your journal, mind state, and risk profile before responding."
              variant="bordered"
              size="default"
            />
            <div className="w-full max-w-3xl">
              <QuickPromptBar onSelect={handleQuickPrompt} />
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-1">
            {messages.map((m) => (
              <ChatMessage
                key={m.id}
                role={m.role}
                content={m.content}
                citations={m.citations}
                tone={m.role === "ASSISTANT" ? tone : undefined}
                isStreaming={isStreaming && m.role === "ASSISTANT" && m.content === ""}
                createdAt={m.createdAt}
                onRegenerate={m.role === "ASSISTANT" ? () => handleRegenerate(m.id) : undefined}
                onFeedback={m.role === "ASSISTANT" ? (kind) => handleFeedback(m.id, kind) : undefined}
                feedback={feedback[m.id] ?? null}
              />
            ))}
            {error ? (
              <div className="mx-auto mt-2 flex w-full max-w-3xl items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
                <span>{error}</span>
              </div>
            ) : null}
          </div>
        )}
      </div>

      <div className="border-t border-white/[0.06] bg-zinc-950/40 px-4 py-3">
        <div className="mx-auto flex max-w-3xl flex-col gap-2">
          <QuickPromptBar onSelect={handleQuickPrompt} compact />
          <ChatInput
            value={draft}
            onChange={setDraft}
            onSubmit={() => void sendMessage(draft, attachments)}
            onStop={stopStreaming}
            isStreaming={isStreaming}
            attachments={attachments}
            onAttachmentsChange={setAttachments}
            placeholder={
              isStreaming
                ? "Coach is writing…"
                : `Ask the ${COACH_TONE_LABELS[tone].toLowerCase()}…`
            }
          />
          {isStreaming ? (
            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3 w-3 animate-pulse" aria-hidden /> Generating
              </span>
              <Button type="button" size="sm" variant="ghost" onClick={stopStreaming}>
                <Square className="h-3 w-3" aria-hidden /> Stop
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
