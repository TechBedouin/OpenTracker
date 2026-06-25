import { z } from "zod";

import type {
  checklistInputSchema,
  ruleInputSchema,
} from "@/lib/validators/playbook";

export const checklistItemSchema = z.object({
  id: z.string(),
  setupId: z.string(),
  order: z.number().int(),
  text: z.string(),
  type: z.enum(["YES_NO", "SCALE_1_5", "NOTE"]),
  weight: z.number().int(),
  required: z.boolean(),
  groupLabel: z.string().nullable().optional(),
  versionId: z.string().nullable().optional(),
});

export const ruleSchema = z.object({
  id: z.string(),
  setupId: z.string(),
  category: z.enum(["HTF", "LTF", "ENTRY", "SL", "TP", "CONTEXT"]),
  order: z.number().int(),
  field: z.string(),
  operator: z.string(),
  value: z.unknown(),
  humanText: z.string(),
  required: z.boolean(),
  weight: z.number().int(),
  versionId: z.string().nullable().optional(),
});

export type ChecklistItemLike = z.infer<typeof checklistItemSchema>;
export type RuleLike = z.infer<typeof ruleSchema>;

export type ChecklistResponseValue = boolean | number | string;

export type ChecklistResponses = Record<string, ChecklistResponseValue>;

export interface AdherenceBreakdownItem {
  itemId: string;
  text: string;
  type: "YES_NO" | "SCALE_1_5" | "NOTE";
  required: boolean;
  weight: number;
  passed: boolean;
  groupLabel: string | null;
  response: ChecklistResponseValue | undefined;
  reason: string | null;
}

export interface AdherenceResult {
  score: number;
  totalWeight: number;
  passedWeight: number;
  requiredPassed: boolean;
  breakdown: AdherenceBreakdownItem[];
  violations: { itemId: string; text: string; weight: number; reason: string }[];
}

const PASS_SCALE_THRESHOLD = 4;

function evaluateYesNo(
  response: ChecklistResponseValue | undefined
): { passed: boolean; reason: string | null } {
  if (response === true) return { passed: true, reason: null };
  if (response === false) {
    return { passed: false, reason: "Marked as not satisfied" };
  }
  return { passed: false, reason: "Not addressed" };
}

function evaluateScale(
  response: ChecklistResponseValue | undefined
): { passed: boolean; reason: string | null } {
  if (typeof response !== "number" || Number.isNaN(response)) {
    return { passed: false, reason: "Confidence not scored" };
  }
  if (response >= PASS_SCALE_THRESHOLD) {
    return { passed: true, reason: null };
  }
  return {
    passed: false,
    reason: `Confidence ${response}/${PASS_SCALE_THRESHOLD}+ required`,
  };
}

function evaluateNote(
  response: ChecklistResponseValue | undefined
): { passed: boolean; reason: string | null } {
  if (typeof response !== "string" || response.trim().length === 0) {
    return { passed: false, reason: "Note required" };
  }
  return { passed: true, reason: null };
}

export function evaluateChecklist(input: {
  items: ChecklistItemLike[];
  responses: ChecklistResponses;
}): AdherenceResult {
  const breakdown: AdherenceBreakdownItem[] = [];
  const violations: AdherenceResult["violations"] = [];
  let totalWeight = 0;
  let passedWeight = 0;
  let requiredAllPassed = true;

  for (const item of input.items) {
    const response = input.responses[item.id];
    totalWeight += item.weight;

    let outcome: { passed: boolean; reason: string | null };
    if (item.type === "YES_NO") {
      outcome = evaluateYesNo(response);
    } else if (item.type === "SCALE_1_5") {
      outcome = evaluateScale(response);
    } else {
      outcome = evaluateNote(response);
    }

    if (outcome.passed) {
      passedWeight += item.weight;
    } else if (item.required) {
      requiredAllPassed = false;
    }

    if (!outcome.passed && outcome.reason) {
      violations.push({
        itemId: item.id,
        text: item.text,
        weight: item.weight,
        reason: outcome.reason,
      });
    }

    breakdown.push({
      itemId: item.id,
      text: item.text,
      type: item.type,
      required: item.required,
      weight: item.weight,
      passed: outcome.passed,
      groupLabel: item.groupLabel ?? null,
      response,
      reason: outcome.reason,
    });
  }

  const score =
    totalWeight === 0 ? 0 : Math.round((passedWeight / totalWeight) * 100);

  return {
    score,
    totalWeight,
    passedWeight,
    requiredPassed: requiredAllPassed,
    breakdown,
    violations,
  };
}

export function adherenceBand(score: number): {
  label: string;
  variant: "success" | "warning" | "destructive" | "muted";
} {
  if (score >= 80) return { label: "Disciplined", variant: "success" };
  if (score >= 60) return { label: "Lapses", variant: "warning" };
  if (score > 0) return { label: "Breaking rules", variant: "destructive" };
  return { label: "No rules met", variant: "muted" };
}

export function isAdherenceQualified(score: number, threshold = 80): boolean {
  return score >= threshold;
}

export function getChecklistDefaults(
  items: Pick<
    z.infer<typeof checklistInputSchema>,
    "type" | "weight" | "required" | "text"
  >[]
): ChecklistResponses {
  const defaults: ChecklistResponses = {};
  for (const item of items) {
    if (item.type === "YES_NO") defaults[`new-${item.text}`] = false;
    else if (item.type === "SCALE_1_5") defaults[`new-${item.text}`] = 0;
    else defaults[`new-${item.text}`] = "";
  }
  return defaults;
}

export function getRuleWeightDefaults(
  rules: Pick<z.infer<typeof ruleInputSchema>, "category" | "weight">[]
): number {
  let sum = 0;
  for (const r of rules) sum += r.weight;
  return sum;
}
