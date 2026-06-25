import * as React from "react";

import { cn } from "@/lib/utils";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
  autoResize?: boolean;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, autoResize, onInput, ...props }, ref) => {
    const handleInput = (event: React.FormEvent<HTMLTextAreaElement>) => {
      if (autoResize) {
        const target = event.currentTarget;
        target.style.height = "auto";
        target.style.height = `${target.scrollHeight}px`;
      }
      onInput?.(event);
    };

    return (
      <textarea
        ref={ref}
        onInput={handleInput}
        aria-invalid={error || undefined}
        className={cn(
          "flex min-h-[88px] w-full rounded-md border border-white/[0.06] bg-zinc-950/60 px-3 py-2.5 text-sm text-foreground shadow-sm transition-all duration-base ease-out-quart",
          "placeholder:text-muted-foreground/60",
          "hover:border-white/10",
          "focus-visible:border-primary/50 focus-visible:bg-zinc-950/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-0",
          "disabled:cursor-not-allowed disabled:opacity-50",
          "resize-none",
          error &&
            "border-destructive/60 focus-visible:border-destructive focus-visible:ring-destructive/40",
          className
        )}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";

export { Textarea };
