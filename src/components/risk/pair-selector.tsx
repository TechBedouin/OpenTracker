"use client";

import * as React from "react";
import { Coins } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PAIR_CATEGORIES,
  PAIR_LABELS,
  SUPPORTED_PAIRS,
  type SupportedPair,
} from "@/lib/risk/currencies";
import {
  pipValuePerLot,
  pipValuePerMicroLot,
  pipSize,
} from "@/lib/risk/pip-value";

export interface PairSelectorProps {
  value: SupportedPair;
  onValueChange: (value: SupportedPair) => void;
  showPipDetails?: boolean;
  className?: string;
  size?: "sm" | "default" | "lg";
  disabled?: boolean;
}

export function PairSelector({
  value,
  onValueChange,
  showPipDetails = true,
  className,
  size = "default",
  disabled,
}: PairSelectorProps) {
  const groups = React.useMemo(() => {
    const metals: SupportedPair[] = [];
    const majors: SupportedPair[] = [];
    const crosses: SupportedPair[] = [];
    for (const pair of SUPPORTED_PAIRS) {
      const cat = PAIR_CATEGORIES[pair];
      if (cat === "metal") metals.push(pair);
      else if (cat === "major") majors.push(pair);
      else crosses.push(pair);
    }
    return { Metals: metals, Majors: majors, Crosses: crosses };
  }, []);

  return (
    <Select
      value={value}
      onValueChange={(next) => onValueChange(next as SupportedPair)}
      disabled={disabled}
    >
      <SelectTrigger size={size} className={className}>
        <SelectValue placeholder="Select pair" />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(groups).map(([groupName, pairs]) => (
          <SelectGroup key={groupName}>
            <SelectLabel>{groupName}</SelectLabel>
            {pairs.map((pair) => (
              <SelectItem key={pair} value={pair}>
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{PAIR_LABELS[pair]}</span>
                  {showPipDetails ? (
                    <span className="text-[10px] text-muted-foreground">
                      Pip {pipSize(pair)} · ${pipValuePerLot(pair).toFixed(2)} / lot · $
                      {pipValuePerMicroLot(pair).toFixed(3)} / 0.01 lot
                    </span>
                  ) : null}
                </div>
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}

export interface PairPipDetailProps {
  pair: SupportedPair;
  className?: string;
}

export function PairPipDetail({ pair, className }: PairPipDetailProps) {
  return (
    <div
      className={
        "flex items-center justify-between rounded-md border border-white/[0.06] bg-zinc-900/40 px-3 py-2 text-xs" +
        (className ? ` ${className}` : "")
      }
    >
      <span className="flex items-center gap-1.5 text-muted-foreground">
        <Coins className="h-3 w-3" aria-hidden />
        Pip size
      </span>
      <span className="font-numeric tabular-nums text-foreground">{pipSize(pair)}</span>
      <span className="ml-3 text-muted-foreground">Pip / lot</span>
      <span className="font-numeric tabular-nums text-foreground">
        ${pipValuePerLot(pair).toFixed(2)}
      </span>
    </div>
  );
}
