import * as React from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  size?: "sm" | "default" | "lg";
  variant?: "default" | "bordered" | "glass";
}

function EmptyState({
  className,
  icon,
  title,
  description,
  action,
  size = "default",
  variant = "default",
  ...props
}: EmptyStateProps) {
  const sizeClasses = {
    sm: "py-8 px-4",
    default: "py-12 px-6",
    lg: "py-20 px-8",
  };

  const iconSizeClasses = {
    sm: "h-10 w-10",
    default: "h-14 w-14",
    lg: "h-20 w-20",
  };

  const titleSizeClasses = {
    sm: "text-base",
    default: "text-lg",
    lg: "text-2xl",
  };

  const variantClasses = {
    default: "",
    bordered:
      "rounded-2xl border border-dashed border-white/[0.08] bg-zinc-900/20",
    glass: "rounded-2xl glass",
  };

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        sizeClasses[size],
        variantClasses[variant],
        className
      )}
      {...props}
    >
      {icon && (
        <div
          className={cn(
            "mb-4 flex items-center justify-center rounded-full bg-zinc-800/50 text-muted-foreground",
            iconSizeClasses[size]
          )}
          aria-hidden="true"
        >
          {icon}
        </div>
      )}
      <h3
        className={cn(
          "font-semibold text-foreground",
          titleSizeClasses[size]
        )}
      >
        {title}
      </h3>
      {description && (
        <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
          {description}
        </p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export { EmptyState };
