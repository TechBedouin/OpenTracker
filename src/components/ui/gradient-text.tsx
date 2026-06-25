import * as React from "react";

import { cn } from "@/lib/utils";

type GradientVariant =
  | "primary"
  | "success"
  | "danger"
  | "amber"
  | "violet"
  | "rainbow";

interface GradientTextProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: GradientVariant;
  as?: React.ElementType;
  animated?: boolean;
}

const gradientClasses: Record<GradientVariant, string> = {
  primary: "bg-gradient-text-primary",
  success: "bg-gradient-text-success",
  danger: "bg-gradient-text-danger",
  amber: "bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400",
  violet: "bg-gradient-to-r from-violet-400 via-blue-400 to-cyan-400",
  rainbow:
    "bg-gradient-to-r from-rose-400 via-amber-300 via-emerald-300 via-sky-400 to-violet-400",
};

const GradientText = React.forwardRef<HTMLSpanElement, GradientTextProps>(
  (
    { className, variant = "primary", as: Comp = "span", animated = false, children, ...props },
    ref
  ) => (
    <Comp
      ref={ref}
      className={cn(
        gradientClasses[variant],
        "bg-clip-text text-transparent",
        animated && "bg-[length:200%_auto] animate-[ticker_8s_linear_infinite]",
        className
      )}
      {...props}
    >
      {children}
    </Comp>
  )
);
GradientText.displayName = "GradientText";

export { GradientText };
