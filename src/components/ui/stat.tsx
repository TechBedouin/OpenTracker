import * as React from "react";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";

import { cn } from "@/lib/utils";
import { GlassCard } from "@/components/ui/glass";

interface StatCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "glass" | "elevated" | "outline";
  interactive?: boolean;
  size?: "sm" | "default" | "lg";
}

const StatCard = React.forwardRef<HTMLDivElement, StatCardProps>(
  ({ className, variant = "glass", interactive, size = "default", ...props }, ref) => {
    const sizeClasses = {
      sm: "p-4",
      default: "p-5",
      lg: "p-6",
    };

    if (variant === "glass" || variant === "elevated") {
      return (
        <GlassCard
          ref={ref}
          intensity={variant === "elevated" ? "high" : "medium"}
          interactive={interactive}
          className={cn(sizeClasses[size], className)}
          {...(props as React.HTMLAttributes<HTMLDivElement>)}
        />
      );
    }

    const variantClasses = {
      default: "border border-white/[0.06] bg-zinc-950/60",
      outline: "border border-white/10 bg-transparent",
    };

    return (
      <div
        ref={ref}
        className={cn(
          "rounded-2xl shadow-2xl shadow-black/20 transition-all duration-base ease-out-quart",
          variantClasses[variant],
          sizeClasses[size],
          interactive && "hover:border-white/15 hover:-translate-y-0.5",
          className
        )}
        {...props}
      />
    );
  }
);
StatCard.displayName = "StatCard";

interface StatLabelProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "default" | "lg";
  icon?: React.ReactNode;
}

const StatLabel = React.forwardRef<HTMLDivElement, StatLabelProps>(
  ({ className, size = "default", icon, ...props }, ref) => {
    const sizeClasses = {
      sm: "text-[10px]",
      default: "text-xs",
      lg: "text-sm",
    };
    return (
      <div
        ref={ref}
        className={cn(
          "flex items-center gap-1.5 font-medium uppercase tracking-wider text-muted-foreground",
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {icon}
        {props.children}
      </div>
    );
  }
);
StatLabel.displayName = "StatLabel";

interface StatNumberProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
  value: number;
  format?: "number" | "currency" | "percent" | "r-multiple" | "raw";
  currency?: string;
  precision?: number;
  showSign?: boolean;
  size?: "sm" | "default" | "lg" | "xl" | "2xl";
  loading?: boolean;
  compact?: boolean;
}

const StatNumber = React.forwardRef<HTMLDivElement, StatNumberProps>(
  (
    {
      className,
      value,
      format = "number",
      currency = "USD",
      precision,
      showSign = false,
      size = "default",
      loading = false,
      compact = false,
      ...props
    },
    ref
  ) => {
    const sizeClasses = {
      sm: "text-lg",
      default: "text-2xl",
      lg: "text-3xl",
      xl: "text-4xl",
      "2xl": "text-5xl",
    };

    const formatValue = (val: number): string => {
      if (compact) {
        return new Intl.NumberFormat("en-US", {
          notation: "compact",
          maximumFractionDigits: 1,
          style: format === "currency" ? "currency" : "decimal",
          currency: format === "currency" ? currency : undefined,
        }).format(val);
      }

      switch (format) {
        case "currency":
          return new Intl.NumberFormat("en-US", {
            style: "currency",
            currency,
            minimumFractionDigits: precision ?? 2,
            maximumFractionDigits: precision ?? 2,
          }).format(val);
        case "percent":
          return new Intl.NumberFormat("en-US", {
            style: "percent",
            minimumFractionDigits: precision ?? 1,
            maximumFractionDigits: precision ?? 1,
          }).format(val / 100);
        case "r-multiple":
          return `${val >= 0 ? "+" : ""}${val.toFixed(precision ?? 2)}R`;
        case "raw":
          return val.toString();
        default:
          return new Intl.NumberFormat("en-US", {
            minimumFractionDigits: precision ?? 0,
            maximumFractionDigits: precision ?? 2,
          }).format(val);
      }
    };

    if (loading) {
      return (
        <div
          ref={ref}
          className={cn(
            "relative overflow-hidden rounded-md bg-muted/60 skeleton-shimmer",
            size === "sm" && "h-5 w-16",
            size === "default" && "h-7 w-24",
            size === "lg" && "h-9 w-32",
            size === "xl" && "h-11 w-40",
            size === "2xl" && "h-14 w-48",
            className
          )}
          {...props}
        />
      );
    }

    const sign = showSign && value > 0 ? "+" : "";
    const display = `${sign}${formatValue(value)}`;

    return (
      <div
        ref={ref}
        className={cn(
          "font-numeric font-semibold tracking-tight text-foreground tabular-nums",
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {display}
      </div>
    );
  }
);
StatNumber.displayName = "StatNumber";

interface StatDeltaProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
  format?: "percent" | "number" | "currency" | "raw";
  showIcon?: boolean;
  inverseColors?: boolean;
  size?: "sm" | "default" | "lg";
  currency?: string;
}

const StatDelta = React.forwardRef<HTMLDivElement, StatDeltaProps>(
  (
    {
      className,
      value,
      format = "percent",
      showIcon = true,
      inverseColors = false,
      size = "default",
      currency = "USD",
      ...props
    },
    ref
  ) => {
    const sizeClasses = {
      sm: "text-[10px]",
      default: "text-xs",
      lg: "text-sm",
    };

    const isPositive = inverseColors ? value < 0 : value > 0;
    const isNeutral = value === 0;

    const Icon = isNeutral ? Minus : isPositive ? ArrowUp : ArrowDown;
    const colorClass = isNeutral
      ? "text-muted-foreground"
      : isPositive
      ? "text-success"
      : "text-destructive";

    const formatValue = () => {
      switch (format) {
        case "currency":
          return new Intl.NumberFormat("en-US", {
            style: "currency",
            currency,
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
            signDisplay: "always",
          }).format(Math.abs(value));
        case "percent":
          return `${Math.abs(value).toFixed(1)}%`;
        default:
          return Math.abs(value).toString();
      }
    };

    return (
      <div
        ref={ref}
        className={cn(
          "inline-flex items-center gap-0.5 font-medium font-numeric tabular-nums",
          sizeClasses[size],
          colorClass,
          className
        )}
        {...props}
      >
        {showIcon && <Icon className="h-3 w-3" />}
        <span>{formatValue()}</span>
      </div>
    );
  }
);
StatDelta.displayName = "StatDelta";

type StatDescriptionProps = React.HTMLAttributes<HTMLParagraphElement>;

const StatDescription = React.forwardRef<HTMLParagraphElement, StatDescriptionProps>(
  ({ className, ...props }, ref) => (
    <p
      ref={ref}
      className={cn("text-xs text-muted-foreground", className)}
      {...props}
    />
  )
);
StatDescription.displayName = "StatDescription";

export {
  StatCard,
  StatLabel,
  StatNumber,
  StatDelta,
  StatDescription,
};
