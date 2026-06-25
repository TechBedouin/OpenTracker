"use client";

import * as React from "react";
import { motion } from "framer-motion";

import { easing, duration } from "@/lib/motion";
import { AnimatedNumber } from "@/components/motion/counter";
import { MONTH_LABELS } from "@/lib/reports/year-wrapped-data";
import type { WrappedSlideProps } from "@/components/reports/wrapped-types";

function drawdownPath(
  points: Array<{ cumR: number }>,
  width: number,
  height: number
): string {
  if (points.length < 2) return `M 0 0 L ${width} 0`;
  const values = points.map((p) => p.cumR);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = Math.max(1, max - min);
  const stepX = width / (points.length - 1);
  return points
    .map((p, i) => {
      const x = i * stepX;
      const y = height - ((p.cumR - min) / span) * height;
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

export function WrappedSlideSetback({ data, reduced }: WrappedSlideProps) {
  const pathRef = React.useRef<SVGPathElement>(null);
  const series = data.setback.drawdownSeries;
  const W = 320;
  const H = 150;

  React.useEffect(() => {
    if (reduced) return;
    const id = window.setTimeout(() => {
      const el = pathRef.current;
      if (!el) return;
      const len = el.getTotalLength();
      el.style.strokeDasharray = `${len}`;
      el.style.strokeDashoffset = `${len}`;
      el.getBoundingClientRect();
      el.style.transition = `stroke-dashoffset ${duration.slowest * 2.4}s ${easing.inOutQuart}`;
      el.style.strokeDashoffset = "0";
    }, 300);
    return () => window.clearTimeout(id);
  }, [reduced]);

  const worst = data.setback.worstMonth;
  const recovered = data.setback.recovery.recovered;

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
        The setback
      </motion.p>

      <motion.svg
        width="100%"
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        className="mb-6 max-w-md overflow-visible"
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2, duration: duration.slow }}
      >
        <defs>
          <linearGradient id="setback-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#60a5fa" stopOpacity={0} />
            <stop offset="100%" stopColor="#60a5fa" stopOpacity={0.35} />
          </linearGradient>
        </defs>
        <path
          d={`${drawdownPath(series, W, H)} L ${W} ${H} L 0 ${H} Z`}
          fill="url(#setback-fill)"
        />
        <path
          ref={pathRef}
          d={drawdownPath(series, W, H)}
          fill="none"
          stroke="#60a5fa"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={reduced ? { strokeDasharray: "none" } : undefined}
        />
      </motion.svg>

      {worst && worst.totalR < 0 ? (
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.6, duration: duration.slow }}
        >
          <h2 className="text-4xl font-bold text-white sm:text-5xl">
            {MONTH_LABELS[worst.month]} was hard.
          </h2>
          <p className="mt-3 text-lg text-white/70">
            You gave back{" "}
            <span className="font-black text-rose-400">
              <AnimatedNumber
                value={Math.abs(worst.totalR)}
                from={0}
                duration={1400}
                format="r-multiple"
                precision={1}
              />
            </span>{" "}
            in {worst.trades} trades.
          </p>
          <motion.p
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 2.4, duration: duration.slow }}
            className="mt-4 text-sm text-white/50"
          >
            {recovered
              ? "You came back."
              : "The drawdown was real. The year was not defined by it."}
          </motion.p>
        </motion.div>
      ) : (
        <motion.h2
          initial={reduced ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.6, duration: duration.slow }}
          className="max-w-md text-4xl font-bold text-white"
        >
          No month broke you.
        </motion.h2>
      )}
    </button>
  );
}
