"use client";

import * as React from "react";
import { Mic, Square, Loader2, AlertCircle, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { createAudioAnalyzer, wordsFromTranscript, type VoiceToneMetrics } from "@/lib/mind/voice-tone";

const MAX_DURATION_SEC = 300;
const RMS_BAR_COUNT = 32;

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionWindow {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
}

interface VoiceRecorderProps {
  onComplete?: (result: {
    audioBlob: Blob | null;
    durationSec: number;
    transcript: string;
    metrics: VoiceToneMetrics;
  }) => void;
  className?: string;
  autoTranscribe?: boolean;
}

export function VoiceRecorder({ onComplete, className, autoTranscribe = true }: VoiceRecorderProps) {
  const [recording, setRecording] = React.useState(false);
  const [elapsed, setElapsed] = React.useState(0);
  const [transcript, setTranscript] = React.useState("");
  const [interim, setInterim] = React.useState("");
  const [levels, setLevels] = React.useState<number[]>(() => new Array(RMS_BAR_COUNT).fill(0));
  const [error, setError] = React.useState<string | null>(null);
  const [supported, setSupported] = React.useState(true);

  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const chunksRef = React.useRef<Blob[]>([]);
  const analyzerRef = React.useRef<Awaited<ReturnType<typeof createAudioAnalyzer>> | null>(null);
  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null);
  const startTimeRef = React.useRef<number>(0);
  const tickRef = React.useRef<number | null>(null);
  const stopRequestedRef = React.useRef(false);

  React.useEffect(() => {
    if (typeof window === "undefined") {
      setSupported(false);
      return;
    }
    const w = window as unknown as SpeechRecognitionWindow;
    setSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  React.useEffect(() => {
    return () => {
      stopInternal(true);
    };
  }, []);

  function stopInternal(silent: boolean) {
    if (tickRef.current !== null) {
      window.clearInterval(tickRef.current);
      tickRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        /* noop */
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        /* noop */
      }
    }
    if (analyzerRef.current) {
      try {
        analyzerRef.current.close();
      } catch {
        /* noop */
      }
      analyzerRef.current = null;
    }
    if (!silent) {
      setRecording(false);
    }
  }

  async function startRecording() {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Microphone access is not available in this browser.");
      return;
    }
    setError(null);
    setTranscript("");
    setInterim("");
    setElapsed(0);
    setLevels(new Array(RMS_BAR_COUNT).fill(0));
    chunksRef.current = [];
    stopRequestedRef.current = false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: pickMimeType() });
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        void finalize(blob);
      };
      recorder.start(250);

      const analyzer = await createAudioAnalyzer({
        onRms: (rms) => {
          setLevels((prev) => {
            const next = prev.slice(1);
            next.push(Math.min(1, rms * 6));
            return next;
          });
        },
        transcript,
      });
      analyzerRef.current = analyzer;
      await analyzer.start();

      startTimeRef.current = performance.now();
      tickRef.current = window.setInterval(() => {
        const seconds = Math.floor((performance.now() - startTimeRef.current) / 1000);
        setElapsed(seconds);
        if (seconds >= MAX_DURATION_SEC && !stopRequestedRef.current) {
          stopRequestedRef.current = true;
          stopInternal(false);
        }
      }, 250);

      if (autoTranscribe) {
        const w = window as unknown as SpeechRecognitionWindow;
        const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
        if (Ctor) {
          const recognition = new Ctor();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = "en-US";
          recognition.onresult = (event) => {
            let finalText = "";
            let interimText = "";
            for (let i = 0; i < event.results.length; i += 1) {
              const result = event.results[i];
              if (!result) continue;
              const first = result[0];
              if (!first) continue;
              if (result.isFinal) finalText += `${first.transcript} `;
              else interimText += first.transcript;
            }
            if (finalText) {
              setTranscript((prev) => `${prev}${finalText}`.trim());
            }
            setInterim(interimText);
          };
          recognition.onerror = (event) => {
            if (event.error === "no-speech" || event.error === "aborted") return;
            setError(`Speech recognition: ${event.error ?? "unknown error"}`);
          };
          recognition.onend = () => {
            recognitionRef.current = null;
          };
          try {
            recognition.start();
            recognitionRef.current = recognition;
          } catch (err) {
            const message = err instanceof Error ? err.message : "Could not start speech recognition";
            toast.warning(message);
          }
        }
      }

      setRecording(true);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not access the microphone";
      setError(message);
      toast.error(message);
    }
  }

  async function finalize(blob: Blob) {
    const metrics =
      (await analyzerRef.current?.stop()) ?? {
        toneScore: 0,
        pitchVar: 0,
        rateWPM: 0,
        sentiment: "unknown" as const,
        rmsAvg: 0,
        pitchAvg: 0,
        durationSec: elapsed,
      };
    analyzerRef.current = null;
    const wc = wordsFromTranscript(transcript);
    if (metrics.rateWPM === 0 && metrics.durationSec > 0) {
      metrics.rateWPM = Math.round((wc / metrics.durationSec) * 60);
    }
    onComplete?.({
      audioBlob: blob.size > 0 ? blob : null,
      durationSec: metrics.durationSec,
      transcript: transcript.trim(),
      metrics,
    });
  }

  function stopRecording() {
    stopRequestedRef.current = true;
    stopInternal(false);
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-4 rounded-2xl border border-white/[0.06] bg-zinc-950/60 p-5",
        className
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary/15 text-primary">
            <Volume2 className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold">Voice note</p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              {recording ? "Recording" : supported ? "Idle" : "Speech API unavailable"}
            </p>
          </div>
        </div>
        <span className="font-numeric text-lg font-semibold tabular-nums">
          {formatDuration(elapsed)} / {formatDuration(MAX_DURATION_SEC)}
        </span>
      </div>

      <div className="flex h-16 items-end gap-1">
        {levels.map((value, idx) => (
          <span
            key={idx}
            aria-hidden
            className={cn(
              "block w-2 flex-1 rounded-sm transition-all duration-100 ease-out-quart",
              recording ? "bg-primary" : "bg-white/[0.06]"
            )}
            style={{
              height: `${Math.max(6, value * 100)}%`,
              opacity: recording ? 0.6 + value * 0.4 : 0.3,
            }}
          />
        ))}
      </div>

      {transcript || interim ? (
        <div className="rounded-md border border-white/[0.06] bg-white/[0.02] p-3 text-sm text-foreground/90">
          <p className="whitespace-pre-wrap">
            {transcript}
            {interim ? <span className="text-muted-foreground"> {interim}</span> : null}
          </p>
        </div>
      ) : null}

      {error ? (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
          <AlertCircle className="h-4 w-4" aria-hidden />
          {error}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {!recording ? (
          <Button type="button" onClick={startRecording} disabled={!supported}>
            <Mic className="h-4 w-4" aria-hidden /> Record
          </Button>
        ) : (
          <Button type="button" variant="destructive" onClick={stopRecording}>
            <Square className="h-4 w-4" aria-hidden /> Stop
          </Button>
        )}
        {recording ? (
          <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> Live
          </span>
        ) : null}
      </div>
    </div>
  );
}

function pickMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "audio/webm";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4",
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return "";
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
