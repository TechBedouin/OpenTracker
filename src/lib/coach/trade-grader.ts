import { Decimal } from "decimal.js";

export interface GradeCheckIn {
  mood: number | null;
  energy: number | null;
  fomo: boolean;
  hesitation: boolean;
  dqs: number | null;
  gutFeel: number | null;
  confidence: number | null;
}

export interface GradeTrade {
  id: string;
  pair: string;
  direction: string;
  setupId: string | null;
  setupName?: string;
  riskPct: number;
  rrPlanned: number | null;
  pnlR: number | null;
  confidenceEntry: number;
  emotionEntry: string | null;
  preFlightPassed: boolean;
  htfBias: string | null;
  whyITookThis: string | null;
  session: string | null;
  entryTime: Date | string;
}

export interface GradeDeduction {
  axis: "Plan" | "R:R" | "Emotion" | "Execution";
  points: number;
  reason: string;
  citation: string;
}

export interface GradeStrength {
  description: string;
  citation: string;
}

export interface GradeResult {
  overall: number;
  plan: number;
  rr: number;
  emotion: number;
  execution: number;
  rationale: string;
  deductions: GradeDeduction[];
  strengths: GradeStrength[];
  letter: "A_PLUS" | "A" | "B" | "C" | "D" | "F";
}

export function gradeTrade(input: {
  trade: GradeTrade;
  checkIns: { pre?: GradeCheckIn | null; post?: GradeCheckIn | null };
  setupName?: string;
  setupRuleTexts?: string[];
}): GradeResult {
  const { trade, checkIns } = input;
  const pre = checkIns.pre;
  const deductions: GradeDeduction[] = [];
  const strengths: GradeStrength[] = [];

  let plan = 25;
  let rr = 25;
  let emotion = 25;
  let execution = 25;

  if (!trade.setupId) {
    plan -= 15;
    deductions.push({
      axis: "Plan",
      points: -15,
      reason: "No documented setup referenced",
      citation: "Setup field is null. This trade was ad-hoc.",
    });
  } else if (input.setupName) {
    plan -= 0;
    strengths.push({
      description: `Setup referenced: ${input.setupName}`,
      citation: `Trade tied to setup ${input.setupName}.`,
    });
  }

  if (!trade.whyITookThis || trade.whyITookThis.length < 50) {
    plan -= 8;
    deductions.push({
      axis: "Plan",
      points: -8,
      reason: "Why-I-took-this is thin",
      citation: `Why is ${trade.whyITookThis?.length ?? 0} chars. Rule: ≥50.`,
    });
  } else if (trade.whyITookThis.length > 200) {
    strengths.push({
      description: "Detailed thesis",
      citation: `Why is ${trade.whyITookThis.length} chars — well-articulated.`,
    });
  }

  if (trade.htfBias) {
    strengths.push({
      description: `HTF bias declared: ${trade.htfBias}`,
      citation: "Bias logged before entry.",
    });
  } else {
    plan -= 5;
    deductions.push({
      axis: "Plan",
      points: -5,
      reason: "No HTF bias logged",
      citation: "HTF bias is null.",
    });
  }

  if (trade.rrPlanned === null) {
    rr -= 12;
    deductions.push({
      axis: "R:R",
      points: -12,
      reason: "No planned R:R",
      citation: "Take profit not set; R:R undefined.",
    });
  } else if (trade.rrPlanned < 1.5) {
    rr -= 12;
    deductions.push({
      axis: "R:R",
      points: -12,
      reason: `Planned R:R too low`,
      citation: `Planned R:R is ${trade.rrPlanned.toFixed(2)}. Target: ≥1.5.`,
    });
  } else if (trade.rrPlanned < 2) {
    rr -= 6;
    deductions.push({
      axis: "R:R",
      points: -6,
      reason: `Planned R:R below 2:1`,
      citation: `Planned R:R is ${trade.rrPlanned.toFixed(2)}. Target: ≥2.`,
    });
  } else {
    strengths.push({
      description: `Healthy planned R:R ${trade.rrPlanned.toFixed(2)}`,
      citation: "R:R ≥2:1 — well-defined reward.",
    });
  }

  if (pre) {
    if (pre.mood !== null && pre.mood < 5) {
      const deduction = (5 - pre.mood) * 2;
      emotion -= deduction;
      deductions.push({
        axis: "Emotion",
        points: -deduction,
        reason: "Low pre-flight mood",
        citation: `Pre-trade mood: ${pre.mood}/10.`,
      });
    } else if (pre.mood !== null && pre.mood >= 7) {
      strengths.push({
        description: "Calm pre-flight state",
        citation: `Pre-trade mood: ${pre.mood}/10.`,
      });
    }

    if (pre.fomo) {
      emotion -= 8;
      deductions.push({
        axis: "Emotion",
        points: -8,
        reason: "FOMO toggle was on",
        citation: "Pre-flight FOMO: true.",
      });
    }

    if (pre.hesitation) {
      emotion -= 4;
      deductions.push({
        axis: "Emotion",
        points: -4,
        reason: "Hesitation noted but proceeded",
        citation: "Pre-flight hesitation: true.",
      });
    }

    if (pre.dqs !== null && pre.dqs < 50) {
      const deduction = Math.floor((50 - pre.dqs) / 5);
      emotion -= deduction;
      deductions.push({
        axis: "Emotion",
        points: -deduction,
        reason: "Low DQS",
        citation: `Pre-flight DQS: ${pre.dqs}/100.`,
      });
    }
  } else {
    emotion -= 3;
    deductions.push({
      axis: "Emotion",
      points: -3,
      reason: "No pre-flight check-in",
      citation: "Pre-trade check-in missing. No mood/gut data.",
    });
  }

  if (trade.riskPct > 3) {
    execution -= 12;
    deductions.push({
      axis: "Execution",
      points: -12,
      reason: "Risk over 3%",
      citation: `Risk: ${trade.riskPct.toFixed(2)}%. Cap: 3%.`,
    });
  } else if (trade.riskPct > 2) {
    execution -= 5;
    deductions.push({
      axis: "Execution",
      points: -5,
      reason: "Risk between 2-3%",
      citation: `Risk: ${trade.riskPct.toFixed(2)}%. Default cap: 2%.`,
    });
  } else {
    strengths.push({
      description: "Risk within cap",
      citation: `Risk: ${trade.riskPct.toFixed(2)}%. Within 2% default.`,
    });
  }

  if (!trade.preFlightPassed) {
    execution -= 8;
    deductions.push({
      axis: "Execution",
      points: -8,
      reason: "Pre-flight not passed",
      citation: "preFlightPassed: false. Checklist skipped or failed.",
    });
  }

  if (trade.confidenceEntry <= 3) {
    execution -= 3;
    deductions.push({
      axis: "Execution",
      points: -3,
      reason: "Low entry confidence",
      citation: `Entry confidence: ${trade.confidenceEntry}/10.`,
    });
  }

  if (trade.emotionEntry && ["FOMO", "REVENGE", "ANXIOUS"].includes(trade.emotionEntry)) {
    emotion -= 4;
    deductions.push({
      axis: "Emotion",
      points: -4,
      reason: `Emotion on entry: ${trade.emotionEntry}`,
      citation: `emotionEntry: ${trade.emotionEntry}.`,
    });
  }

  plan = Math.max(0, plan);
  rr = Math.max(0, rr);
  emotion = Math.max(0, emotion);
  execution = Math.max(0, execution);

  const overall = plan + rr + emotion + execution;

  const letter: GradeResult["letter"] =
    overall >= 90
      ? "A_PLUS"
      : overall >= 80
        ? "A"
        : overall >= 65
          ? "B"
          : overall >= 50
            ? "C"
            : overall >= 35
              ? "D"
              : "F";

  const citedCount = deductions.length;
  const rationale = `Trade ${trade.direction} ${trade.pair} graded ${overall}/100 (${letter}). ${citedCount} citation${citedCount === 1 ? "" : "s"} tied to deductions. Process result, not outcome.`;

  return {
    overall,
    plan,
    rr,
    emotion,
    execution,
    rationale,
    deductions,
    strengths,
    letter,
  };
}

export function compactTrade(t: GradeTrade): string {
  const r = t.pnlR !== null ? `${t.pnlR >= 0 ? "+" : ""}${t.pnlR.toFixed(2)}R` : "open";
  return `${t.pair} ${t.direction} ${r} (conf ${t.confidenceEntry}, risk ${t.riskPct.toFixed(2)}%)`;
}

export function toGradeDecimal(value: { toString(): string } | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const d = new Decimal(value.toString());
  return d.toNumber();
}
