"use client";

import { motion, useReducedMotion } from "framer-motion";

const LINE_PATH =
  "M0,280 C100,272 140,250 240,256 C340,262 380,230 480,214 C580,198 620,170 720,182 C820,194 860,150 960,128 C1060,106 1120,86 1200,70";

const AREA_PATH =
  "M0,280 C100,272 140,250 240,256 C340,262 380,230 480,214 C580,198 620,170 720,182 C820,194 860,150 960,128 C1060,106 1120,86 1200,70 L1200,340 L0,340 Z";

const GRID_LINES = [80, 140, 200, 260];

export function AnimatedEquityCurve({ className }: { className?: string }) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <svg
      viewBox="0 0 1200 340"
      fill="none"
      className={className}
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <linearGradient id="ott-curve-stroke" x1="0" y1="0" x2="1200" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="hsl(217 91% 60%)" />
          <stop offset="55%" stopColor="hsl(199 89% 48%)" />
          <stop offset="100%" stopColor="hsl(160 84% 45%)" />
        </linearGradient>
        <linearGradient id="ott-curve-area" x1="0" y1="0" x2="0" y2="340" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="hsl(160 84% 45% / 0.35)" />
          <stop offset="55%" stopColor="hsl(199 89% 48% / 0.12)" />
          <stop offset="100%" stopColor="hsl(199 89% 48% / 0)" />
        </linearGradient>
        <filter id="ott-curve-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <clipPath id="ott-area-clip">
          {prefersReducedMotion ? (
            <rect x={0} y={0} width={1200} height={340} />
          ) : (
            <motion.rect
              x={0}
              y={0}
              height={340}
              initial={{ width: 0 }}
              animate={{ width: 1200 }}
              transition={{ duration: 2, ease: [0.25, 1, 0.5, 1], delay: 0.2 }}
            />
          )}
        </clipPath>
      </defs>

      {GRID_LINES.map((y) => (
        <line
          key={y}
          x1="0"
          y1={y}
          x2="1200"
          y2={y}
          stroke="hsl(240 4% 16%)"
          strokeWidth="1"
          strokeDasharray="2 6"
          opacity="0.6"
        />
      ))}

      <g clipPath="url(#ott-area-clip)">
        <path d={AREA_PATH} fill="url(#ott-curve-area)" />
      </g>

      <motion.path
        d={LINE_PATH}
        stroke="url(#ott-curve-stroke)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#ott-curve-glow)"
        initial={prefersReducedMotion ? undefined : { pathLength: 0, opacity: 0 }}
        animate={prefersReducedMotion ? undefined : { pathLength: 1, opacity: 1 }}
        transition={{ duration: 2, ease: [0.25, 1, 0.5, 1] }}
      />

      <motion.circle
        cx="1200"
        cy="70"
        r="5"
        fill="hsl(160 84% 50%)"
        initial={prefersReducedMotion ? undefined : { scale: 0, opacity: 0 }}
        animate={
          prefersReducedMotion
            ? undefined
            : { scale: 1, opacity: 1, transition: { delay: 1.9, duration: 0.4 } }
        }
      />
      {!prefersReducedMotion && (
        <motion.circle
          cx="1200"
          cy="70"
          r="5"
          fill="hsl(160 84% 50%)"
          animate={{ scale: [1, 2.6], opacity: [0.6, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeOut", delay: 2.2 }}
        />
      )}
    </svg>
  );
}
