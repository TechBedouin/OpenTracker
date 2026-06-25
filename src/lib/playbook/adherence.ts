import {
  evaluateChecklist,
  type AdherenceResult,
  type ChecklistItemLike,
  type ChecklistResponses,
} from "@/lib/playbook/checklist";

export type AdherenceInputItem = ChecklistItemLike;

export interface CalculateAdherenceInput {
  items: AdherenceInputItem[];
  responses: ChecklistResponses;
}

export type { AdherenceResult } from "@/lib/playbook/checklist";

export function calculateAdherence(
  input: CalculateAdherenceInput
): AdherenceResult {
  return evaluateChecklist(input);
}

export function adherenceColor(
  score: number
): "success" | "warning" | "destructive" | "muted" {
  if (score >= 80) return "success";
  if (score >= 60) return "warning";
  if (score > 0) return "destructive";
  return "muted";
}

export function formatAdherenceRingValue(score: number): string {
  return `${Math.max(0, Math.min(100, score))}%`;
}

export const ADHERENCE_QUALIFYING_THRESHOLD = 80;
