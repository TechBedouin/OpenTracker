"use client";

import { motion } from "framer-motion";
import { Quote } from "lucide-react";

import { easing, duration, springConfigs } from "@/lib/motion";
import type { WrappedSlideProps } from "@/components/reports/wrapped-types";

function fmtDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
  }).format(new Date(iso));
}

export function WrappedSlideBreakthrough({ data, reduced }: WrappedSlideProps) {
  const breakthrough = data.breakthrough;

  if (!breakthrough) {
    return (
      <button
        type="button"
        onClick={() => {}}
        className="flex h-full w-full cursor-default flex-col items-center justify-center px-6 text-center"
      >
        <motion.p
          initial={reduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: duration.slow, ease: easing.outQuart }}
          className="text-xs uppercase tracking-[0.3em] text-white/40"
        >
          The breakthrough
        </motion.p>
        <motion.h2
          initial={reduced ? false : { opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: duration.slowest, ease: easing.outExpo }}
          className="mt-6 max-w-md text-3xl font-bold text-white sm:text-4xl"
        >
          You kept showing up.
        </motion.h2>
        <motion.p
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1, duration: duration.slow }}
          className="mt-4 max-w-sm text-sm text-white/50"
        >
          No single rule reshaped your year — but {data.habit.journalDays} of{" "}
          {data.habit.journalTotal} journaling days is the edge most traders never build.
        </motion.p>
      </button>
    );
  }

  const delta = breakthrough.afterWinRate - breakthrough.beforeWinRate;
  const positive = delta >= 0;

  return (
    <button
      type="button"
      onClick={() => {}}
      className="flex h-full w-full cursor-default flex-col items-center justify-center px-6 text-center"
    >
      <motion.p
        initial={reduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.slow, ease: easing.outQuart }}
        className="mb-6 text-xs uppercase tracking-[0.3em] text-white/40"
      >
        The breakthrough
      </motion.p>

      <motion.div
        initial={reduced ? false : { opacity: 0, scale: 0.9, rotate: -3, y: 20 }}
        animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
        transition={{ ...springConfigs.smooth, delay: 0.2 }}
        className="relative w-full max-w-md"
      >
        <div
          className="relative rounded-2xl border border-white/10 bg-gradient-to-br from-amber-950/40 via-zinc-900/80 to-zinc-950 p-6 text-left shadow-2xl"
          style={{
            clipPath:
              "polygon(0 0, 100% 0, 100% 96%, 92% 100%, 0 100%)",
          }}
        >
          <Quote
            className="absolute right-4 top-4 h-6 w-6 text-amber-400/30"
            aria-hidden
          />
          <div className="text-xs uppercase tracking-[0.2em] text-amber-400/70">
            {fmtDate(breakthrough.date)}
          </div>
          <p className="mt-3 text-lg leading-relaxed text-white/90">
            “{breakthrough.rule}”
          </p>
          {breakthrough.excerpt && breakthrough.excerpt !== breakthrough.rule ? (
            <p className="mt-3 text-sm italic leading-relaxed text-white/50">
              {breakthrough.excerpt}
            </p>
          ) : null}
        </div>
      </motion.div>

      <motion.div
        initial={reduced ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.4, duration: duration.slow }}
        className="mt-8 flex items-center gap-6"
      >
        <div className="text-center">
          <div className="text-3xl font-black tabular-nums text-white/60">
            {Math.round(breakthrough.beforeWinRate)}%
          </div>
          <div className="mt-1 text-[10px] uppercase tracking-[0.2em] text-white/30">
            Before
          </div>
        </div>
        <motion.div
          initial={reduced ? false : { opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 1.8, ...springConfigs.bouncy }}
          className={`text-3xl font-black ${positive ? "text-success" : "text-rose-400"}`}
        >
          {positive ? "→" : "←"}
        </motion.div>
        <div className="text-center">
          <div
            className={`text-3xl font-black tabular-nums ${
              positive ? "text-success" : "text-rose-400"
            }`}
            style={{ textShadow: positive ? "0 0 24px rgba(16,185,129,0.5)" : "0 0 24px rgba(244,63,94,0.5)" }}
          >
            {Math.round(breakthrough.afterWinRate)}%
          </div>
          <div className="mt-1 text-[10px] uppercase tracking-[0.2em] text-white/30">
            After
          </div>
        </div>
      </motion.div>

      <motion.p
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2.2, duration: duration.slow }}
        className="mt-6 max-w-sm text-sm text-white/50"
      >
        One sentence moved your win rate{" "}
        <span className={positive ? "text-success" : "text-rose-400"}>
          {Math.abs(Math.round(delta))} points
        </span>
        .
      </motion.p>
    </button>
  );
}
