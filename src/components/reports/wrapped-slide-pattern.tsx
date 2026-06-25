"use client";

import * as React from "react";
import { motion } from "framer-motion";

import { easing, duration } from "@/lib/motion";
import { AnimatedNumber } from "@/components/motion/counter";
import type { WrappedSlideProps } from "@/components/reports/wrapped-types";

const SIZE = 280;
const RADIUS = 110;
const STROKE = 18;
const CENTER = SIZE / 2;

function polar(angle: number, radius: number): [number, number] {
  const a = ((angle - 90) * Math.PI) / 180;
  return [CENTER + radius * Math.cos(a), CENTER + radius * Math.sin(a)];
}

function arcPath(startAngle: number, endAngle: number, radius: number): string {
  const [x1, y1] = polar(startAngle, radius);
  const [x2, y2] = polar(endAngle, radius);
  const large = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${radius} ${radius} 0 ${large} 1 ${x2} ${y2}`;
}

export function WrappedSlidePattern({ data, reduced }: WrappedSlideProps) {
  const days = data.pattern.byDayOfWeek;
  const bestDay = data.pattern.bestDay;

  if (days.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center px-6 text-center">
        <p className="text-sm text-white/50">
          Not enough data to find your best day yet.
        </p>
      </div>
    );
  }

  const segmentAngle = 360 / days.length;
  const gap = 6;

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
        The pattern
      </motion.p>

      <motion.div
        initial={reduced ? false : { opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: duration.slowest, ease: easing.outExpo }}
      >
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="none"
            stroke="rgba(255,255,255,0.05)"
            strokeWidth={STROKE}
          />
          {days.map((day, i) => {
            const startAngle = i * segmentAngle + gap / 2;
            const sweep = (segmentAngle - gap) * (day.winRate / 100);
            const endAngle = startAngle + sweep;
            const isBest =
              bestDay && day.label === bestDay.label;
            const color = isBest ? "#10b981" : "rgba(59,130,246,0.7)";
            return (
              <motion.path
                key={day.label}
                d={arcPath(startAngle, endAngle, RADIUS)}
                fill="none"
                stroke={color}
                strokeWidth={isBest ? STROKE + 4 : STROKE}
                strokeLinecap="round"
                initial={reduced ? false : { pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{
                  duration: duration.slowest,
                  delay: 0.15 * i,
                  ease: easing.outQuart,
                }}
                style={
                  isBest
                    ? { filter: "drop-shadow(0 0 8px rgba(16,185,129,0.7))" }
                    : undefined
                }
              />
            );
          })}
          <text
            x={CENTER}
            y={CENTER - 6}
            textAnchor="middle"
            className="fill-white text-[40px] font-black"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {bestDay ? `${Math.round(bestDay.winRate)}%` : "—"}
          </text>
          <text
            x={CENTER}
            y={CENTER + 18}
            textAnchor="middle"
            className="fill-white/40 text-[11px] uppercase tracking-[0.2em]"
          >
            {bestDay ? bestDay.label : "win rate"}
          </text>
        </svg>
      </motion.div>

      <motion.div
        initial={reduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.6, duration: duration.slow }}
        className="mt-8 max-w-sm"
      >
        <p className="text-lg text-white/90 sm:text-xl">
          You traded best on{" "}
          <span className="font-bold text-success">
            {bestDay ? `${bestDay.label}s` : "—"}
          </span>
        </p>
        <p className="mt-1 text-sm text-white/50">
          {bestDay ? (
            <>
              <AnimatedNumber
                value={bestDay.winRate}
                from={0}
                duration={1200}
                format="percent"
                precision={0}
              />{" "}
              win rate over {bestDay.trades} trades.
            </>
          ) : (
            "The pattern needs more data."
          )}
        </p>
      </motion.div>
    </button>
  );
}
