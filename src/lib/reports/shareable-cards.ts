import type { cardFormatEnum } from "@/lib/validators/reports";
import { CARD_FORMAT_DIMENSIONS } from "@/lib/validators/reports";
import type { z } from "zod";

export type CardFormat = z.infer<typeof cardFormatEnum>;

export interface StatCardInput {
  statKey: string;
  statValue: string;
  subtitle?: string;
  caption?: string;
  format: CardFormat;
  accent?: string;
  authorName?: string;
  authorHandle?: string;
  periodLabel?: string;
}

export interface StatCardOutput extends StatCardInput {
  id: string;
  width: number;
  height: number;
  aspect: "square" | "landscape" | "portrait";
  gradients: { from: string; to: string };
}

const GRADIENTS: Record<string, { from: string; to: string }> = {
  emerald: { from: "#06281f", to: "#06120c" },
  rose: { from: "#2a0a14", to: "#1a070d" },
  amber: { from: "#2a1e06", to: "#18120a" },
  blue: { from: "#0a1430", to: "#0a1220" },
  violet: { from: "#1a0a2e", to: "#0e0720" },
};

const FALLBACK_GRADIENT = { from: "#0a1430", to: "#0a1220" } as const;

export function pickGradient(statKey: string): { from: string; to: string } {
  if (/win|best|streak|breakthrough/i.test(statKey)) return GRADIENTS.emerald ?? FALLBACK_GRADIENT;
  if (/drawdown|setback|loss|worst/i.test(statKey)) return GRADIENTS.rose ?? FALLBACK_GRADIENT;
  if (/pair|insight|surpris/i.test(statKey)) return GRADIENTS.amber ?? FALLBACK_GRADIENT;
  if (/volume|habit|journal|adherence/i.test(statKey)) return GRADIENTS.violet ?? FALLBACK_GRADIENT;
  return GRADIENTS.blue ?? FALLBACK_GRADIENT;
}

export function generateStatCard(input: StatCardInput): StatCardOutput {
  const dims = CARD_FORMAT_DIMENSIONS[input.format];
  const aspect =
    input.format === "IG_SQUARE"
      ? "square"
      : input.format === "TWITTER"
        ? "landscape"
        : "portrait";
  return {
    ...input,
    id: `card-${input.statKey}-${input.format}`,
    width: dims.width,
    height: dims.height,
    aspect,
    gradients: { ...pickGradient(input.statKey) },
    accent: input.accent ?? "#3B82F6",
  };
}

export interface WrappedCardSpec {
  statKey: string;
  statValue: string;
  subtitle: string;
  caption: string;
  format: CardFormat;
}

export function buildWrappedCardSpecs(data: {
  totalR: number;
  tradeCount: number;
  pairsCount: number;
  bestDay: { label: string; winRate: number } | null;
  bestPair: { pair: string; totalR: number } | null;
  journalDays: number;
  journalTotal: number;
  breakthrough: { date: string; rule: string } | null;
  year: number;
}): WrappedCardSpec[] {
  const yearLabel = String(data.year);
  const fmt = (n: number) =>
    n >= 0 ? `+${n.toFixed(1)}R` : `${n.toFixed(1)}R`;

  return [
    {
      statKey: "year-r",
      statValue: fmt(data.totalR),
      subtitle: `${yearLabel} in R`,
      caption: `${data.tradeCount} trades · ${data.pairsCount} pairs`,
      format: "IG_SQUARE",
    },
    {
      statKey: "best-day",
      statValue: data.bestDay
        ? `${Math.round(data.bestDay.winRate)}%`
        : "—",
      subtitle: data.bestDay ? `Best day · ${data.bestDay.label}s` : "Best day",
      caption: `${yearLabel} win rate`,
      format: "IG_SQUARE",
    },
    {
      statKey: "best-pair",
      statValue: data.bestPair ? fmt(data.bestPair.totalR) : "—",
      subtitle: data.bestPair
        ? `Your pair · ${data.bestPair.pair}`
        : "Your pair",
      caption: `${yearLabel} P&L by instrument`,
      format: "IG_SQUARE",
    },
    {
      statKey: "journal-habit",
      statValue: `${data.journalDays}/${data.journalTotal}`,
      subtitle: "Journaling days",
      caption: `You showed up ${Math.round(
        (data.journalDays / Math.max(1, data.journalTotal)) * 100
      )}% of the year`,
      format: "IG_SQUARE",
    },
    {
      statKey: "volume",
      statValue: String(data.tradeCount),
      subtitle: "Trades taken",
      caption: `Across ${data.pairsCount} pairs`,
      format: "IG_SQUARE",
    },
    {
      statKey: "breakthrough",
      statValue: data.breakthrough ? "1 rule" : "1 year",
      subtitle: data.breakthrough
        ? `Breakthrough · ${data.breakthrough.date}`
        : "Breakthrough",
      caption: data.breakthrough
        ? `"${data.breakthrough.rule}"`
        : "You kept showing up",
      format: "IG_SQUARE",
    },
  ];
}
