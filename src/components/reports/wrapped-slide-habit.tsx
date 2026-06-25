"use client";

import * as React from "react";
import { motion } from "framer-motion";

import { easing, duration, springConfigs } from "@/lib/motion";
import { AnimatedNumber } from "@/components/motion/counter";
import type { WrappedSlideProps } from "@/components/reports/wrapped-types";

export function WrappedSlideHabit({ data, reduced }: WrappedSlideProps) {
  const days = data.habit.journalDays;
  const total = data.habit.journalTotal;
  const miss = data.habit.missDays;
  const pct = total > 0 ? (days / total) * 100 : 0;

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
        className="mb-8 text-xs uppercase tracking-[0.3em] text-white/40"
      >
        The habit
      </motion.p>

      <div className="relative flex items-center justify-center">
        <svg width={220} height={220} viewBox="0 0 220 220">
          <circle
            cx="110"
            cy="110"
            r="90"
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="14"
          />
          <motion.circle
            cx="110"
            cy="110"
            r="90"
            fill="none"
            stroke="#7c3aed"
            strokeWidth="14"
            strokeLinecap="round"
            transform="rotate(-90 110 110)"
            strokeDasharray={2 * Math.PI * 90}
            initial={reduced ? false : { strokeDashoffset: 2 * Math.PI * 90 }}
            animate={{
              strokeDashoffset: 2 * Math.PI * 90 * (1 - pct / 100),
            }}
            transition={{
              duration: duration.slowest * 2,
              ease: easing.inOutQuart,
              delay: 0.3,
            }}
            style={{ filter: "drop-shadow(0 0 12px rgba(124,58,237,0.6))" }}
          />
          <text
            x="110"
            y="104"
            textAnchor="middle"
            className="fill-white text-[44px] font-black"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            <AnimatedNumber
              value={days}
              from={0}
              duration={1800}
              format="number"
            />
          </text>
          <text
            x="110"
            y="128"
            textAnchor="middle"
            className="fill-white/40 text-[12px] uppercase tracking-[0.2em]"
          >
            of {total}
          </text>
        </svg>
      </div>

      <motion.p
        initial={reduced ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.8, duration: duration.slow }}
        className="mt-8 max-w-sm text-lg text-white/90"
      >
        <span className="font-bold text-violet-300">
          <AnimatedNumber
            value={pct}
            from={0}
            duration={1400}
            format="percent"
            precision={0}
          />
        </span>{" "}
        of the year, you opened the journal.
      </motion.p>

      <motion.div
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2.2, duration: duration.slow }}
        className="mt-6 flex items-center gap-6 text-sm text-white/50"
      >
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-violet-400" />
          <span>
            Longest streak{" "}
            <span className="text-white">{data.habit.longestStreak} days</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-white/20" />
          <span>
            <span className="text-white">{miss}</span> days missed
          </span>
        </div>
      </motion.div>

      <motion.p
        initial={reduced ? false : { opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 2.6, ...springConfigs.gentle }}
        className="mt-6 text-sm text-white/40"
      >
        {data.habit.weeklyReviews} weekly reviews completed.
      </motion.p>
    </button>
  );
}
