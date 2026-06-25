"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, TrendingUp } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { SetupAdherenceRing } from "@/components/playbook/setup-adherence-ring";
import {
  evaluateChecklist,
  type ChecklistItemLike,
  type ChecklistResponses,
} from "@/lib/playbook/checklist";

interface ChecklistEvaluatorProps {
  items: ChecklistItemLike[];
  responses: ChecklistResponses;
  className?: string;
}

export function ChecklistEvaluator({
  items,
  responses,
  className,
}: ChecklistEvaluatorProps) {
  const evaluation = React.useMemo(
    () => evaluateChecklist({ items, responses }),
    [items, responses]
  );

  const totalItems = items.length;
  const answered = evaluation.breakdown.filter(
    (b) =>
      b.response !== false &&
      b.response !== 0 &&
      b.response !== "" &&
      b.response !== undefined
  ).length;

  return (
    <div className={className}>
      <Card variant="glass">
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            <SetupAdherenceRing
              score={evaluation.score}
              size={84}
              strokeWidth={7}
              label="Live"
            />
            <div className="flex-1">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {answered}/{totalItems} addressed
                </span>
                <span>
                  {evaluation.passedWeight}/{evaluation.totalWeight} weighted
                </span>
              </div>
              <Progress
                value={evaluation.totalWeight > 0
                  ? (evaluation.passedWeight / evaluation.totalWeight) * 100
                  : 0}
                size="sm"
                variant="gradient"
                className="mt-2"
              />
              {evaluation.requiredPassed ? (
                <p className="mt-2 inline-flex items-center gap-1 text-xs text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" /> All required items
                  satisfied
                </p>
              ) : (
                <p className="mt-2 inline-flex items-center gap-1 text-xs text-warning">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {evaluation.violations.length} required item
                  {evaluation.violations.length === 1 ? "" : "s"} pending
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
      {evaluation.violations.length > 0 ? (
        <Alert variant="warning" className="mt-3">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Open violations</AlertTitle>
          <AlertDescription>
            <ul className="mt-1 space-y-0.5 text-xs">
              {evaluation.violations.map((v) => (
                <li key={v.itemId}>
                  {v.text} — {v.reason}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : (
        <Alert variant="success" className="mt-3">
          <TrendingUp className="h-4 w-4" />
          <AlertTitle>Ready to enter</AlertTitle>
          <AlertDescription>
            All required items pass. Process quality is the edge — losing on
            this trade is still a win for the system.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}


