"use client";

import * as React from "react";
import { Mic, Square, Volume2, AlertCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export { VoiceRecorder } from "@/components/mind/voice-recorder";

interface VoiceRecorderCoachProps {
  onTranscript?: (text: string) => void;
  className?: string;
  disabled?: boolean;
}

export function VoiceRecorderCoach({ onTranscript, className, disabled }: VoiceRecorderCoachProps) {
  const [recording, setRecording] = React.useState(false);
  const [transcript, setTranscript] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const recognitionRef = React.useRef<unknown>(null);

  React.useEffect(() => {
    return () => {
      stopInternal();
    };
  }, []);

  function stopInternal() {
    const r = recognitionRef.current as { stop?: () => void } | null;
    if (r && typeof r.stop === "function") {
      try {
        r.stop();
      } catch {
        // noop
      }
    }
    recognitionRef.current = null;
    setRecording(false);
  }

  function startRecording() {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: new () => unknown;
      webkitSpeechRecognition?: new () => unknown;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setError("Speech recognition is not available in this browser.");
      toast.error("Speech recognition unavailable. Use Chrome or Edge.");
      return;
    }
    setError(null);
    setTranscript("");
    try {
      const recognition = new Ctor() as {
        continuous: boolean;
        interimResults: boolean;
        lang: string;
        onresult: (event: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void;
        onerror: (event: { error?: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = "en-US";
      recognition.onresult = (event) => {
        let finalText = "";
        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          if (!result) continue;
          const first = result[0];
          if (!first) continue;
          if (result.isFinal) finalText += `${first.transcript} `;
        }
        if (finalText) {
          setTranscript((prev) => `${prev}${finalText}`.trim());
        }
      };
      recognition.onerror = (event) => {
        if (event.error === "no-speech" || event.error === "aborted") return;
        setError(`Speech recognition: ${event.error ?? "unknown error"}`);
        stopInternal();
      };
      recognition.onend = () => {
        setRecording(false);
      };
      recognition.start();
      recognitionRef.current = recognition;
      setRecording(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not start";
      setError(msg);
    }
  }

  function stopAndSend() {
    const r = recognitionRef.current as { stop?: () => void } | null;
    if (r && typeof r.stop === "function") {
      try {
        r.stop();
      } catch {
        // noop
      }
    }
    recognitionRef.current = null;
    setRecording(false);
    if (transcript.trim()) {
      const text = transcript.trim();
      if (onTranscript) {
        onTranscript(text);
      } else if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("coach:voice", { detail: { text } }));
      }
      setTranscript("");
    } else {
      toast.warning("No speech captured.");
    }
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-xl border border-white/[0.08] bg-zinc-950/40 p-3",
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary/15 text-primary">
          <Volume2 className="h-3.5 w-3.5" aria-hidden />
        </span>
        <div>
          <p className="text-xs font-semibold">Voice mode</p>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {recording ? "Recording — release to send" : "Hold to talk"}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {recording ? (
          <Button
            type="button"
            size="sm"
            variant="destructive"
            onClick={stopAndSend}
            disabled={disabled}
            className="flex-1"
          >
            <Square className="h-3.5 w-3.5" aria-hidden /> Stop & send
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            onClick={startRecording}
            disabled={disabled}
            className="flex-1"
          >
            <Mic className="h-3.5 w-3.5" aria-hidden /> Start
          </Button>
        )}
      </div>

      {transcript ? (
        <div className="rounded-md border border-white/[0.06] bg-zinc-950/60 p-2 text-xs text-foreground/90">
          {transcript}
        </div>
      ) : null}

      {error ? (
        <div className="flex items-start gap-1.5 text-[11px] text-destructive">
          <AlertCircle className="h-3 w-3 shrink-0" aria-hidden /> {error}
        </div>
      ) : null}
    </div>
  );
}
