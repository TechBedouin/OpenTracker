"use client";

import * as React from "react";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";

import { cn } from "@/lib/utils";
import { duration, easing, slideUp } from "@/lib/motion";

interface SlideUpProps extends Omit<HTMLMotionProps<"div">, "initial" | "animate" | "exit" | "children"> {
  children?: React.ReactNode;
  delay?: number;
  distance?: number;
  duration?: number;
  triggerOnView?: boolean;
  viewMargin?: string;
  once?: boolean;
}

const SlideUp = React.forwardRef<HTMLDivElement, SlideUpProps>(
  (
    {
      className,
      children,
      delay = 0,
      distance = 16,
      duration: dur = duration.slow,
      triggerOnView = true,
      viewMargin = "0px 0px -10% 0px",
      once = true,
      ...props
    },
    ref
  ) => {
    const prefersReducedMotion = useReducedMotion();

    if (prefersReducedMotion) {
      return (
        <div
          ref={ref}
          className={cn(className)}
          {...(props as React.HTMLAttributes<HTMLDivElement>)}
        >
          {children}
        </div>
      );
    }

    return (
      <motion.div
        ref={ref}
        className={className}
        initial={{ opacity: 0, y: distance }}
        animate={triggerOnView ? undefined : { opacity: 1, y: 0 }}
        whileInView={triggerOnView ? { opacity: 1, y: 0 } : undefined}
        viewport={{ once, margin: viewMargin }}
        transition={{ duration: dur, delay, ease: easing.outQuart }}
        {...props}
      >
        {children}
      </motion.div>
    );
  }
);
SlideUp.displayName = "SlideUp";

export { SlideUp, slideUp };
