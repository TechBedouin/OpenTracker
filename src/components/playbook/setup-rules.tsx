"use client";

import * as React from "react";
import { Check, CircleDashed } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  RULE_CATEGORY_LABELS,
  type ruleCategoryEnum,
} from "@/lib/validators/playbook";
import type { z } from "zod";

type RuleCategory = z.infer<typeof ruleCategoryEnum>;

export interface SetupRuleView {
  id: string;
  category: RuleCategory;
  order: number;
  field: string;
  operator: string;
  value: unknown;
  humanText: string;
  required: boolean;
  weight: number;
}

interface SetupRulesProps {
  rules: SetupRuleView[];
  className?: string;
}

const CATEGORY_ORDER: RuleCategory[] = [
  "HTF",
  "LTF",
  "ENTRY",
  "SL",
  "TP",
  "CONTEXT",
];

function describeValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return JSON.stringify(value);
}

export function SetupRules({ rules, className }: SetupRulesProps) {
  if (rules.length === 0) {
    return (
      <Card variant="glass" className={className}>
        <CardContent className="p-6 text-center text-sm text-muted-foreground">
          No rules documented yet. Add rules in the HTF, LTF, Entry, SL, and TP
          steps.
        </CardContent>
      </Card>
    );
  }
  const grouped = CATEGORY_ORDER.map((cat) => ({
    cat,
    items: rules
      .filter((r) => r.category === cat)
      .sort((a, b) => a.order - b.order),
  })).filter((g) => g.items.length > 0);

  return (
    <div className={cn("space-y-4", className)}>
      {grouped.map(({ cat, items }) => (
        <Card key={cat} variant="glass">
          <CardContent className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                {RULE_CATEGORY_LABELS[cat]}
              </h3>
              <Badge variant="glass" size="sm">
                {items.length} rule{items.length === 1 ? "" : "s"}
              </Badge>
            </div>
            <ul className="space-y-2">
              {items.map((rule) => (
                <li
                  key={rule.id}
                  className="flex items-start gap-3 rounded-lg border border-white/[0.04] bg-zinc-950/40 p-3"
                >
                  <div className="mt-0.5">
                    {rule.required ? (
                      <Check
                        className="h-4 w-4 text-primary"
                        aria-label="Required"
                      />
                    ) : (
                      <CircleDashed
                        className="h-4 w-4 text-muted-foreground"
                        aria-label="Optional"
                      />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground">
                      {rule.humanText}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      <code className="rounded bg-white/[0.04] px-1 py-0.5 font-mono text-[10px]">
                        {rule.field} {rule.operator}{" "}
                        {describeValue(rule.value)}
                      </code>
                    </p>
                  </div>
                  <Badge variant="glass" size="sm">
                    w{rule.weight}
                  </Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
