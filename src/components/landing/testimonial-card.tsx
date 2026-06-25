import { Star } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Testimonial } from "@/lib/landing/content";

interface TestimonialCardProps extends Testimonial {
  className?: string;
}

export function TestimonialCard({
  quote,
  name,
  role,
  initials,
  rating,
  className,
}: TestimonialCardProps) {
  return (
    <figure
      className={cn(
        "flex h-full flex-col gap-5 rounded-2xl border border-white/[0.06]",
        "bg-zinc-950/50 p-6 backdrop-blur-xl shadow-2xl shadow-black/20",
        "transition-all duration-base ease-out-quart hover:-translate-y-0.5 hover:border-white/15",
        className
      )}
    >
      <div className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
        {Array.from({ length: 5 }).map((_, index) => (
          <Star
            key={index}
            className={cn(
              "h-4 w-4",
              index < rating
                ? "fill-warning text-warning"
                : "text-muted-foreground/30"
            )}
            aria-hidden
          />
        ))}
      </div>
      <blockquote className="flex-1 text-sm leading-relaxed text-foreground/90">
        &ldquo;{quote}&rdquo;
      </blockquote>
      <figcaption className="flex items-center gap-3 border-t border-white/[0.06] pt-4">
        <span
          className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary"
          aria-hidden
        >
          {initials}
        </span>
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold text-foreground">{name}</span>
          <span className="text-xs text-muted-foreground">{role}</span>
        </div>
      </figcaption>
    </figure>
  );
}
