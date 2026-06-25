import * as React from "react";

import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
  inputSize?: "sm" | "default" | "lg";
  startIcon?: React.ReactNode;
  endIcon?: React.ReactNode;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    { className, type, error, inputSize = "default", startIcon, endIcon, ...props },
    ref
  ) => {
    const sizeClasses = {
      sm: "h-8 text-xs",
      default: "h-10 text-sm",
      lg: "h-12 text-base",
    };

    if (startIcon || endIcon) {
      return (
        <div
          className={cn(
            "group relative flex items-center",
            error && "aria-[invalid=true]"
          )}
        >
          {startIcon && (
            <div className="pointer-events-none absolute left-3 flex items-center text-muted-foreground">
              {startIcon}
            </div>
          )}
          <input
            type={type}
            ref={ref}
            aria-invalid={error || undefined}
            className={cn(
              "flex w-full rounded-md border border-white/[0.06] bg-zinc-950/60 px-3 py-2 text-sm text-foreground shadow-sm transition-all duration-base ease-out-quart",
              "placeholder:text-muted-foreground/60",
              "hover:border-white/10",
              "focus-visible:border-primary/50 focus-visible:bg-zinc-950/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-0",
              "file:border-0 file:bg-transparent file:text-sm file:font-medium",
              "disabled:cursor-not-allowed disabled:opacity-50",
              sizeClasses[inputSize],
              startIcon && "pl-9",
              endIcon && "pr-9",
              error &&
                "border-destructive/60 focus-visible:border-destructive focus-visible:ring-destructive/40",
              className
            )}
            {...props}
          />
          {endIcon && (
            <div className="absolute right-3 flex items-center text-muted-foreground">
              {endIcon}
            </div>
          )}
        </div>
      );
    }

    return (
      <input
        type={type}
        ref={ref}
        aria-invalid={error || undefined}
        className={cn(
          "flex w-full rounded-md border border-white/[0.06] bg-zinc-950/60 px-3 py-2 text-sm text-foreground shadow-sm transition-all duration-base ease-out-quart",
          "placeholder:text-muted-foreground/60",
          "hover:border-white/10",
          "focus-visible:border-primary/50 focus-visible:bg-zinc-950/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-0",
          "file:border-0 file:bg-transparent file:text-sm file:font-medium",
          "disabled:cursor-not-allowed disabled:opacity-50",
          sizeClasses[inputSize],
          error &&
            "border-destructive/60 focus-visible:border-destructive focus-visible:ring-destructive/40",
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
