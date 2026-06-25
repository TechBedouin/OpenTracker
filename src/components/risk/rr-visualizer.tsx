"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Crosshair, MoveHorizontal } from "lucide-react";

import { cn, formatCurrency } from "@/lib/utils";

export interface RRVisualizerProps {
  risk: number;
  reward: number;
  onRewardChange: (value: number) => void;
  onRewardCommit?: (value: number) => void;
  entryPrice: number;
  stopLoss: number;
  direction?: "LONG" | "SHORT";
  lotSize?: number;
  pipValuePerLot?: number;
  dollarRisk?: number;
  className?: string;
  minReward?: number;
  maxReward?: number;
  step?: number;
  presets?: number[];
  readOnly?: boolean;
}

const DEFAULT_PRESETS = [1, 2, 3, 5];

export function RRVisualizer({
  risk,
  reward,
  onRewardChange,
  onRewardCommit,
  entryPrice,
  stopLoss,
  direction = "LONG",
  lotSize,
  pipValuePerLot,
  dollarRisk,
  className,
  maxReward = 10,
  step = 0.1,
  presets = DEFAULT_PRESETS,
  readOnly = false,
}: RRVisualizerProps) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const draggingRef = React.useRef(false);
  const rewardRatio = risk > 0 ? reward / risk : 0;
  const maxRatio = maxReward;
  const rewardPct = clampPct((rewardRatio / maxRatio) * 100);
  const riskPct = clampPct((1 / maxRatio) * 100);

  const targetPrice = React.useMemo(() => {
    if (risk === 0) return entryPrice;
    const distance = Math.abs(entryPrice - stopLoss) * rewardRatio;
    if (direction === "LONG") return entryPrice + distance;
    return entryPrice - distance;
  }, [entryPrice, stopLoss, rewardRatio, direction, risk]);

  const handlePointerMove = React.useCallback(
    (event: PointerEvent) => {
      if (readOnly) return;
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      if (rect.width === 0) return;
      const x = event.clientX - rect.left;
      const ratio = clamp(x / rect.width, 0, 1) * maxRatio;
      const snapped = Math.max(0, Math.round(ratio / step) * step);
      onRewardChange(snapped);
    },
    [maxRatio, onRewardChange, readOnly, step],
  );

  React.useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (!draggingRef.current) return;
      handlePointerMove(event);
    };
    const onUp = (event: PointerEvent) => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      document.body.style.userSelect = "";
      if (onRewardCommit) onRewardCommit(reward);
      handlePointerMove(event);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [handlePointerMove, onRewardCommit, reward, readOnly]);

  const handleTrackClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (readOnly) return;
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    if (rect.width === 0) return;
    const x = event.clientX - rect.left;
    const ratio = clamp(x / rect.width, 0, 1) * maxRatio;
    const snapped = Math.max(0, Math.round(ratio / step) * step);
    onRewardChange(snapped);
    if (onRewardCommit) onRewardCommit(snapped);
  };

  const startDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (readOnly) return;
    event.preventDefault();
    draggingRef.current = true;
    document.body.style.userSelect = "none";
  };

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          <MoveHorizontal className="h-3 w-3" aria-hidden /> Reward : Risk
        </div>
        <div className="text-right">
          <span className="font-numeric text-2xl font-semibold tabular-nums text-foreground">
            1 : {rewardRatio.toFixed(2)}
          </span>
        </div>
      </div>
      <div
        ref={trackRef}
        role="slider"
        tabIndex={readOnly ? -1 : 0}
        aria-valuemin={0}
        aria-valuemax={maxRatio}
        aria-valuenow={rewardRatio}
        aria-valuetext={`Reward to risk ${rewardRatio.toFixed(2)} to 1`}
        onClick={handleTrackClick}
        className={cn(
          "relative h-12 w-full select-none overflow-hidden rounded-xl border border-white/[0.06] bg-zinc-900/60",
          !readOnly && "cursor-pointer",
        )}
      >
        <div
          className="absolute inset-y-0 left-0 bg-destructive/15"
          style={{ width: `${riskPct}%` }}
          aria-hidden
        />
        <motion.div
          className="absolute inset-y-0 left-0 bg-success/20"
          style={{ width: `${rewardPct}%` }}
          initial={false}
          animate={{ width: `${rewardPct}%` }}
          transition={{ type: "spring", stiffness: 220, damping: 28 }}
          aria-hidden
        />
        <div
          className="absolute inset-y-0 w-px bg-destructive/60"
          style={{ left: `${riskPct}%` }}
          aria-hidden
        />
        <div
          className="absolute inset-y-0 flex items-center"
          style={{ left: `${riskPct}%`, transform: "translateX(-50%)" }}
          aria-hidden
        >
          <div className="h-3 w-3 rotate-45 border border-destructive/60 bg-zinc-950" />
        </div>
        <div
          className="absolute inset-y-0 w-px bg-success/60"
          style={{ left: `${rewardPct}%` }}
          aria-hidden
        />
        <div
          role="button"
          tabIndex={readOnly ? -1 : 0}
          aria-label="Adjust take-profit reward"
          onPointerDown={startDrag}
          onKeyDown={(event) => {
            if (readOnly) return;
            if (event.key === "ArrowLeft") {
              onRewardChange(Math.max(0, reward - step));
            } else if (event.key === "ArrowRight") {
              onRewardChange(Math.min(maxRatio, reward + step));
            }
          }}
          className={cn(
            "absolute top-1/2 z-10 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-success bg-zinc-950 text-success shadow-md shadow-success/30 transition-transform",
            !readOnly && "cursor-grab active:cursor-grabbing hover:scale-110",
          )}
          style={{ left: `${rewardPct}%` }}
        >
          <Crosshair className="h-3 w-3" aria-hidden />
        </div>
      </div>
      <div className="flex items-center justify-between gap-1.5">
        {presets.map((preset) => {
          const active = Math.abs(rewardRatio - preset) < 0.05;
          return (
            <button
              key={preset}
              type="button"
              onClick={() => {
                onRewardChange(preset);
                if (onRewardCommit) onRewardCommit(preset);
              }}
              disabled={readOnly}
              className={cn(
                "flex-1 rounded-md border px-2 py-1.5 text-xs font-semibold transition-colors",
                active
                  ? "border-success/40 bg-success/15 text-success"
                  : "border-white/[0.06] bg-zinc-900/40 text-muted-foreground hover:border-white/15 hover:text-foreground",
                readOnly && "cursor-not-allowed opacity-60",
              )}
            >
              1 : {preset}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-3 gap-2 text-xs">
        <Stat label="Risk" value={formatCurrency(dollarRisk ?? 0)} />
        <Stat
          label="Reward"
          value={formatCurrency((dollarRisk ?? 0) * rewardRatio)}
        />
        <Stat label="Target" value={targetPrice.toFixed(pricePrecision(entryPrice, stopLoss))} />
      </div>
      {lotSize !== undefined && pipValuePerLot !== undefined ? (
        <div className="rounded-md border border-white/[0.06] bg-zinc-900/40 px-3 py-2 text-xs text-muted-foreground">
          <span className="font-numeric tabular-nums text-foreground">
            {lotSize.toFixed(2)}
          </span>{" "}
          lots · {formatCurrency(pipValuePerLot * lotSize)} / pip ·{" "}
          <span className="text-success">
            +{formatCurrency((dollarRisk ?? 0) * rewardRatio)}
          </span>
        </div>
      ) : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-white/[0.06] bg-zinc-900/40 px-2.5 py-1.5">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="font-numeric text-sm font-semibold tabular-nums text-foreground">
        {value}
      </p>
    </div>
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function clampPct(value: number): number {
  return clamp(value, 0, 100);
}

function pricePrecision(entry: number, sl: number): number {
  const range = Math.abs(entry - sl);
  if (range === 0) return 5;
  if (range < 0.01) return 5;
  if (range < 1) return 4;
  if (range < 10) return 3;
  return 2;
}
