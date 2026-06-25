"use client";

import { motion } from "framer-motion";

import { easing, duration, staggerContainer, staggerItem } from "@/lib/motion";
import type { WrappedSlideProps } from "@/components/reports/wrapped-types";

export function WrappedSlideIntro({ data, reduced }: WrappedSlideProps) {
  const year = data.year;
  return (
    <button
      type="button"
      onClick={() => {}}
      className="flex h-full w-full cursor-default flex-col items-center justify-center px-6 text-center"
    >
      <motion.div
        initial={reduced ? false : { opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: duration.slowest, ease: easing.outExpo }}
        className="mb-8"
      >
        <div className="flex items-center gap-2">
          <div className="h-3 w-3 rounded-full bg-primary shadow-[0_0_24px_rgba(59,130,246,0.8)]" />
          <span className="text-sm font-semibold uppercase tracking-[0.4em] text-white/80">
            OpenTracker
          </span>
        </div>
      </motion.div>

      <motion.div
        variants={staggerContainer(0.2, 0.4)}
        initial="hidden"
        animate="visible"
        className="space-y-2"
      >
        <motion.p
          variants={staggerItem}
          className="text-base font-medium uppercase tracking-[0.3em] text-white/40"
        >
          Your
        </motion.p>
        <motion.h1
          variants={{
            hidden: { opacity: 0, y: 24 },
            visible: {
              opacity: 1,
              y: 0,
              transition: { duration: duration.slowest, ease: easing.outExpo },
            },
          }}
          className="bg-gradient-to-b from-white to-white/60 bg-clip-text text-7xl font-black tracking-tight text-transparent sm:text-8xl"
        >
          {year}
        </motion.h1>
        <motion.p
          variants={staggerItem}
          className="text-lg text-white/60 sm:text-xl"
        >
          in trading.
        </motion.p>
      </motion.div>

      <motion.p
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.4, duration: duration.slow }}
        className="absolute bottom-24 text-xs uppercase tracking-[0.3em] text-white/30"
      >
        Tap to begin
      </motion.p>
    </button>
  );
}
