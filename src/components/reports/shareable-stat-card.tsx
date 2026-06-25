"use client";

import * as React from "react";
import { Download, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  generateStatCard,
  type CardFormat,
} from "@/lib/reports/shareable-cards";

interface ShareableStatCardProps {
  statKey: string;
  statValue: string;
  subtitle: string;
  caption: string;
  authorName?: string;
  authorHandle?: string;
  periodLabel?: string;
  initialFormat?: CardFormat;
  accent?: string;
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  card: ReturnType<typeof generateStatCard>,
  width: number,
  height: number
): void {
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, card.gradients.from);
  gradient.addColorStop(1, card.gradients.to);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const radial = ctx.createRadialGradient(
    width * 0.7,
    height * 0.3,
    0,
    width * 0.7,
    height * 0.3,
    width * 0.9
  );
  radial.addColorStop(0, `${card.accent}22`);
  radial.addColorStop(1, "transparent");
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = `${card.accent}33`;
  ctx.beginPath();
  ctx.arc(width * 0.15, height * 0.85, width * 0.35, 0, Math.PI * 2);
  ctx.fill();

  const pad = width * 0.08;

  ctx.font = `600 ${Math.round(width * 0.03)}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.textBaseline = "top";
  ctx.fillText((card.subtitle ?? "").toUpperCase(), pad, pad);

  const statSize =
    card.format === "IG_SQUARE"
      ? Math.round(width * 0.2)
      : Math.round(width * 0.16);
  ctx.font = `900 ${statSize}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "middle";
  const statY = height * 0.42;
  ctx.fillText(card.statValue, pad, statY);

  const captionSize = Math.round(width * 0.035);
  ctx.font = `400 ${captionSize}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.textBaseline = "top";
  wrapText(ctx, card.caption ?? "", pad, statY + statSize * 0.7, width - pad * 2, captionSize * 1.5);

  if (card.authorName) {
    ctx.font = `600 ${Math.round(width * 0.028)}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.textBaseline = "bottom";
    ctx.fillText(card.authorName, pad, height - pad - width * 0.04);
    if (card.authorHandle) {
      ctx.font = `400 ${Math.round(width * 0.024)}px Inter, system-ui, sans-serif`;
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.fillText(`@${card.authorHandle}`, pad, height - pad);
    }
  }

  ctx.font = `700 ${Math.round(width * 0.024)}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.fillText("OPENTRACKER", width - pad, height - pad);
  ctx.textAlign = "left";
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): void {
  const words = text.split(" ");
  let line = "";
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    const metrics = ctx.measureText(test);
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}

export function ShareableStatCard({
  statKey,
  statValue,
  subtitle,
  caption,
  authorName,
  authorHandle,
  periodLabel,
  initialFormat = "IG_SQUARE",
  accent = "#3B82F6",
}: ShareableStatCardProps) {
  const [format, setFormat] = React.useState<CardFormat>(initialFormat);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [dataUrl, setDataUrl] = React.useState<string>("");
  const [downloading, setDownloading] = React.useState(false);

  const card = React.useMemo(
    () =>
      generateStatCard({
        statKey,
        statValue,
        subtitle: periodLabel ?? subtitle,
        caption,
        format,
        accent,
        authorName,
        authorHandle,
      }),
    [statKey, statValue, subtitle, caption, format, accent, authorName, authorHandle, periodLabel]
  );

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = card.width;
    canvas.height = card.height;
    drawCard(ctx, card, card.width, card.height);
    setDataUrl(canvas.toDataURL("image/png"));
  }, [card]);

  async function handleDownload() {
    if (!dataUrl) return;
    setDownloading(true);
    try {
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `opentracker-${statKey}-${format}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast.success("Card downloaded");
    } finally {
      setDownloading(false);
    }
  }

  async function handleShare() {
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        const blob = await (await fetch(dataUrl)).blob();
        const file = new File(
          [blob],
          `opentracker-${statKey}-${format}.png`,
          { type: "image/png" }
        );
        if (
          navigator.canShare &&
          navigator.canShare({ files: [file] })
        ) {
          await navigator.share({
            title: subtitle,
            text: caption,
            files: [file],
          });
          return;
        }
        await navigator.share({ title: subtitle, text: caption });
        return;
      }
      await navigator.clipboard.writeText(dataUrl);
      toast.success("Card image copied to clipboard");
    } catch {
      toast.error("Sharing not available — try Download instead");
    }
  }

  const previewAspect =
    format === "IG_SQUARE"
      ? "aspect-square"
      : format === "TWITTER"
        ? "aspect-[16/9]"
        : "aspect-[9/16]";

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-medium text-foreground">
            {subtitle}
          </div>
          <div className="text-xs text-muted-foreground">{caption}</div>
        </div>
        <div className="flex items-center gap-2">
          <div className="space-y-1">
            <Label htmlFor="card-format" className="sr-only">
              Format
            </Label>
            <Select value={format} onValueChange={(v) => setFormat(v as CardFormat)}>
              <SelectTrigger id="card-format" size="sm" className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="IG_SQUARE">Instagram 1:1</SelectItem>
                <SelectItem value="TWITTER">Twitter 16:9</SelectItem>
                <SelectItem value="STORY">Story 9:16</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>
      <div className="flex justify-center rounded-xl border border-white/[0.06] bg-zinc-950/40 p-4">
        <div
          className={`relative ${previewAspect} max-h-[360px] w-auto overflow-hidden rounded-lg shadow-2xl`}
          style={{ width: "auto" }}
        >
          {dataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={dataUrl}
              alt={`${subtitle} — ${statValue}`}
              className="h-full w-full object-contain"
            />
          ) : null}
          <canvas ref={canvasRef} className="hidden" />
        </div>
      </div>
      <div className="flex items-center justify-end gap-2">
        <Button variant="outline" size="sm" onClick={handleShare}>
          <Share2 className="h-4 w-4" aria-hidden />
          Share
        </Button>
        <Button size="sm" onClick={handleDownload} disabled={downloading}>
          {downloading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Download className="h-4 w-4" aria-hidden />
          )}
          Download PNG
        </Button>
      </div>
    </div>
  );
}
