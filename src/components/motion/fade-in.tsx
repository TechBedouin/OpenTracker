"use client";

import * as React from "react";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";

import { cn } from "@/lib/utils";
import { duration, easing, fadeIn } from "@/lib/motion";

interface FadeInProps extends Omit<HTMLMotionProps<"div">, "initial" | "animate" | "exit" | "children"> {
  children?: React.ReactNode;
  delay?: number;
  duration?: number;
  y?: number;
  x?: number;
  triggerOnView?: boolean;
  viewMargin?: string;
  once?: boolean;
  asChild?: boolean;
}

const FadeIn = React.forwardRef<HTMLDivElement, FadeInProps>(
  (
    {
      className,
      children,
      delay = 0,
      duration: dur = duration.slow,
      y = 0,
      x = 0,
      triggerOnView = false,
      viewMargin = "0px 0px -10% 0px",
      once = true,
      ...props
    },
    ref
  ) => {
    const prefersReducedMotion = useReducedMotion();

    if (prefersReducedMotion) {
      return (
        <div ref={ref} className={cn(className)} {...(props as React.HTMLAttributes<HTMLDivElement>)}>
          {children}
        </div>
      );
    }

    return (
      <motion.div
        ref={ref}
        className={className}
        initial={{ opacity: 0, x, y }}
        animate={triggerOnView ? undefined : { opacity: 1, x: 0, y: 0 }}
        whileInView={triggerOnView ? { opacity: 1, x: 0, y: 0 } : undefined}
        viewport={{ once, margin: viewMargin }}
        transition={{ duration: dur, delay, ease: easing.outQuart }}
        {...props}
      >
        {children}
      </motion.div>
    );
  }
);
FadeIn.displayName = "FadeIn";

export { FadeIn, fadeIn };
