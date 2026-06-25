import type { DetectionType } from "@prisma/client";
import type { Prisma } from "@prisma/client";

import { DETECTION_LABELS } from "@/lib/validators/chart";

export interface StubDetection {
  type: DetectionType;
  bbox: { x: number; y: number; w: number; h: number };
  confidence: number;
  priceLevel?: string;
  timeframe?: string;
  rationale: string;
}

const PATTERN_KEYWORDS: Array<{
  type: DetectionType;
  patterns: RegExp[];
  bbox: { x: number; y: number; w: number; h: number };
  confidence: number;
}> = [
  {
    type: "BOS",
    patterns: [/\bBOS\b/i, /break\s*of\s*structure/i],
    bbox: { x: 0.32, y: 0.42, w: 0.36, h: 0.06 },
    confidence: 0.86,
  },
  {
    type: "CHOCH",
    patterns: [/\bCHoCH\b/i, /\bCHOCH\b/i, /change\s*of\s*character/i],
    bbox: { x: 0.28, y: 0.28, w: 0.4, h: 0.08 },
    confidence: 0.78,
  },
  {
    type: "FVG",
    patterns: [/\bFVG\b/i, /fair\s*value\s*gap/i, /\bimbalance\b/i],
    bbox: { x: 0.45, y: 0.55, w: 0.18, h: 0.12 },
    confidence: 0.82,
  },
  {
    type: "ORDER_BLOCK",
    patterns: [/\bOB\b/i, /order\s*block/i],
    bbox: { x: 0.22, y: 0.62, w: 0.16, h: 0.1 },
    confidence: 0.74,
  },
  {
    type: "LIQUIDITY_SWEEP",
    patterns: [/liquidity\s*sweep/i, /\bsweep\b/i, /\bstop\s*hunt\b/i],
    bbox: { x: 0.6, y: 0.18, w: 0.2, h: 0.05 },
    confidence: 0.71,
  },
  {
    type: "INDUCEMENT",
    patterns: [/inducement/i, /\bmitigation\b/i],
    bbox: { x: 0.55, y: 0.7, w: 0.18, h: 0.06 },
    confidence: 0.65,
  },
  {
    type: "PREMIUM_ZONE",
    patterns: [/premium\s*zone/i, /\bpremium\b/i],
    bbox: { x: 0.7, y: 0.2, w: 0.22, h: 0.18 },
    confidence: 0.6,
  },
  {
    type: "DISCOUNT_ZONE",
    patterns: [/discount\s*zone/i, /\bdiscount\b/i],
    bbox: { x: 0.7, y: 0.6, w: 0.22, h: 0.18 },
    confidence: 0.6,
  },
  {
    type: "SESSION_HIGH",
    patterns: [/session\s*high/i, /\basia\s*high\b/i, /\blondon\s*high\b/i, /\bny\s*high\b/i],
    bbox: { x: 0.05, y: 0.18, w: 0.12, h: 0.04 },
    confidence: 0.58,
  },
  {
    type: "SESSION_LOW",
    patterns: [/session\s*low/i, /\basia\s*low\b/i, /\blondon\s*low\b/i, /\bny\s*low\b/i],
    bbox: { x: 0.05, y: 0.78, w: 0.12, h: 0.04 },
    confidence: 0.58,
  },
  {
    type: "SWING_HIGH",
    patterns: [/swing\s*high/i, /\bHH\b/, /\bswing\s*H\b/i],
    bbox: { x: 0.4, y: 0.22, w: 0.06, h: 0.05 },
    confidence: 0.6,
  },
  {
    type: "SWING_LOW",
    patterns: [/swing\s*low/i, /\bLL\b/, /\bswing\s*L\b/i],
    bbox: { x: 0.4, y: 0.78, w: 0.06, h: 0.05 },
    confidence: 0.6,
  },
];

function extractTimeframe(ocr: string): string | undefined {
  const m = ocr.match(/\b(\d+)\s*(m|min|h|hour|d|day|w|week)\b/i);
  if (!m || !m[1] || !m[2]) return undefined;
  const unit = m[2].toLowerCase();
  if (unit.startsWith("m")) return `${m[1]}m`;
  if (unit.startsWith("h")) return `${m[1]}h`;
  if (unit.startsWith("d")) return `${m[1]}d`;
  if (unit.startsWith("w")) return `${m[1]}w`;
  return undefined;
}

function extractPriceLevel(ocr: string): string | undefined {
  const m = ocr.match(/\b(\d{4,5}\.\d{2,4})\b/);
  return m?.[1];
}

export function stubDetectFromOcr(ocrText: string | null | undefined): StubDetection[] {
  const ocr = (ocrText ?? "").trim();
  if (ocr.length === 0) return [];
  const tf = extractTimeframe(ocr);
  const price = extractPriceLevel(ocr);
  const detections: StubDetection[] = [];
  const seen = new Set<DetectionType>();
  for (const entry of PATTERN_KEYWORDS) {
    if (entry.patterns.some((rx) => rx.test(ocr))) {
      if (seen.has(entry.type)) continue;
      seen.add(entry.type);
      detections.push({
        type: entry.type,
        bbox: entry.bbox,
        confidence: entry.confidence,
        priceLevel: price,
        timeframe: tf,
        rationale: `Detected "${DETECTION_LABELS[entry.type]}" mention in OCR text.`,
      });
    }
  }
  return detections;
}

export function stubAnalyzeMetadata(input: {
  ocrText?: string | null;
  detectedPair?: string | null;
  detectedTimeframe?: string | null;
  detectedSession?: string | null;
}): {
  detectedPair: string | null;
  detectedTimeframe: string | null;
  detectedSession: string | null;
  ocrText: string;
} {
  const ocr = (input.ocrText ?? "").trim();
  return {
    detectedPair: input.detectedPair ?? null,
    detectedTimeframe: input.detectedTimeframe ?? extractTimeframe(ocr) ?? null,
    detectedSession: input.detectedSession ?? null,
    ocrText: ocr,
  };
}

export function buildDetectionCreateInput(
  detections: StubDetection[],
  screenshotId: string
): Prisma.PatternDetectionCreateManyInput[] {
  return detections.map((d) => ({
    screenshotId,
    type: d.type,
    bbox: d.bbox as unknown as Prisma.InputJsonValue,
    priceLevel: d.priceLevel ?? null,
    timeframe: d.timeframe ?? null,
    confidence: d.confidence,
  }));
}
