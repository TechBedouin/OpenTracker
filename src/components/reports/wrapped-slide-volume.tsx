"use client";

import { motion } from "framer-motion";

import { AnimatedNumber } from "@/components/motion/counter";
import { easing, duration, staggerContainer, staggerItem } from "@/lib/motion";
import type { WrappedSlideProps } from "@/components/reports/wrapped-types";

export function WrappedSlideVolume({ data, reduced }: WrappedSlideProps) {
  const pairs = data.volume.pairs.slice(0, 8);
  const container = staggerContainer(0.08, 0.2);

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
        Volume
      </motion.p>

      <motion.div
        initial={reduced ? false : { opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: duration.slowest, ease: easing.outExpo }}
        className="text-7xl font-black tabular-nums text-white sm:text-8xl"
        style={{ textShadow: "0 0 48px rgba(124,58,237,0.4)" }}
      >
        <AnimatedNumber
          value={data.volume.tradeCount}
          from={0}
          duration={1500}
          format="number"
        />
      </motion.div>
      <motion.p
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.2, duration: duration.slow }}
        className="mt-2 text-sm text-white/50"
      >
        trades taken
      </motion.p>

      <motion.div
        variants={container}
        initial="hidden"
        animate="visible"
        className="mt-10 flex max-w-md flex-wrap items-center justify-center gap-2"
      >
        {pairs.map((p) => (
          <motion.span
            key={p.pair}
            variants={staggerItem}
            className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-white/70"
          >
            {p.pair} <span className="text-white/40">· {p.count}</span>
          </motion.span>
        ))}
      </motion.div>

      <motion.p
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.8, duration: duration.slow }}
        className="mt-8 max-w-sm text-sm text-white/50"
      >
        Across{" "}
        <span className="text-white">{data.volume.pairsCount} pairs</span>,{" "}
        <span className="text-white">{data.volume.sessionsCount} sessions</span>.
      </motion.p>
    </button>
  );
}
