export interface SetupTemplateRule {
  category: "HTF" | "LTF" | "ENTRY" | "SL" | "TP" | "CONTEXT";
  order: number;
  field: string;
  operator: string;
  value: unknown;
  humanText: string;
  required: boolean;
  weight: number;
}

export interface SetupTemplateChecklist {
  order: number;
  text: string;
  type: "YES_NO" | "SCALE_1_5" | "NOTE";
  weight: number;
  required: boolean;
  groupLabel: string | null;
}

export interface SetupTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  defaultRules: SetupTemplateRule[];
  defaultChecklist: SetupTemplateChecklist[];
}

export const SETUP_TEMPLATES: SetupTemplate[] = [
  {
    id: "ict-bos",
    name: "ICT BOS Continuation",
    category: "ICT",
    description:
      "Trade continuation after a higher-timeframe break of structure on a pullback into the order block that caused the break.",
    defaultRules: [
      {
        category: "HTF",
        order: 0,
        field: "htf_bias",
        operator: "in",
        value: ["BULLISH", "BEARISH"],
        humanText: "HTF bias is directional (BULLISH or BEARISH)",
        required: true,
        weight: 3,
      },
      {
        category: "HTF",
        order: 1,
        field: "bos_confirmed",
        operator: "is_true",
        value: true,
        humanText: "BOS confirmed on HTF within last 10 candles",
        required: true,
        weight: 3,
      },
      {
        category: "LTF",
        order: 0,
        field: "ob_present",
        operator: "is_true",
        value: true,
        humanText: "Valid LTF order block is visible",
        required: true,
        weight: 2,
      },
      {
        category: "ENTRY",
        order: 0,
        field: "retest",
        operator: "is_true",
        value: true,
        humanText: "Price retests the OB before entry",
        required: true,
        weight: 3,
      },
      {
        category: "SL",
        order: 0,
        field: "sl_method",
        operator: "equals",
        value: "swing",
        humanText: "SL placed below/above the OB extreme",
        required: true,
        weight: 2,
      },
      {
        category: "TP",
        order: 0,
        field: "rr_target",
        operator: "gte",
        value: 2,
        humanText: "TP targets at least 2R",
        required: true,
        weight: 2,
      },
    ],
    defaultChecklist: [
      {
        order: 0,
        text: "HTF bias identified and aligns with direction",
        type: "YES_NO",
        weight: 3,
        required: true,
        groupLabel: "Context",
      },
      {
        order: 1,
        text: "BOS confirmed on HTF",
        type: "YES_NO",
        weight: 3,
        required: true,
        groupLabel: "HTF",
      },
      {
        order: 2,
        text: "LTF order block drawn and valid",
        type: "YES_NO",
        weight: 2,
        required: true,
        groupLabel: "LTF",
      },
      {
        order: 3,
        text: "Entry trigger confidence (1-5)",
        type: "SCALE_1_5",
        weight: 2,
        required: true,
        groupLabel: "Trigger",
      },
      {
        order: 4,
        text: "Stop loss below/above structure",
        type: "YES_NO",
        weight: 2,
        required: true,
        groupLabel: "Risk",
      },
      {
        order: 5,
        text: "R:R at least 1:2",
        type: "YES_NO",
        weight: 2,
        required: true,
        groupLabel: "Risk",
      },
    ],
  },
  {
    id: "ict-choch",
    name: "ICT CHoCH Reversal",
    category: "ICT",
    description:
      "Counter-trend reversal trade on a change of character with confluence from a fair value gap.",
    defaultRules: [
      {
        category: "HTF",
        order: 0,
        field: "htf_bias",
        operator: "in",
        value: ["BULLISH", "BEARISH"],
        humanText: "HTF bias identified",
        required: true,
        weight: 3,
      },
      {
        category: "LTF",
        order: 0,
        field: "choch_confirmed",
        operator: "is_true",
        value: true,
        humanText: "CHoCH confirmed on LTF",
        required: true,
        weight: 3,
      },
      {
        category: "LTF",
        order: 1,
        field: "fvg_present",
        operator: "is_true",
        value: true,
        humanText: "FVG present at CHoCH origin",
        required: true,
        weight: 2,
      },
      {
        category: "ENTRY",
        order: 0,
        field: "entry_type",
        operator: "in",
        value: ["fvg_fill", "ob_tap"],
        humanText: "Entry on FVG fill or OB tap",
        required: true,
        weight: 2,
      },
      {
        category: "SL",
        order: 0,
        field: "sl_method",
        operator: "equals",
        value: "swing",
        humanText: "SL beyond the swing that produced CHoCH",
        required: true,
        weight: 2,
      },
    ],
    defaultChecklist: [
      {
        order: 0,
        text: "HTF bias and CHoCH direction agree",
        type: "YES_NO",
        weight: 3,
        required: true,
        groupLabel: "Context",
      },
      {
        order: 1,
        text: "CHoCH visible on LTF",
        type: "YES_NO",
        weight: 3,
        required: true,
        groupLabel: "LTF",
      },
      {
        order: 2,
        text: "FVG or OB identified at entry",
        type: "YES_NO",
        weight: 2,
        required: true,
        groupLabel: "LTF",
      },
      {
        order: 3,
        text: "Risk:Reward ≥ 1:2",
        type: "YES_NO",
        weight: 2,
        required: true,
        groupLabel: "Risk",
      },
    ],
  },
  {
    id: "fvg-retest",
    name: "FVG Retest",
    category: "ICT",
    description:
      "Enter on a retest of a fair value gap created during an impulsive move, with HTF bias as a filter.",
    defaultRules: [
      {
        category: "HTF",
        order: 0,
        field: "htf_bias",
        operator: "in",
        value: ["BULLISH", "BEARISH"],
        humanText: "HTF bias aligned",
        required: true,
        weight: 3,
      },
      {
        category: "LTF",
        order: 0,
        field: "fvg_present",
        operator: "is_true",
        value: true,
        humanText: "Valid FVG on LTF",
        required: true,
        weight: 3,
      },
      {
        category: "ENTRY",
        order: 0,
        field: "entry_model",
        operator: "equals",
        value: "fvg_retest",
        humanText: "Entry on FVG retest, not break",
        required: true,
        weight: 3,
      },
      {
        category: "SL",
        order: 0,
        field: "sl_method",
        operator: "equals",
        value: "fvg_edge",
        humanText: "SL beyond the FVG edge",
        required: true,
        weight: 2,
      },
      {
        category: "TP",
        order: 0,
        field: "rr_target",
        operator: "gte",
        value: 2,
        humanText: "TP at least 2R",
        required: true,
        weight: 2,
      },
    ],
    defaultChecklist: [
      {
        order: 0,
        text: "HTF bias confirmed",
        type: "YES_NO",
        weight: 3,
        required: true,
        groupLabel: "Context",
      },
      {
        order: 1,
        text: "FVG cleanly formed (no overlap)",
        type: "YES_NO",
        weight: 2,
        required: true,
        groupLabel: "LTF",
      },
      {
        order: 2,
        text: "Entry trigger confidence (1-5)",
        type: "SCALE_1_5",
        weight: 2,
        required: true,
        groupLabel: "Trigger",
      },
      {
        order: 3,
        text: "SL outside FVG",
        type: "YES_NO",
        weight: 2,
        required: true,
        groupLabel: "Risk",
      },
    ],
  },
  {
    id: "ob-retest",
    name: "Order Block Retest",
    category: "ICT",
    description:
      "Trade a mitigation of a fresh order block after a displacement candle, ideally at a premium/discount zone.",
    defaultRules: [
      {
        category: "HTF",
        order: 0,
        field: "htf_bias",
        operator: "in",
        value: ["BULLISH", "BEARISH"],
        humanText: "HTF bias is directional",
        required: true,
        weight: 3,
      },
      {
        category: "LTF",
        order: 0,
        field: "ob_fresh",
        operator: "is_true",
        value: true,
        humanText: "Order block is fresh (unmitigated)",
        required: true,
        weight: 3,
      },
      {
        category: "ENTRY",
        order: 0,
        field: "entry_type",
        operator: "equals",
        value: "ob_tap",
        humanText: "Entry on OB tap with confirmation",
        required: true,
        weight: 2,
      },
      {
        category: "SL",
        order: 0,
        field: "sl_method",
        operator: "equals",
        value: "ob_extreme",
        humanText: "SL beyond OB extreme",
        required: true,
        weight: 2,
      },
    ],
    defaultChecklist: [
      {
        order: 0,
        text: "OB is unmitigated and clean",
        type: "YES_NO",
        weight: 3,
        required: true,
        groupLabel: "LTF",
      },
      {
        order: 1,
        text: "HTF bias aligns",
        type: "YES_NO",
        weight: 3,
        required: true,
        groupLabel: "Context",
      },
      {
        order: 2,
        text: "Stop placement visible",
        type: "YES_NO",
        weight: 2,
        required: true,
        groupLabel: "Risk",
      },
    ],
  },
  {
    id: "london-killzone",
    name: "London Killzone Sweep",
    category: "Session",
    description:
      "Fade the London session opening sweep of the Asian high/low with displacement into a CHoCH.",
    defaultRules: [
      {
        category: "CONTEXT",
        order: 0,
        field: "session",
        operator: "equals",
        value: "LONDON",
        humanText: "Trade is during London session",
        required: true,
        weight: 2,
      },
      {
        category: "LTF",
        order: 0,
        field: "liquidity_swept",
        operator: "is_true",
        value: true,
        humanText: "Asian high or low was swept",
        required: true,
        weight: 3,
      },
      {
        category: "LTF",
        order: 1,
        field: "choch_confirmed",
        operator: "is_true",
        value: true,
        humanText: "CHoCH confirmed post-sweep",
        required: true,
        weight: 3,
      },
      {
        category: "ENTRY",
        order: 0,
        field: "entry_type",
        operator: "equals",
        value: "choch_continuation",
        humanText: "Enter on CHoCH continuation",
        required: true,
        weight: 2,
      },
    ],
    defaultChecklist: [
      {
        order: 0,
        text: "Asian range identified and sweep occurred",
        type: "YES_NO",
        weight: 3,
        required: true,
        groupLabel: "Context",
      },
      {
        order: 1,
        text: "Displacement + CHoCH visible",
        type: "YES_NO",
        weight: 3,
        required: true,
        groupLabel: "LTF",
      },
      {
        order: 2,
        text: "Time of day within killzone",
        type: "YES_NO",
        weight: 2,
        required: true,
        groupLabel: "Context",
      },
      {
        order: 3,
        text: "R:R ≥ 1:2",
        type: "YES_NO",
        weight: 2,
        required: true,
        groupLabel: "Risk",
      },
    ],
  },
  {
    id: "ny-open",
    name: "NY Open Reversal",
    category: "Session",
    description:
      "Trade the reversal that often prints in the first 30 minutes of the NYSE open against the prevailing 1H bias.",
    defaultRules: [
      {
        category: "CONTEXT",
        order: 0,
        field: "session",
        operator: "equals",
        value: "NY",
        humanText: "Trade is in first 30 minutes of NY open",
        required: true,
        weight: 2,
      },
      {
        category: "LTF",
        order: 0,
        field: "choch_confirmed",
        operator: "is_true",
        value: true,
        humanText: "CHoCH on 5m chart against HTF bias",
        required: true,
        weight: 3,
      },
      {
        category: "ENTRY",
        order: 0,
        field: "entry_type",
        operator: "equals",
        value: "choch_continuation",
        humanText: "Enter on CHoCH in direction of reversal",
        required: true,
        weight: 2,
      },
    ],
    defaultChecklist: [
      {
        order: 0,
        text: "Pre-market range identified",
        type: "YES_NO",
        weight: 2,
        required: true,
        groupLabel: "Context",
      },
      {
        order: 1,
        text: "5m CHoCH printed",
        type: "YES_NO",
        weight: 3,
        required: true,
        groupLabel: "LTF",
      },
      {
        order: 2,
        text: "Stop defined, R:R ≥ 1:2",
        type: "YES_NO",
        weight: 2,
        required: true,
        groupLabel: "Risk",
      },
    ],
  },
  {
    id: "asian-range",
    name: "Asian Range Breakout",
    category: "Session",
    description:
      "Trade the breakout of the Asian range during the London open with displacement.",
    defaultRules: [
      {
        category: "CONTEXT",
        order: 0,
        field: "session",
        operator: "in",
        value: ["LONDON", "OVERLAP"],
        humanText: "Trade during London or overlap",
        required: true,
        weight: 2,
      },
      {
        category: "LTF",
        order: 0,
        field: "range_break",
        operator: "is_true",
        value: true,
        humanText: "Asian range high/low is broken with displacement",
        required: true,
        weight: 3,
      },
      {
        category: "ENTRY",
        order: 0,
        field: "entry_type",
        operator: "equals",
        value: "range_break",
        humanText: "Enter on range break + retest",
        required: true,
        weight: 2,
      },
    ],
    defaultChecklist: [
      {
        order: 0,
        text: "Asian range high and low marked",
        type: "YES_NO",
        weight: 2,
        required: true,
        groupLabel: "Context",
      },
      {
        order: 1,
        text: "Displacement candle breaks range",
        type: "YES_NO",
        weight: 3,
        required: true,
        groupLabel: "LTF",
      },
      {
        order: 2,
        text: "Retest of broken edge",
        type: "YES_NO",
        weight: 2,
        required: true,
        groupLabel: "Entry",
      },
    ],
  },
  {
    id: "sd-flip",
    name: "Supply & Demand Flip",
    category: "Wyckoff",
    description:
      "Trade a flip of supply to demand (or vice versa) at a previously tested zone.",
    defaultRules: [
      {
        category: "LTF",
        order: 0,
        field: "zone_origin",
        operator: "is_true",
        value: true,
        humanText: "Fresh supply or demand zone identified",
        required: true,
        weight: 3,
      },
      {
        category: "LTF",
        order: 1,
        field: "zone_test_count",
        operator: "lte",
        value: 2,
        humanText: "Zone has been tested 2 times or fewer",
        required: true,
        weight: 2,
      },
      {
        category: "ENTRY",
        order: 0,
        field: "entry_type",
        operator: "equals",
        value: "zone_tap",
        humanText: "Enter on zone tap with rejection",
        required: true,
        weight: 2,
      },
    ],
    defaultChecklist: [
      {
        order: 0,
        text: "Zone is clean and identifiable",
        type: "YES_NO",
        weight: 3,
        required: true,
        groupLabel: "LTF",
      },
      {
        order: 1,
        text: "Zone is being flipped (S→D or D→S)",
        type: "YES_NO",
        weight: 2,
        required: true,
        groupLabel: "LTF",
      },
      {
        order: 2,
        text: "R:R ≥ 1:2",
        type: "YES_NO",
        weight: 2,
        required: true,
        groupLabel: "Risk",
      },
    ],
  },
];

export function getTemplateById(id: string): SetupTemplate | null {
  return SETUP_TEMPLATES.find((t) => t.id === id) ?? null;
}

export function listTemplates(): SetupTemplate[] {
  return [...SETUP_TEMPLATES];
}

export function listTemplatesByCategory(): Record<string, SetupTemplate[]> {
  const grouped: Record<string, SetupTemplate[]> = {};
  for (const t of SETUP_TEMPLATES) {
    const arr = grouped[t.category] ?? [];
    arr.push(t);
    grouped[t.category] = arr;
  }
  return grouped;
}
