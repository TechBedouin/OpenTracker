"use client";

import * as React from "react";
import { motion } from "framer-motion";

import { easing, duration } from "@/lib/motion";
import type { WrappedSlideProps } from "@/components/reports/wrapped-types";

export function WrappedSlideLetter({ data, reduced }: WrappedSlideProps) {
  const full = data.letter.letter;
  const [shown, setShown] = React.useState("");
  const [done, setDone] = React.useState(reduced);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (reduced) {
      setShown(full);
      setDone(true);
      return;
    }
    if (!full) {
      setDone(true);
      return;
    }
    setShown("");
    setDone(false);
    const perChar = Math.max(6, Math.min(35, 14000 / full.length));
    let i = 0;
    const interval = window.setInterval(() => {
      i += 1;
      setShown(full.slice(0, i));
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
      if (i >= full.length) {
        window.clearInterval(interval);
        setDone(true);
      }
    }, perChar);
    return () => window.clearInterval(interval);
  }, [full, reduced]);

  const paragraphs = shown.split("\n\n");

  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-6">
      <motion.p
        initial={reduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.slow, ease: easing.outQuart }}
        className="mb-4 text-center text-xs uppercase tracking-[0.3em] text-white/40"
      >
        A letter to you
      </motion.p>

      <motion.div
        initial={reduced ? false : { opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: duration.slowest, ease: easing.outExpo }}
        className="w-full max-w-lg"
      >
        <div className="rounded-2xl border border-white/10 bg-zinc-950/60 p-6 shadow-2xl backdrop-blur-sm sm:p-8">
          <div
            ref={scrollRef}
            className="max-h-[58vh] overflow-y-auto pr-2 text-left [scrollbar-width:thin]"
          >
            <div className="space-y-4 font-serif text-[15px] leading-relaxed text-white/85">
              {paragraphs.map((para, idx) => (
                <p key={idx} className={idx === 0 ? "text-white/60 italic" : ""}>
                  {para}
                  {idx === paragraphs.length - 1 && !done ? (
                    <span className="ml-0.5 inline-block h-4 w-[2px] animate-pulse bg-white/80 align-middle" />
                  ) : null}
                </p>
              ))}
            </div>
          </div>
          <div className="mt-5 border-t border-white/[0.06] pt-3 text-right text-xs text-white/40">
            {data.letter.signOff}
          </div>
        </div>
      </motion.div>

      {!done && !reduced ? (
        <motion.button
          type="button"
          onClick={() => {
            setShown(full);
            setDone(true);
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 2 }}
          className="mt-4 text-[11px] uppercase tracking-[0.2em] text-white/30 transition-colors hover:text-white/60"
        >
          Tap to reveal all
        </motion.button>
      ) : null}
    </div>
  );
}
