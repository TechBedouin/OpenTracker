import Link from "next/link";

import { Button } from "@/components/ui/button";
import { ChartUploader } from "@/components/charts/chart-uploader";
import { PatternQuiz } from "@/components/charts/pattern-quiz";
import { GlassCard } from "@/components/ui/glass";
import { Sparkles, ClipboardPaste, Upload, Zap } from "lucide-react";

export const dynamic = "force-dynamic";

export default function UploadPage() {
  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Chart Vault
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Upload charts
          </h1>
          <p className="text-sm text-muted-foreground">
            Drop TradingView screenshots, paste from your clipboard, or pick
            multiple files. We&apos;ll detect structure events, OCR the chart, and
            prepare it for tagging.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/charts">← All charts</Link>
        </Button>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px]">
        <GlassCard intensity="low" className="p-6">
          <ChartUploader />
        </GlassCard>

        <div className="space-y-4">
          <GlassCard intensity="low" className="p-4">
            <h3 className="text-sm font-semibold">Upload tips</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
              <li className="flex items-start gap-2">
                <Upload className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                Drag multiple files in one batch — up to 5 at a time.
              </li>
              <li className="flex items-start gap-2">
                <ClipboardPaste className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                Press <kbd className="rounded border border-white/10 bg-white/[0.04] px-1 font-mono text-[10px]">Ctrl/⌘ + V</kbd>{" "}
                to paste from clipboard.
              </li>
              <li className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                The vault auto-detects pair, timeframe, and session from the chart.
              </li>
              <li className="flex items-start gap-2">
                <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                Max 25MB per file · PNG, JPEG, WebP.
              </li>
            </ul>
          </GlassCard>
          <GlassCard intensity="low" className="p-4">
            <h3 className="text-sm font-semibold">Pattern Quiz</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Train your eye on your own chart library.
            </p>
            <div className="mt-3">
              <PatternQuiz />
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
