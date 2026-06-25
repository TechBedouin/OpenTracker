"use client";

import * as React from "react";
import { Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface UploadedVoiceNote {
  id: string;
  durationSec: number;
  audioUrl: string;
  transcript?: string | null;
}

interface VoiceNoteUploaderProps {
  value: UploadedVoiceNote | null;
  onChange: (note: UploadedVoiceNote | null) => void;
  className?: string;
}

export function VoiceNoteUploader({ value, onChange, className }: VoiceNoteUploaderProps) {
  const [uploading, setUploading] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("audio", file);
      const res = await fetch("/api/voice-notes", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        toast.error(err?.error ?? "Could not upload voice note");
        return;
      }
      const payload = (await res.json()) as { voiceNote: UploadedVoiceNote };
      onChange(payload.voiceNote);
      toast.success("Voice note uploaded");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upload failed";
      toast.error(message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className={cn("space-y-2", className)}>
      <input
        ref={inputRef}
        type="file"
        accept="audio/*"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />
      {value ? (
        <div className="flex items-center justify-between rounded-md border border-white/[0.06] bg-white/[0.02] p-3">
          <div>
            <p className="text-sm font-medium">Voice note attached</p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              {value.durationSec}s
              {value.transcript ? ` · ${value.transcript.slice(0, 60)}` : ""}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onChange(null)}
            aria-label="Remove voice note"
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Upload className="h-4 w-4" aria-hidden />
          )}
          Upload audio file
        </Button>
      )}
    </div>
  );
}
