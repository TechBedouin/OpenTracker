"use client";

import * as React from "react";
import { Eye, ImageIcon, Loader2, Sparkles, Upload, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface ChartAnalysisPanelProps {
  className?: string;
  onApplyToChat?: (text: string) => void;
}

interface AnalysisResult {
  observations: string[];
  bias: string;
  structure: string;
  liquidity: string;
  verdict: string;
  fullText: string;
}

export function ChartAnalysisPanel({ className, onApplyToChat }: ChartAnalysisPanelProps) {
  const [imageData, setImageData] = React.useState<{ url: string; width: number; height: number } | null>(null);
  const [note, setNote] = React.useState("");
  const [analyzing, setAnalyzing] = React.useState(false);
  const [result, setResult] = React.useState<AnalysisResult | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  async function handleFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error("Use PNG, JPEG, or WebP");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error("Max 8MB");
      return;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(file);
    });
    const dims = await getImageDimensions(dataUrl);
    if (dims.width > 1024 || dims.height > 1024) {
      toast.warning("Images > 1024px will be auto-scaled by the model.");
    }
    setImageData({ url: dataUrl, width: dims.width, height: dims.height });
    setResult(null);
  }

  async function runAnalysis() {
    if (!imageData) return;
    setAnalyzing(true);
    setResult(null);
    try {
      const res = await fetch("/api/coach/chart-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: imageData.url,
          note,
          mimeType: imageData.url.startsWith("data:image/png")
            ? "image/png"
            : imageData.url.startsWith("data:image/webp")
              ? "image/webp"
              : "image/jpeg",
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Analysis failed");
      }
      const data = (await res.json()) as { result: AnalysisResult };
      setResult(data.result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Analysis failed";
      toast.error(msg);
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div
        className={cn(
          "group relative flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/[0.08] bg-zinc-950/40 p-4 text-center text-xs text-muted-foreground",
          imageData ? "border-solid p-2" : "",
        )}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          const file = event.dataTransfer.files[0];
          if (file) void handleFile(file);
        }}
      >
        {imageData ? (
          <div className="relative w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageData.url}
              alt="chart"
              className="mx-auto max-h-72 w-auto rounded-md border border-white/[0.06]"
            />
            <button
              type="button"
              onClick={() => {
                setImageData(null);
                setResult(null);
              }}
              className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-md bg-zinc-950/80 text-foreground hover:bg-zinc-900"
              aria-label="Remove image"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
        ) : (
          <>
            <ImageIcon className="h-7 w-7 text-muted-foreground/60" aria-hidden />
            <p>Drop a chart screenshot, or click to browse.</p>
            <p className="text-[10px]">PNG / JPEG / WebP. Max 8MB. Will be scaled to 1024px.</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden /> Browse
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
                e.target.value = "";
              }}
            />
          </>
        )}
      </div>

      <Textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Optional context: 'HTF H4, looking for long at PDH…'"
        rows={2}
        className="text-xs"
      />

      <div className="flex items-center gap-2">
        <Button
          onClick={runAnalysis}
          disabled={!imageData || analyzing}
          className="flex-1"
        >
          {analyzing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Analyzing…
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" aria-hidden /> Describe structure
            </>
          )}
        </Button>
        {result && onApplyToChat ? (
          <Button
            variant="outline"
            onClick={() => onApplyToChat(result.fullText)}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> To chat
          </Button>
        ) : null}
      </div>

      {result ? (
        <div className="rounded-2xl border border-white/[0.08] bg-zinc-950/60 p-4">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge variant="glass" size="sm">
              Bias: {result.bias}
            </Badge>
            <Badge variant="info" size="sm">
              {result.structure}
            </Badge>
            <Badge variant="outline" size="sm">
              {result.liquidity}
            </Badge>
          </div>
          <ul className="space-y-1 text-xs leading-relaxed">
            {result.observations.map((o, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <span>{o}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 rounded-md border border-warning/15 bg-warning/5 p-2 text-xs text-warning">
            {result.verdict}
          </p>
        </div>
      ) : null}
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
