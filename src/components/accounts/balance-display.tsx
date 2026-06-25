"use client";

import * as React from "react";
import Decimal from "decimal.js";
import { TrendingDown, TrendingUp } from "lucide-react";

import { cn, formatCurrency, formatNumber } from "@/lib/utils";

interface BalanceDisplayProps {
  value: number | string;
  startingValue?: number | string | null;
  currency: string;
  precision?: number;
  showDelta?: boolean;
  size?: "sm" | "default" | "lg" | "xl";
  className?: string;
}

const sizeMap = {
  sm: "text-lg",
  default: "text-2xl",
  lg: "text-3xl",
  xl: "text-5xl",
};

export function BalanceDisplay({
  value,
  startingValue,
  currency,
  precision = 2,
  showDelta = false,
  size = "default",
  className,
}: BalanceDisplayProps) {
  const current = React.useMemo(
    () => new Decimal(typeof value === "string" ? value : value.toString()),
    [value]
  );
  const starting = React.useMemo(() => {
    if (startingValue === null || startingValue === undefined) return null;
    return new Decimal(typeof startingValue === "string" ? startingValue : startingValue.toString());
  }, [startingValue]);

  const delta = starting ? current.minus(starting) : null;
  const deltaPct = starting && starting.greaterThan(0)
    ? delta!.div(starting).mul(100).toDecimalPlaces(2).toNumber()
    : 0;
  const isPositive = delta ? delta.greaterThan(0) : false;
  const isNeutral = delta ? delta.equals(0) : true;

  return (
    <div className={cn("flex flex-col", className)}>
      <span
        className={cn(
          "font-numeric font-semibold tracking-tight tabular-nums text-foreground",
          sizeMap[size]
        )}
      >
        {formatCurrency(current.toNumber(), currency, {
          minimumFractionDigits: precision,
          maximumFractionDigits: precision,
        })}
      </span>
      {showDelta && delta ? (
        <div
          className={cn(
            "mt-1 flex items-center gap-1 text-xs font-medium tabular-nums",
            isNeutral
              ? "text-muted-foreground"
              : isPositive
              ? "text-success"
              : "text-destructive"
          )}
        >
          {isNeutral ? null : isPositive ? (
            <TrendingUp className="h-3 w-3" aria-hidden />
          ) : (
            <TrendingDown className="h-3 w-3" aria-hidden />
          )}
          <span>
            {isPositive ? "+" : isNeutral ? "" : "−"}
            {formatCurrency(Math.abs(delta.toNumber()), currency, {
              minimumFractionDigits: precision,
              maximumFractionDigits: precision,
            })}
            {starting && starting.greaterThan(0) ? (
              <span className="ml-1 text-muted-foreground">
                ({isPositive ? "+" : isNeutral ? "" : "−"}
                {formatNumber(Math.abs(deltaPct), {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 2,
                })}
                %)
              </span>
            ) : null}
          </span>
        </div>
      ) : null}
    </div>
  );
}
