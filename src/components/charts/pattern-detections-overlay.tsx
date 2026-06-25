"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { DETECTION_COLORS, DETECTION_LABELS, type detectionTypeEnum } from "@/lib/validators/chart";
import type { z } from "zod";

type DetectionType = z.infer<typeof detectionTypeEnum>;

interface BBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface OverlayDetection {
  id: string;
  type: DetectionType;
  bbox: BBox;
  confidence: number;
  accepted: boolean;
  rejected: boolean;
}

interface PatternDetectionsOverlayProps {
  detections: OverlayDetection[];
  visible: boolean;
  className?: string;
  onClick?: (detection: OverlayDetection) => void;
}

function isBBox(value: unknown): value is BBox {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.x === "number" &&
    typeof v.y === "number" &&
    typeof v.w === "number" &&
    typeof v.h === "number"
  );
}

export function PatternDetectionsOverlay({
  detections,
  visible,
  className,
  onClick,
}: PatternDetectionsOverlayProps) {
  if (!visible) return null;
  return (
    <div className={cn("pointer-events-none absolute inset-0", className)}>
      {detections.map((d) => {
        const bbox = isBBox(d.bbox) ? d.bbox : null;
        if (!bbox) return null;
        const left = `${bbox.x * 100}%`;
        const top = `${bbox.y * 100}%`;
        const width = `${bbox.w * 100}%`;
        const height = `${bbox.h * 100}%`;
        const color = DETECTION_COLORS[d.type];
        const isDecided = d.accepted || d.rejected;
        return (
          <button
            key={d.id}
            type="button"
            onClick={() => onClick?.(d)}
            className={cn(
              "absolute rounded-md border backdrop-blur-[1px] transition-opacity pointer-events-auto",
              "hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring/40",
              isDecided ? "opacity-60" : "opacity-100"
            )}
            style={{
              left,
              top,
              width,
              height,
              borderColor: color,
              background: isDecided
                ? `${color}08`
                : `${color}1c`,
              boxShadow: `0 0 0 1px ${color}30`,
            }}
            aria-label={`${DETECTION_LABELS[d.type]} ${(d.confidence * 100).toFixed(0)}%`}
          >
            <span
              className="absolute -top-5 left-0 inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium"
              style={{
                borderColor: color,
                color: color,
                background: "rgba(0,0,0,0.7)",
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: color }}
                aria-hidden
              />
              {d.type} · {(d.confidence * 100).toFixed(0)}%
            </span>
          </button>
        );
      })}
    </div>
  );
}
