import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

interface SkeletonCardProps extends React.HTMLAttributes<HTMLDivElement> {
  hasHeader?: boolean;
  hasFooter?: boolean;
  rows?: number;
  variant?: "default" | "compact" | "kpi";
}

function SkeletonCard({
  className,
  hasHeader = true,
  hasFooter = false,
  rows = 3,
  variant = "default",
  ...props
}: SkeletonCardProps) {
  if (variant === "kpi") {
    return (
      <div
        className={cn(
          "rounded-2xl border border-white/[0.06] bg-zinc-950/60 p-6 shadow-2xl shadow-black/20 backdrop-blur-xl",
          className
        )}
        {...props}
      >
        <Skeleton className="mb-3 h-3 w-1/3" />
        <Skeleton className="mb-2 h-8 w-1/2" />
        <Skeleton className="h-3 w-1/4" />
      </div>
    );
  }

  if (variant === "compact") {
    return (
      <div
        className={cn(
          "rounded-2xl border border-white/[0.06] bg-zinc-950/60 p-4 shadow-2xl shadow-black/20 backdrop-blur-xl space-y-2",
          className
        )}
        {...props}
      >
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-md" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-5 w-1/2" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-2xl border border-white/[0.06] bg-zinc-950/60 p-6 shadow-2xl shadow-black/20 backdrop-blur-xl",
        className
      )}
      {...props}
    >
      {hasHeader && (
        <div className="mb-4 space-y-2">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      )}
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton
            key={i}
            className="h-10 w-full"
            style={{ width: `${100 - i * 8}%` }}
          />
        ))}
      </div>
      {hasFooter && (
        <div className="mt-4 flex gap-2">
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-9 w-20" />
        </div>
      )}
    </div>
  );
}

export { SkeletonCard };
