"use client";

import * as React from "react";
import { Loader2, Upload, X, ImageIcon as ImageIconLucide, ClipboardPaste } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const MAX_FILES = 5;
const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPTED = ["image/png", "image/jpeg", "image/jpg", "image/webp"];

export interface UploadedScreenshot {
  id: string;
  url: string;
  width: number;
  height: number;
  fileSize: number;
  mimeType: string;
  role: string;
}

interface ScreenshotUploadProps {
  tradeId: string;
  value: UploadedScreenshot[];
  onChange: (value: UploadedScreenshot[]) => void;
  disabled?: boolean;
}

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

async function loadImageMeta(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const meta = { width: img.naturalWidth, height: img.naturalHeight };
      URL.revokeObjectURL(url);
      resolve(meta);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read image dimensions"));
    };
    img.src = url;
  });
}

export function ScreenshotUpload({
  tradeId,
  value,
  onChange,
  disabled,
}: ScreenshotUploadProps) {
  const [dragOver, setDragOver] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const remaining = MAX_FILES - value.length;

  const uploadFile = React.useCallback(
    async (file: File) => {
      if (value.length >= MAX_FILES) {
        toast.error(`You can attach at most ${MAX_FILES} screenshots`);
        return;
      }
      if (!ACCEPTED.includes(file.type)) {
        toast.error("Use PNG, JPEG, or WebP");
        return;
      }
      if (file.size > MAX_BYTES) {
        toast.error("Each screenshot must be 10MB or less");
        return;
      }
      setUploading(true);
      try {
        const [{ width, height }, dataUrl] = await Promise.all([
          loadImageMeta(file),
          fileToDataUrl(file),
        ]);
        const response = await fetch(`/api/trades/${tradeId}/screenshots`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: dataUrl,
            width,
            height,
            fileSize: file.size,
            mimeType: file.type,
            role: "CONTEXT",
            originalKey: file.name,
          }),
        });
        if (!response.ok) {
          const err = (await response.json().catch(() => null)) as
            | { error?: string }
            | null;
          throw new Error(err?.error ?? "Upload failed");
        }
        const payload = (await response.json()) as {
          screenshot: {
            id: string;
            role: string;
            screenshot: {
              id: string;
              originalKey: string;
              width: number;
              height: number;
              fileSize: number;
              mimeType: string;
            };
          };
        };
        const uploaded: UploadedScreenshot = {
          id: payload.screenshot.screenshot.id,
          url: payload.screenshot.screenshot.originalKey,
          width: payload.screenshot.screenshot.width,
          height: payload.screenshot.screenshot.height,
          fileSize: payload.screenshot.screenshot.fileSize,
          mimeType: payload.screenshot.screenshot.mimeType,
          role: payload.screenshot.role,
        };
        onChange([...value, uploaded]);
        toast.success("Screenshot attached");
      } catch (err) {
        const message = err instanceof Error ? err.message : "Upload failed";
        toast.error(message);
      } finally {
        setUploading(false);
      }
    },
    [tradeId, value, onChange]
  );

  React.useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      if (disabled) return;
      const items = event.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item?.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            void uploadFile(file);
            return;
          }
        }
      }
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [uploadFile, disabled]);

  function onDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragOver(false);
    if (disabled) return;
    const files = Array.from(event.dataTransfer.files);
    for (const file of files) {
      if (file.type.startsWith("image/")) {
        void uploadFile(file);
      }
    }
  }

  function onDragOver(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!disabled) setDragOver(true);
  }

  function onDragLeave() {
    setDragOver(false);
  }

  async function removeScreenshot(id: string) {
    try {
      const response = await fetch(
        `/api/trades/${tradeId}/screenshots?screenshotId=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (!response.ok) {
        const err = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(err?.error ?? "Could not remove");
      }
      onChange(value.filter((s) => s.id !== id));
      toast.success("Screenshot removed");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Remove failed";
      toast.error(message);
    }
  }

  return (
    <div className="space-y-3">
      <div
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        className={cn(
          "relative flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/10 bg-white/[0.02] p-6 text-center transition-colors",
          dragOver && "border-emerald-500/60 bg-emerald-500/5",
          disabled && "opacity-50"
        )}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.04] text-muted-foreground">
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <ImageIconLucide className="h-4 w-4" aria-hidden />
          )}
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">
            Drop screenshots, paste, or click to upload
          </p>
          <p className="text-xs text-muted-foreground">
            PNG, JPEG, WebP · up to {MAX_FILES} per trade · max 10MB each
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || uploading || remaining <= 0}
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden />
            Choose file
          </Button>
          <span className="text-xs text-muted-foreground">
            or press <kbd className="rounded border border-white/10 bg-white/[0.04] px-1 font-mono text-[10px]">Ctrl/⌘ + V</kbd>
          </span>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED.join(",")}
          multiple
          className="hidden"
          disabled={disabled || uploading}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            for (const file of files) void uploadFile(file);
            e.target.value = "";
          }}
        />
        {uploading ? (
          <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-zinc-950/40 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-sm text-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Uploading…
            </div>
          </div>
        ) : null}
      </div>
      {value.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {value.map((screenshot) => (
            <li
              key={screenshot.id}
              className="group relative aspect-video overflow-hidden rounded-lg border border-white/[0.06] bg-zinc-900/40"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={screenshot.url}
                alt={`Trade screenshot ${screenshot.role}`}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => removeScreenshot(screenshot.id)}
                disabled={disabled}
                aria-label="Remove screenshot"
                className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-zinc-950/80 text-foreground opacity-0 transition-opacity hover:bg-destructive group-hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-zinc-950/90 to-transparent px-2 py-1.5 text-[10px] text-muted-foreground">
                <span className="uppercase tracking-wider">{screenshot.role}</span>
                <span>{(screenshot.fileSize / 1024).toFixed(0)}KB</span>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <ClipboardPaste className="h-3 w-3" aria-hidden />
        Tip: paste directly from your clipboard with Ctrl/⌘ + V
      </p>
    </div>
  );
}
