"use client";

import * as React from "react";
import { ArrowUp, Mic, Paperclip, Sparkles, Square, X } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export interface ChatAttachment {
  id: string;
  kind: "image";
  url: string;
  mimeType: string;
  width?: number;
  height?: number;
}

interface ChatInputProps {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onStop?: () => void;
  isStreaming?: boolean;
  disabled?: boolean;
  attachments?: ChatAttachment[];
  onAttachmentsChange?: (attachments: ChatAttachment[]) => void;
  onVoiceStart?: () => void;
  onVoiceStop?: () => void;
  isRecording?: boolean;
  placeholder?: string;
  className?: string;
}

const MAX_ATTACHMENTS = 4;

export function ChatInput({
  value,
  onChange,
  onSubmit,
  onStop,
  isStreaming = false,
  disabled = false,
  attachments = [],
  onAttachmentsChange,
  onVoiceStart,
  onVoiceStop,
  isRecording = false,
  placeholder = "Ask the coach. Cite a trade, ask a why, or paste a setup.",
  className,
}: ChatInputProps) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (!isStreaming && value.trim() && !disabled) {
        onSubmit();
      }
    }
  }

  async function handleFiles(files: FileList | null) {
    if (!files || !onAttachmentsChange) return;
    const next: ChatAttachment[] = [...attachments];
    for (const file of Array.from(files)) {
      if (next.length >= MAX_ATTACHMENTS) {
        toast.warning(`Max ${MAX_ATTACHMENTS} attachments per message.`);
        break;
      }
      if (!file.type.startsWith("image/")) continue;
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(reader.error);
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(file);
      });
      const dims = await getImageDimensions(dataUrl).catch(() => null);
      next.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        kind: "image",
        url: dataUrl,
        mimeType: file.type,
        width: dims?.width,
        height: dims?.height,
      });
    }
    onAttachmentsChange(next);
  }

  function removeAttachment(id: string) {
    if (!onAttachmentsChange) return;
    onAttachmentsChange(attachments.filter((a) => a.id !== id));
  }

  return (
    <div
      className={cn(
        "rounded-2xl border border-white/[0.08] bg-zinc-950/80 shadow-2xl shadow-black/40 backdrop-blur-2xl",
        isRecording && "ring-2 ring-destructive/50",
        className,
      )}
    >
      {attachments.length > 0 ? (
        <div className="flex flex-wrap gap-2 border-b border-white/[0.06] p-3">
          {attachments.map((a) => (
            <div
              key={a.id}
              className="group relative h-16 w-16 overflow-hidden rounded-md border border-white/[0.08]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={a.url}
                alt="attachment"
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => removeAttachment(a.id)}
                className="absolute right-0.5 top-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-zinc-950/80 text-foreground opacity-0 transition-opacity group-hover:opacity-100"
                aria-label="Remove attachment"
              >
                <X className="h-3 w-3" aria-hidden />
              </button>
            </div>
          ))}
        </div>
      ) : null}
      <div className="flex items-end gap-2 p-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(event) => {
            void handleFiles(event.target.files);
            event.target.value = "";
          }}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || isStreaming || attachments.length >= MAX_ATTACHMENTS}
          aria-label="Attach image"
          title="Attach chart screenshot (max 4)"
        >
          <Paperclip className="h-4 w-4" aria-hidden />
        </Button>
        <Textarea
          ref={textareaRef}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="min-h-[44px] flex-1 resize-none border-0 bg-transparent px-2 py-2 text-sm shadow-none focus-visible:ring-0"
          disabled={disabled}
          rows={1}
        />
        {onVoiceStart && onVoiceStop ? (
          <Button
            type="button"
            variant={isRecording ? "destructive" : "ghost"}
            size="icon-sm"
            onMouseDown={onVoiceStart}
            onMouseUp={onVoiceStop}
            onMouseLeave={() => isRecording && onVoiceStop()}
            onTouchStart={onVoiceStart}
            onTouchEnd={onVoiceStop}
            disabled={disabled || isStreaming}
            aria-label={isRecording ? "Recording — release to send" : "Hold to talk"}
            title="Hold to talk"
          >
            <Mic className="h-4 w-4" aria-hidden />
          </Button>
        ) : null}
        {isStreaming && onStop ? (
          <Button
            type="button"
            variant="destructive"
            size="icon"
            onClick={onStop}
            aria-label="Stop generation"
          >
            <Square className="h-4 w-4" aria-hidden />
          </Button>
        ) : (
          <Button
            type="button"
            size="icon"
            onClick={onSubmit}
            disabled={disabled || !value.trim()}
            aria-label="Send"
          >
            <ArrowUp className="h-4 w-4" aria-hidden />
          </Button>
        )}
      </div>
      <div className="flex items-center justify-between border-t border-white/[0.06] px-3 py-1.5 text-[10px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Sparkles className="h-3 w-3" aria-hidden /> Press Enter to send · Shift+Enter for new line
        </span>
        <span className="font-numeric tabular-nums">{value.length}/8000</span>
      </div>
    </div>
  );
}

async function getImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("Could not load image"));
    img.src = dataUrl;
  });
}
