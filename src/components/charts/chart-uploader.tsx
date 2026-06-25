"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ClipboardPaste,
  Image as ImageIcon,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fileToDataUrl, formatBytes, isImageMime } from "@/lib/charts/image-utils";

const MAX_FILES = 5;
const MAX_BYTES = 25 * 1024 * 1024;
const ACCEPTED = ["image/png", "image/jpeg", "image/jpg", "image/webp"];

export interface UploaderFile {
  id: string;
  file: File;
  previewUrl: string;
  status: "pending" | "uploading" | "done" | "error";
  error?: string;
  chartId?: string;
}

interface ChartUploaderProps {
  onComplete?: (chartIds: string[]) => void;
  className?: string;
  compact?: boolean;
}

async function fileToDataUrlAndMeta(file: File): Promise<{
  dataUrl: string;
  width: number;
  height: number;
}> {
  const dataUrl = await fileToDataUrl(file);
  const meta = await new Promise<{ width: number; height: number }>(
    (resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
        URL.revokeObjectURL(img.src);
      };
      img.onerror = () => {
        URL.revokeObjectURL(img.src);
        reject(new Error("Could not read image"));
      };
      img.src = dataUrl;
    }
  );
  return { dataUrl, ...meta };
}

export function ChartUploader({
  onComplete,
  className,
  compact = false,
}: ChartUploaderProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [files, setFiles] = React.useState<UploaderFile[]>([]);
  const [dragOver, setDragOver] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const uploadMutation = useMutation({
    mutationFn: async (input: {
      base64: string;
      filename: string;
      mimeType: string;
      fileSize: number;
      width: number;
      height: number;
    }) => {
      const res = await fetch("/api/charts/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(err?.error ?? "Upload failed");
      }
      return res.json() as Promise<{ screenshot: { id: string } }>;
    },
  });

  const remaining = MAX_FILES - files.length;

  const uploadOne = React.useCallback(
    async (entry: UploaderFile) => {
      setFiles((prev) =>
        prev.map((f) => (f.id === entry.id ? { ...f, status: "uploading" } : f))
      );
      try {
        const meta = await fileToDataUrlAndMeta(entry.file);
        const result = await uploadMutation.mutateAsync({
          base64: meta.dataUrl,
          filename: entry.file.name,
          mimeType: entry.file.type,
          fileSize: entry.file.size,
          width: meta.width,
          height: meta.height,
        });
        setFiles((prev) =>
          prev.map((f) =>
            f.id === entry.id
              ? { ...f, status: "done", chartId: result.screenshot.id }
              : f
          )
        );
        return result.screenshot.id;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Upload failed";
        setFiles((prev) =>
          prev.map((f) =>
            f.id === entry.id ? { ...f, status: "error", error: message } : f
          )
        );
        return null;
      }
    },
    [uploadMutation]
  );

  React.useEffect(() => {
    if (files.some((f) => f.status === "uploading")) return;
    if (files.every((f) => f.status !== "pending")) return;
    const next = files.find((f) => f.status === "pending");
    if (next) {
      void uploadOne(next);
    }
  }, [files, uploadOne]);

  React.useEffect(() => {
    const allDone = files.length > 0 && files.every((f) => f.status === "done");
    if (!allDone) return;
    const ids = files.map((f) => f.chartId).filter((id): id is string => Boolean(id));
    if (ids.length === 0) return;
    toast.success(
      `Uploaded ${ids.length} chart${ids.length === 1 ? "" : "s"}`
    );
    void queryClient.invalidateQueries({ queryKey: ["charts"] });
    if (onComplete) onComplete(ids);
    setTimeout(() => {
      setFiles([]);
      router.refresh();
    }, 1000);
  }, [files, queryClient, onComplete, router]);

  React.useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      if (files.length >= MAX_FILES) return;
      const items = event.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item?.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            queueFile(file);
            return;
          }
        }
      }
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files.length]);

  function queueFile(file: File) {
    if (files.length >= MAX_FILES) {
      toast.error(`You can upload at most ${MAX_FILES} at once`);
      return;
    }
    if (!isImageMime(file.type)) {
      toast.error("Use PNG, JPEG, or WebP");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error(`${file.name} is larger than 25MB`);
      return;
    }
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const previewUrl = URL.createObjectURL(file);
    setFiles((prev) => [
      ...prev,
      { id, file, previewUrl, status: "pending" },
    ]);
  }

  function onDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragOver(false);
    const dropped = Array.from(event.dataTransfer.files);
    for (const f of dropped) queueFile(f);
  }

  function removeFile(id: string) {
    setFiles((prev) => {
      const next = prev.filter((f) => f.id !== id);
      const removed = prev.find((f) => f.id === id);
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return next;
    });
  }

  React.useEffect(() => {
    return () => {
      files.forEach((f) => URL.revokeObjectURL(f.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={cn("space-y-4", className)}>
      <div
        onDrop={onDrop}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        className={cn(
          "relative flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/10 bg-white/[0.02] p-6 text-center transition-colors",
          dragOver && "border-emerald-500/60 bg-emerald-500/5",
          compact && "p-4"
        )}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.04] text-muted-foreground">
          <Upload className="h-4 w-4" aria-hidden />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">
            Drop charts, paste, or click to upload
          </p>
          <p className="text-xs text-muted-foreground">
            PNG, JPEG, WebP · up to {MAX_FILES} per batch · max {formatBytes(MAX_BYTES)} each
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => inputRef.current?.click()}
            disabled={remaining <= 0}
          >
            <ImageIcon className="h-3.5 w-3.5" aria-hidden />
            Choose files
          </Button>
          <span className="text-xs text-muted-foreground">
            or <kbd className="rounded border border-white/10 bg-white/[0.04] px-1 font-mono text-[10px]">Ctrl/⌘ + V</kbd> to paste
          </span>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED.join(",")}
          multiple
          className="hidden"
          onChange={(e) => {
            const list = Array.from(e.target.files ?? []);
            for (const f of list) queueFile(f);
            e.target.value = "";
          }}
        />
      </div>
      {files.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {files.map((f) => (
            <li
              key={f.id}
              className="group relative aspect-video overflow-hidden rounded-lg border border-white/[0.06] bg-zinc-900/40"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={f.previewUrl}
                alt={f.file.name}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => removeFile(f.id)}
                aria-label="Remove"
                className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-zinc-950/80 text-foreground opacity-0 transition-opacity hover:bg-destructive group-hover:opacity-100"
                disabled={f.status === "uploading"}
              >
                <X className="h-3 w-3" aria-hidden />
              </button>
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-zinc-950/90 to-transparent px-2 py-1.5 text-[10px] text-muted-foreground">
                <span className="truncate">{f.file.name}</span>
                {f.status === "uploading" ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                ) : f.status === "done" ? (
                  <CheckCircle2 className="h-3 w-3 text-emerald-400" aria-hidden />
                ) : f.status === "error" ? (
                  <span className="text-destructive">!</span>
                ) : (
                  <span>{formatBytes(f.file.size)}</span>
                )}
              </div>
              {f.status === "error" && f.error ? (
                <div className="absolute inset-0 flex items-end bg-destructive/30 p-2 text-[10px] text-foreground">
                  {f.error}
                </div>
              ) : null}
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
