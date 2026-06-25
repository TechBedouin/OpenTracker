"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";

import { AnimatedNumber } from "@/components/motion/counter";
import { easing, duration } from "@/lib/motion";
import type { WrappedSlideProps } from "@/components/reports/wrapped-types";
import { fmtR } from "@/components/reports/wrapped-types";

function equityPath(
  points: Array<{ cumR: number }>,
  width: number,
  height: number
): string {
  if (points.length < 2) return `M 0 ${height} L ${width} ${height}`;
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

export function WrappedSlideOverview({ data, reduced }: WrappedSlideProps) {
  const motionReduced = useReducedMotion();
  const disableMotion = reduced || Boolean(motionReduced);
  const pathRef = React.useRef<SVGPathElement>(null);

  React.useEffect(() => {
    if (disableMotion) return;
    const id = window.setTimeout(() => {
      const el = pathRef.current;
      if (!el) return;
      const len = el.getTotalLength();
      el.style.strokeDasharray = `${len}`;
      el.style.strokeDashoffset = `${len}`;
      el.getBoundingClientRect();
      el.style.transition = `stroke-dashoffset ${duration.slowest * 3}s ${easing.inOutQuart}`;
      el.style.strokeDashoffset = "0";
    }, 200);
    return () => window.clearTimeout(id);
  }, [disableMotion]);

  const totalR = data.overview.totalR;
  const isPositive = totalR >= 0;
  const stroke = isPositive ? "#10b981" : "#f43f5e";
  const W = 320;
  const H = 140;

  return (
    <button
      type="button"
      onClick={() => {}}
      className="flex h-full w-full cursor-default flex-col items-center justify-center px-6 text-center"
    >
      <motion.p
        initial={disableMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.slow, ease: easing.outQuart }}
        className="mb-2 text-xs uppercase tracking-[0.3em] text-white/40"
      >
        Year at a glance
      </motion.p>

      <motion.div
        initial={disableMotion ? false : { opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: duration.slowest, ease: easing.outExpo }}
        className="mb-6"
      >
        <div
          className={`text-6xl font-black tabular-nums sm:text-7xl ${
            isPositive ? "text-success" : "text-rose-400"
          }`}
          style={{ textShadow: isPositive ? "0 0 40px rgba(16,185,129,0.4)" : "0 0 40px rgba(244,63,94,0.4)" }}
        >
          <AnimatedNumber
            value={totalR}
            from={0}
            duration={2200}
            format="r-multiple"
            precision={1}
            showSign
          />
        </div>
        <p className="mt-2 text-sm text-white/50">
          {data.volume.tradeCount} trades · {data.volume.pairsCount} pairs
        </p>
      </motion.div>

      <motion.svg
        ref={pathRef as never}
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        height={H}
        className="max-w-md overflow-visible"
        initial={disableMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3, duration: duration.slow }}
      >
        <defs>
          <linearGradient id="overview-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity={0.4} />
            <stop offset="100%" stopColor={stroke} stopOpacity={0} />
          </linearGradient>
        </defs>
        <line
          x1="0"
          y1={H - ((0 - Math.min(0, ...data.overview.equityPoints.map((p) => p.cumR))) / Math.max(1, Math.max(0, ...data.overview.equityPoints.map((p) => p.cumR)) - Math.min(0, ...data.overview.equityPoints.map((p) => p.cumR)))) * H}
          x2={W}
          y2={H - ((0 - Math.min(0, ...data.overview.equityPoints.map((p) => p.cumR))) / Math.max(1, Math.max(0, ...data.overview.equityPoints.map((p) => p.cumR)) - Math.min(0, ...data.overview.equityPoints.map((p) => p.cumR)))) * H}
          stroke="rgba(255,255,255,0.12)"
          strokeDasharray="4 4"
        />
        <path
          d={`${equityPath(data.overview.equityPoints, W, H)} L ${W} ${H} L 0 ${H} Z`}
          fill="url(#overview-fill)"
          opacity={disableMotion ? 1 : 0}
          style={{
            transition: disableMotion ? undefined : `opacity ${duration.slowest * 2}s ease-in 0.8s`,
          }}
        />
        <path
          ref={pathRef}
          d={equityPath(data.overview.equityPoints, W, H)}
          fill="none"
          stroke={stroke}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={disableMotion ? { strokeDasharray: "none" } : undefined}
        />
      </motion.svg>

      <motion.p
        initial={disableMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2.4, duration: duration.slow }}
        className="mt-6 max-w-xs text-sm text-white/50"
      >
        You made <span className="text-white">{fmtR(totalR)}</span> this year.
      </motion.p>
    </button>
  );
}
