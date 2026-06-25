"use client";

import * as React from "react";
import {
  animate,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "framer-motion";

import { cn, formatCurrency, formatNumber, formatPercent } from "@/lib/utils";

type FormatType = "number" | "currency" | "percent" | "r-multiple" | "raw";

interface AnimatedNumberProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  value: number;
  from?: number;
  duration?: number;
  delay?: number;
  format?: FormatType;
  currency?: string;
  precision?: number;
  showSign?: boolean;
  compact?: boolean;
  className?: string;
  triggerOnView?: boolean;
  formatOptions?: Intl.NumberFormatOptions;
}

function formatValue(
  val: number,
  format: FormatType,
  currency: string,
  precision?: number,
  compact: boolean = false,
  _showSign: boolean = false,
  options?: Intl.NumberFormatOptions
): string {
  if (compact) {
    if (format === "currency") {
      return new Intl.NumberFormat("en-US", {
        notation: "compact",
        maximumFractionDigits: 1,
        style: "currency",
        currency,
        ...options,
      }).format(val);
    }
    return new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
      ...options,
    }).format(val);
  }

  switch (format) {
    case "currency":
      return formatCurrency(val, currency, {
        minimumFractionDigits: precision ?? 2,
        maximumFractionDigits: precision ?? 2,
        ...options,
      });
    case "percent":
      return formatPercent(val, {
        minimumFractionDigits: precision ?? 1,
        maximumFractionDigits: precision ?? 1,
        ...options,
      });
    case "r-multiple":
      return `${val >= 0 ? "+" : ""}${val.toFixed(precision ?? 2)}R`;
    case "raw":
      return val.toString();
    default:
      return formatNumber(val, {
        minimumFractionDigits: precision ?? 0,
        maximumFractionDigits: precision ?? 2,
        ...options,
      });
  }
}

const AnimatedNumber = React.forwardRef<HTMLSpanElement, AnimatedNumberProps>(
  (
    {
      className,
      value,
      from = 0,
      duration: dur = 1200,
      delay = 0,
      format = "number",
      currency = "USD",
      precision,
      showSign = false,
      compact = false,
      triggerOnView = true,
      formatOptions,
      ...props
    },
    ref
  ) => {
    const refContainer = React.useRef<HTMLSpanElement>(null);
    const ReactForwardedRef = (ref as React.RefObject<HTMLSpanElement>) ?? refContainer;
    const count = useMotionValue(from);
    const rounded = useTransform(count, (latest) => {
      const sign = showSign && latest > 0 ? "+" : "";
      return `${sign}${formatValue(
        latest,
        format,
        currency,
        precision,
        compact,
        showSign,
        formatOptions
      )}`;
    });
    const [display, setDisplay] = React.useState<string>(
      formatValue(from, format, currency, precision, compact, showSign, formatOptions)
    );
    const isInView = useInView(ReactForwardedRef, { once: true, margin: "0px" });
    const prefersReducedMotion = useReducedMotion();
    const hasAnimated = React.useRef(false);

    useMotionValueEvent(rounded, "change", (latest) => {
      setDisplay(latest);
    });

    React.useEffect(() => {
      const shouldAnimate = triggerOnView ? isInView : true;
      if (!shouldAnimate || hasAnimated.current) return;

      hasAnimated.current = true;

      if (prefersReducedMotion) {
        count.set(value);
        return;
      }

      const controls = animate(count, value, {
        duration: dur / 1000,
        delay: delay / 1000,
        ease: [0.25, 1, 0.5, 1],
      });

      return () => controls.stop();
    }, [count, value, dur, delay, isInView, triggerOnView, prefersReducedMotion]);

    React.useEffect(() => {
      if (hasAnimated.current) {
        count.set(value);
      }
    }, [value, count]);

    return (
      <span
        ref={ReactForwardedRef}
        className={cn("font-numeric tabular-nums", className)}
        aria-label={formatValue(
          value,
          format,
          currency,
          precision,
          compact,
          showSign,
          formatOptions
        )}
        {...props}
      >
        {display}
      </span>
    );
  }
);
AnimatedNumber.displayName = "AnimatedNumber";

export { AnimatedNumber, formatValue };
export type { AnimatedNumberProps, FormatType };
