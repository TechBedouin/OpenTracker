"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, RotateCcw, Share2, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { easing, duration } from "@/lib/motion";
import type { YearWrappedData } from "@/lib/reports/year-wrapped-data";
import { WrappedSlideIntro } from "@/components/reports/wrapped-slide-intro";
import { WrappedSlideOverview } from "@/components/reports/wrapped-slide-overview";
import { WrappedSlideVolume } from "@/components/reports/wrapped-slide-volume";
import { WrappedSlidePattern } from "@/components/reports/wrapped-slide-pattern";
import { WrappedSlideBreakthrough } from "@/components/reports/wrapped-slide-breakthrough";
import { WrappedSlideSetback } from "@/components/reports/wrapped-slide-setback";
import { WrappedSlideHabit } from "@/components/reports/wrapped-slide-habit";
import { WrappedSlidePairs } from "@/components/reports/wrapped-slide-pairs";
import { WrappedSlideLetter } from "@/components/reports/wrapped-slide-letter";
import { WrappedSlideOutro } from "@/components/reports/wrapped-slide-outro";

interface YearWrappedProps {
  data: YearWrappedData;
  shareUrl?: string;
  onClose?: () => void;
}

const TOTAL_SLIDES = 10;

export function YearWrapped({ data, shareUrl, onClose }: YearWrappedProps) {
  const [index, setIndex] = React.useState(0);
  const [direction, setDirection] = React.useState(1);
  const [isDesktop, setIsDesktop] = React.useState(false);
  const reduced = useReducedMotion();

  React.useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const go = React.useCallback(
    (next: number) => {
      setDirection(next > index ? 1 : -1);
      setIndex(Math.max(0, Math.min(TOTAL_SLIDES - 1, next)));
    },
    [index]
  );

  const next = React.useCallback(() => {
    setDirection(1);
    setIndex((cur) => Math.min(TOTAL_SLIDES - 1, cur + 1));
  }, []);
  const prev = React.useCallback(() => {
    setDirection(-1);
    setIndex((cur) => Math.max(0, cur - 1));
  }, []);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "Enter") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        prev();
      } else if (e.key === "Escape") {
        onClose?.();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, onClose]);

  const slideProps = {
    data,
    active: true,
    onNext: next,
    isDesktop,
    reduced: Boolean(reduced),
  };

  const variants = isDesktop
    ? {
        enter: (dir: number) => ({
          opacity: 0,
          scale: dir > 0 ? 1.04 : 0.96,
        }),
        center: { opacity: 1, scale: 1 },
        exit: (dir: number) => ({
          opacity: 0,
          scale: dir > 0 ? 0.96 : 1.04,
        }),
      }
    : {
        enter: (dir: number) => ({
          opacity: 0,
          x: dir > 0 ? "8%" : "-8%",
        }),
        center: { opacity: 1, x: 0 },
        exit: (dir: number) => ({
          opacity: 0,
          x: dir > 0 ? "-8%" : "8%",
        }),
      };

  const transition = isDesktop
    ? { duration: duration.slow, ease: easing.inOutQuart }
    : { duration: duration.base, ease: easing.outQuart };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black">
      <div className="absolute inset-0 bg-gradient-to-b from-zinc-950 via-black to-zinc-950" />
      <div
        className="absolute inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(60% 50% at 50% 0%, rgba(59,130,246,0.18), transparent 70%), radial-gradient(50% 60% at 80% 90%, rgba(124,58,237,0.14), transparent 70%)",
        }}
      />

      <button
        type="button"
        onClick={onClose}
        aria-label="Close Year Wrapped"
        className="absolute right-4 top-4 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/70 backdrop-blur-md transition-colors hover:bg-white/[0.1] hover:text-white"
      >
        <X className="h-5 w-5" aria-hidden />
      </button>

      <div className="relative h-full w-full">
        <AnimatePresence custom={direction} mode="wait">
          <motion.div
            key={index}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={transition}
            className="absolute inset-0"
          >
            {renderSlide(index, slideProps)}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
        {Array.from({ length: TOTAL_SLIDES }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Go to slide ${i + 1}`}
            onClick={() => go(i)}
            className={cn(
              "h-1.5 rounded-full transition-all duration-base ease-out-quart",
              i === index
                ? "w-8 bg-white"
                : "w-1.5 bg-white/30 hover:bg-white/60"
            )}
          />
        ))}
      </div>

      <div className="absolute bottom-6 right-4 z-20 hidden items-center gap-1.5 sm:flex">
        <button
          type="button"
          onClick={prev}
          disabled={index === 0}
          aria-label="Previous slide"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/70 transition-colors hover:bg-white/[0.1] hover:text-white disabled:opacity-30"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={next}
          disabled={index === TOTAL_SLIDES - 1}
          aria-label="Next slide"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/70 transition-colors hover:bg-white/[0.1] hover:text-white disabled:opacity-30"
        >
          <ChevronRight className="h-5 w-5" aria-hidden />
        </button>
      </div>

      <div className="absolute bottom-6 left-4 z-20 hidden items-center gap-2 sm:flex">
        <button
          type="button"
          onClick={() => go(0)}
          aria-label="Replay"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/60 transition-colors hover:bg-white/[0.1] hover:text-white"
        >
          <RotateCcw className="h-4 w-4" aria-hidden />
        </button>
        {shareUrl ? (
          <a
            href={shareUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="Share"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/60 transition-colors hover:bg-white/[0.1] hover:text-white"
          >
            <Share2 className="h-4 w-4" aria-hidden />
          </a>
        ) : null}
      </div>

      <div className="pointer-events-none absolute top-4 left-1/2 z-20 -translate-x-1/2 text-[10px] uppercase tracking-[0.3em] text-white/30">
        OpenTracker · Year Wrapped
      </div>
    </div>
  );
}

interface SlideProps {
  data: YearWrappedData;
  active: boolean;
  onNext: () => void;
  isDesktop: boolean;
  reduced: boolean;
}

function renderSlide(index: number, props: SlideProps): React.ReactNode {
  switch (index) {
    case 0:
      return <WrappedSlideIntro {...props} />;
    case 1:
      return <WrappedSlideOverview {...props} />;
    case 2:
      return <WrappedSlideVolume {...props} />;
    case 3:
      return <WrappedSlidePattern {...props} />;
    case 4:
      return <WrappedSlideBreakthrough {...props} />;
    case 5:
      return <WrappedSlideSetback {...props} />;
    case 6:
      return <WrappedSlideHabit {...props} />;
    case 7:
      return <WrappedSlidePairs {...props} />;
    case 8:
      return <WrappedSlideLetter {...props} />;
    case 9:
      return <WrappedSlideOutro {...props} />;
    default:
      return null;
  }
}
