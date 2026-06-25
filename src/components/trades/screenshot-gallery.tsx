"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ScreenshotItem {
  id: string;
  url: string;
  width: number;
  height: number;
  fileSize: number;
  mimeType: string;
  role: string;
  caption?: string | null;
}

interface ScreenshotGalleryProps {
  screenshots: ScreenshotItem[];
  onRemove?: (id: string) => void;
  className?: string;
}

export function ScreenshotGallery({
  screenshots,
  onRemove,
  className,
}: ScreenshotGalleryProps) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [lightbox, setLightbox] = React.useState(false);
  const active = screenshots[activeIndex];
  const total = screenshots.length;

  React.useEffect(() => {
    if (activeIndex >= total) {
      setActiveIndex(0);
    }
  }, [activeIndex, total]);

  if (total === 0) {
    return (
      <div
        className={cn(
          "flex h-40 items-center justify-center rounded-2xl border border-dashed border-white/[0.08] bg-zinc-950/40 text-sm text-muted-foreground",
          className
        )}
      >
        No screenshots yet
      </div>
    );
  }

  function next() {
    setActiveIndex((idx) => (idx + 1) % total);
  }
  function previous() {
    setActiveIndex((idx) => (idx - 1 + total) % total);
  }

  return (
    <div className={cn("space-y-3", className)}>
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-zinc-950/60">
        <button
          type="button"
          className="group relative block aspect-video w-full"
          onClick={() => setLightbox(true)}
          aria-label="Open screenshot fullscreen"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={active?.url}
            alt={`Trade screenshot ${active?.role}`}
            className="h-full w-full object-contain"
          />
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-zinc-950/70 px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
            {active?.role}
          </span>
          <span className="absolute right-3 top-3 rounded-full bg-zinc-950/70 px-2 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">
            {activeIndex + 1} / {total}
          </span>
        </button>
        {total > 1 ? (
          <>
            <Button
              type="button"
              variant="glass"
              size="icon"
              className="absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9"
              onClick={previous}
              aria-label="Previous screenshot"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </Button>
            <Button
              type="button"
              variant="glass"
              size="icon"
              className="absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9"
              onClick={next}
              aria-label="Next screenshot"
            >
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Button>
          </>
        ) : null}
        {onRemove && active ? (
          <Button
            type="button"
            variant="destructive"
            size="icon"
            className="absolute bottom-3 right-3 h-8 w-8"
            onClick={() => onRemove(active.id)}
            aria-label="Delete screenshot"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
          </Button>
        ) : null}
      </div>
      {total > 1 ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {screenshots.map((screenshot, index) => (
            <button
              key={screenshot.id}
              type="button"
              onClick={() => setActiveIndex(index)}
              className={cn(
                "relative h-14 w-24 shrink-0 overflow-hidden rounded-md border border-white/[0.06] transition-all",
                index === activeIndex
                  ? "ring-2 ring-primary ring-offset-2 ring-offset-background"
                  : "opacity-60 hover:opacity-100"
              )}
              aria-label={`Show screenshot ${index + 1}`}
              aria-current={index === activeIndex}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={screenshot.url}
                alt=""
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}
      {lightbox && active ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-modal flex items-center justify-center bg-black/80 backdrop-blur"
          onClick={() => setLightbox(false)}
        >
          <button
            type="button"
            onClick={() => setLightbox(false)}
            className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-foreground hover:bg-white/[0.1]"
            aria-label="Close screenshot"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={active.url}
            alt={`Trade screenshot ${active.role} full size`}
            className="max-h-[90vh] max-w-[90vw] object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : null}
    </div>
  );
}
