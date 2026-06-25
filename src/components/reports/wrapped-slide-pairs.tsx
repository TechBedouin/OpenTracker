"use client";

import { motion } from "framer-motion";

import { easing, duration, staggerContainer, staggerItem } from "@/lib/motion";
import { AnimatedNumber } from "@/components/motion/counter";
import { PAIR_LABELS } from "@/lib/validators/trade";
import type { WrappedSlideProps } from "@/components/reports/wrapped-types";

export function WrappedSlidePairs({ data, reduced }: WrappedSlideProps) {
  const pairs = data.pairs.byPair.filter((p) => p.trades >= 3).slice(0, 6);
  const best = data.pairs.bestPair;
  const maxAbs = Math.max(1, ...pairs.map((p) => Math.abs(p.totalR)));

  if (pairs.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center px-6 text-center">
        <p className="text-sm text-white/50">
          Not enough pair data for the year.
        </p>
      </div>
    );
  }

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
        className="mb-2 text-xs uppercase tracking-[0.3em] text-white/40"
      >
        The pairs
      </motion.p>

      <motion.h2
        initial={reduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: duration.slow }}
        className="mb-8 max-w-md text-3xl font-bold text-white sm:text-4xl"
      >
        Your pair was{" "}
        <span className="text-success">
          {best ? PAIR_LABELS[best.pair as keyof typeof PAIR_LABELS] ?? best.pair : "—"}
        </span>
      </motion.h2>

      <motion.div
        variants={staggerContainer(0.08, 0.3)}
        initial="hidden"
        animate="visible"
        className="w-full max-w-md space-y-2.5"
      >
        {pairs.map((p, i) => {
          const positive = p.totalR >= 0;
          const widthPct = (Math.abs(p.totalR) / maxAbs) * 100;
          const isBest = best && p.pair === best.pair;
          return (
            <motion.div
              key={p.pair}
              variants={staggerItem}
              className="flex items-center gap-3"
            >
              <div className="w-20 shrink-0 text-right text-xs font-medium text-white/60">
                {PAIR_LABELS[p.pair as keyof typeof PAIR_LABELS] ?? p.pair}
              </div>
              <div className="relative h-7 flex-1 overflow-hidden rounded-md bg-white/[0.04]">
                <motion.div
                  className={`absolute inset-y-0 left-0 rounded-md ${
                    positive
                      ? "bg-gradient-to-r from-success/40 to-success"
                      : "bg-gradient-to-r from-rose-500/40 to-rose-500"
                  }`}
                  initial={reduced ? { width: `${widthPct}%` } : { width: 0 }}
                  animate={{ width: `${widthPct}%` }}
                  transition={{
                    duration: duration.slowest,
                    delay: 0.4 + i * 0.08,
                    ease: easing.outQuart,
                  }}
                  style={
                    isBest
                      ? { boxShadow: "0 0 16px rgba(16,185,129,0.4)" }
                      : undefined
                  }
                />
                <div
                  className={`absolute inset-y-0 right-2 flex items-center text-xs font-semibold tabular-nums ${
                    positive ? "text-success" : "text-rose-400"
                  }`}
                >
                  {positive ? "+" : ""}
                  {p.totalR.toFixed(1)}R
                </div>
              </div>
            </motion.div>
          );
        })}
      </motion.div>

      <motion.p
        initial={reduced ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.8, duration: duration.slow }}
        className="mt-8 max-w-sm text-sm text-white/50"
      >
        {best ? (
          <>
            <AnimatedNumber
              value={best.totalR}
              from={0}
              duration={1400}
              format="r-multiple"
              precision={1}
              showSign
              className="text-success"
            />{" "}
            across {best.trades} trades.
          </>
        ) : null}
      </motion.p>
    </button>
  );
}
