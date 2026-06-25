"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Share2, Download, RotateCcw, Sparkles } from "lucide-react";
import confetti from "canvas-confetti";

import { easing, duration, springConfigs } from "@/lib/motion";
import { Button } from "@/components/ui/button";
import type { WrappedSlideProps } from "@/components/reports/wrapped-types";
import { fmtR } from "@/components/reports/wrapped-types";

function fireConfetti() {
  const colors = ["#10b981", "#3b82f6", "#7c3aed", "#f59e0b", "#ffffff"];
  const end = Date.now() + 1200;
  (function frame() {
    confetti({
      particleCount: 4,
      angle: 60,
      spread: 70,
      origin: { x: 0, y: 0.7 },
      colors,
      disableForReducedMotion: true,
      scalar: 0.9,
    });
    confetti({
      particleCount: 4,
      angle: 120,
      spread: 70,
      origin: { x: 1, y: 0.7 },
      colors,
      disableForReducedMotion: true,
      scalar: 0.9,
    });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
  confetti({
    particleCount: 80,
    spread: 100,
    origin: { y: 0.5 },
    colors,
    disableForReducedMotion: true,
  });
}

export function WrappedSlideOutro({ data, reduced, onNext }: WrappedSlideProps) {
  const firedRef = React.useRef(false);

  React.useEffect(() => {
    if (reduced) return;
    if (firedRef.current) return;
    firedRef.current = true;
    const id = window.setTimeout(fireConfetti, 400);
    return () => window.clearTimeout(id);
  }, [reduced]);

  const cards = data.outro.cards;

  async function handleShare() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `My ${data.year} in trading — OpenTracker`,
          text: `I made ${fmtR(data.overview.totalR)} this year. ${data.volume.tradeCount} trades, ${data.volume.pairsCount} pairs.`,
          url: typeof window !== "undefined" ? window.location.href : "",
        });
      } catch {
        // user dismissed
      }
    } else if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(
        typeof window !== "undefined" ? window.location.href : ""
      );
    }
  }

  function handleDownloadStat(statKey: string, value: string, subtitle: string) {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const gradient = ctx.createLinearGradient(0, 0, 1080, 1080);
      gradient.addColorStop(0, "#06121f");
      gradient.addColorStop(1, "#0a0a0c");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 1080, 1080);
      ctx.fillStyle = "rgba(59,130,246,0.18)";
      ctx.beginPath();
      ctx.arc(756, 324, 972, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "600 32px Inter, system-ui, sans-serif";
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.textBaseline = "top";
      ctx.fillText(subtitle.toUpperCase(), 86, 86);
      ctx.font = "900 220px Inter, system-ui, sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.textBaseline = "middle";
      ctx.fillText(value, 86, 540);
      ctx.font = "700 26px Inter, system-ui, sans-serif";
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText("OPENTRACKER", 994, 994);
      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `opentracker-${statKey}-${data.year}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      // canvas not available
    }
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center">
      <motion.h2
        initial={reduced ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.slowest, ease: easing.outExpo }}
        className="mb-2 text-3xl font-bold text-white sm:text-4xl"
      >
        Share your year.
      </motion.h2>
      <motion.p
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3, duration: duration.slow }}
        className="mb-8 text-sm text-white/50"
      >
        You earned it.
      </motion.p>

      <motion.div
        initial="hidden"
        animate="visible"
        variants={{
          hidden: {},
          visible: { transition: { staggerChildren: 0.08, delayChildren: 0.4 } },
        }}
        className="grid grid-cols-2 gap-3 sm:grid-cols-3"
      >
        {cards.map((card) => (
          <motion.div
            key={card.statKey}
            variants={{
              hidden: { opacity: 0, y: 30, rotate: -6, scale: 0.9 },
              visible: {
                opacity: 1,
                y: 0,
                rotate: 0,
                scale: 1,
                transition: springConfigs.bouncy,
              },
            }}
            whileHover={{ y: -4, scale: 1.02 }}
            className="group relative w-32 cursor-pointer rounded-xl border border-white/10 bg-gradient-to-br from-zinc-900/80 to-zinc-950 p-3 text-left sm:w-40"
            onClick={() =>
              handleDownloadStat(card.statKey, card.statValue, card.subtitle)
            }
          >
            <div className="text-[10px] uppercase tracking-wider text-white/40">
              {card.subtitle}
            </div>
            <div className="mt-1 text-xl font-black tabular-nums text-white sm:text-2xl">
              {card.statValue}
            </div>
            <div className="mt-1 text-[10px] leading-tight text-white/40">
              {card.caption}
            </div>
            <Download
              className="absolute right-2 top-2 h-3 w-3 text-white/20 opacity-0 transition-opacity group-hover:opacity-100"
              aria-hidden
            />
          </motion.div>
        ))}
      </motion.div>

      <motion.div
        initial={reduced ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.4, duration: duration.slow }}
        className="mt-10 flex flex-wrap items-center justify-center gap-2"
      >
        <Button onClick={handleShare} size="lg">
          <Share2 className="h-4 w-4" aria-hidden />
          Share your year
        </Button>
        <Button
          variant="outline"
          size="lg"
          onClick={() => {
            firedRef.current = false;
            fireConfetti();
          }}
        >
          <Sparkles className="h-4 w-4" aria-hidden />
          Celebrate again
        </Button>
      </motion.div>

      <motion.button
        type="button"
        onClick={onNext}
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2, duration: duration.slow }}
        className="mt-8 text-[11px] uppercase tracking-[0.2em] text-white/30 transition-colors hover:text-white/60"
      >
        <RotateCcw className="mr-1 inline h-3 w-3" aria-hidden />
        Replay from the top
      </motion.button>
    </div>
  );
}
