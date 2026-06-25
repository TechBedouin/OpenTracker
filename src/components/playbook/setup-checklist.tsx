"use client";

import * as React from "react";
import { CheckCircle2, Circle, Info, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { SetupAdherenceRing } from "@/components/playbook/setup-adherence-ring";
import {
  evaluateChecklist,
  type ChecklistItemLike,
  type ChecklistResponseValue,
  type ChecklistResponses,
} from "@/lib/playbook/checklist";

interface SetupChecklistProps {
  items: ChecklistItemLike[];
  initialResponses?: ChecklistResponses;
  onChange?: (state: {
    responses: ChecklistResponses;
    score: number;
    requiredPassed: boolean;
  }) => void;
  className?: string;
  readOnly?: boolean;
  showLiveScore?: boolean;
}

export function SetupChecklist({
  items,
  initialResponses,
  onChange,
  className,
  readOnly = false,
  showLiveScore = true,
}: SetupChecklistProps) {
  const [responses, setResponses] = React.useState<ChecklistResponses>(() => {
    if (initialResponses) return { ...initialResponses };
    const defaults: ChecklistResponses = {};
    for (const item of items) {
      if (item.type === "YES_NO") defaults[item.id] = false;
      else if (item.type === "SCALE_1_5") defaults[item.id] = 0;
      else defaults[item.id] = "";
    }
    return defaults;
  });

  const evaluation = React.useMemo(
    () => evaluateChecklist({ items, responses }),
    [items, responses]
  );

  React.useEffect(() => {
    onChange?.({
      responses,
      score: evaluation.score,
      requiredPassed: evaluation.requiredPassed,
    });
  }, [responses, evaluation.score, evaluation.requiredPassed, onChange]);

  function setResponse(id: string, value: ChecklistResponseValue) {
    setResponses((prev) => ({ ...prev, [id]: value }));
  }

  const grouped = React.useMemo(() => {
    const map = new Map<string, ChecklistItemLike[]>();
    for (const item of items) {
      const key = item.groupLabel ?? "Checklist";
      const arr = map.get(key) ?? [];
      arr.push(item);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [items]);

  if (items.length === 0) {
    return (
      <Card variant="glass" className={className}>
        <CardContent className="flex flex-col items-center gap-2 p-6 text-center text-sm text-muted-foreground">
          <Info className="h-4 w-4" />
          No checklist items defined for this setup.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className={cn("space-y-4", className)}>
      {showLiveScore ? (
        <Card variant="glass">
          <CardContent className="flex items-center gap-4 p-4">
            <SetupAdherenceRing
              score={evaluation.score}
              size={72}
              strokeWidth={6}
              label="Adherence"
            />
            <div className="flex-1">
              <p className="text-sm font-semibold text-foreground">
                {evaluation.requiredPassed
                  ? "All required items addressed"
                  : `${evaluation.violations.length} violation${evaluation.violations.length === 1 ? "" : "s"} of required items`}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {evaluation.passedWeight} of {evaluation.totalWeight} weighted
                items passed.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {Array.from(
                  new Set(items.map((i) => i.groupLabel ?? "Checklist"))
                ).map((label) => (
                  <Badge key={label} variant="glass" size="sm">
                    {label}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {grouped.map(([label, groupItems]) => (
        <Card key={label} variant="glass">
          <CardContent className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                {label}
              </h3>
              <Badge variant="glass" size="sm">
                {groupItems.length} item{groupItems.length === 1 ? "" : "s"}
              </Badge>
            </div>
            <ul className="space-y-2">
              {groupItems.map((item) => {
                const response = responses[item.id];
                const isPassed = evaluation.breakdown.find(
                  (b) => b.itemId === item.id
                )?.passed;
                return (
                  <li
                    key={item.id}
                    className={cn(
                      "rounded-lg border p-3 transition-colors",
                      isPassed
                        ? "border-success/30 bg-success/5"
                        : item.required
                          ? "border-warning/20 bg-zinc-950/40"
                          : "border-white/[0.04] bg-zinc-950/40"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      {item.type === "YES_NO" ? (
                        <Checkbox
                          checked={Boolean(response)}
                          disabled={readOnly}
                          onCheckedChange={(value) =>
                            setResponse(item.id, value === true)
                          }
                          aria-label={item.text}
                        />
                      ) : (
                        <Circle
                          className={cn(
                            "mt-0.5 h-4 w-4",
                            isPassed ? "text-success" : "text-muted-foreground"
                          )}
                        />
                      )}
                      <div className="flex-1 space-y-2">
                        <p
                          className={cn(
                            "text-sm font-medium",
                            isPassed ? "text-foreground" : "text-foreground/90"
                          )}
                        >
                          {item.text}
                          {item.required ? (
                            <span className="ml-1 text-[10px] uppercase tracking-wider text-warning">
                              required
                            </span>
                          ) : null}
                        </p>
                        {item.type === "SCALE_1_5" ? (
                          <ScaleControl
                            value={typeof response === "number" ? response : 0}
                            onChange={(value) => setResponse(item.id, value)}
                            disabled={readOnly}
                          />
                        ) : null}
                        {item.type === "NOTE" ? (
                          <Textarea
                            value={typeof response === "string" ? response : ""}
                            disabled={readOnly}
                            onChange={(event) =>
                              setResponse(item.id, event.target.value)
                            }
                            placeholder="Notes…"
                            className="min-h-[64px]"
                          />
                        ) : null}
                      </div>
                      <Badge variant="glass" size="sm">
                        w{item.weight}
                      </Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      ))}

      {evaluation.violations.length > 0 ? (
        <Card variant="glass">
          <CardContent className="space-y-2 p-4">
            <div className="flex items-center gap-2">
              <X className="h-4 w-4 text-destructive" />
              <p className="text-sm font-semibold text-foreground">
                Violations ({evaluation.violations.length})
              </p>
            </div>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {evaluation.violations.map((v) => (
                <li key={v.itemId} className="flex items-center gap-2">
                  <span className="h-1 w-1 rounded-full bg-destructive" />
                  {v.text} — {v.reason}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : (
        <Card variant="glass">
          <CardContent className="flex items-center gap-2 p-3 text-xs text-success">
            <CheckCircle2 className="h-4 w-4" />
            All required items addressed. Process quality is the only edge.
          </CardContent>
        </Card>
      )}

      {readOnly ? null : (
        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              const reset: ChecklistResponses = {};
              for (const item of items) {
                if (item.type === "YES_NO") reset[item.id] = false;
                else if (item.type === "SCALE_1_5") reset[item.id] = 0;
                else reset[item.id] = "";
              }
              setResponses(reset);
            }}
          >
            Reset
          </Button>
        </div>
      )}
      <p className="sr-only">
        {evaluation.score}% adherence ({evaluation.passedWeight}/
        {evaluation.totalWeight} weighted)
      </p>
      <Input type="hidden" aria-hidden value={evaluation.score} readOnly />
    </div>
  );
}

function ScaleControl({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const ticks = [1, 2, 3, 4, 5];
  return (
    <div className="flex items-center gap-3">
      <Slider
        value={[value]}
        min={0}
        max={5}
        step={1}
        onValueChange={(values) => {
          const next = values[0] ?? 0;
          onChange(next);
        }}
        disabled={disabled}
        className="max-w-[200px]"
      />
      <div className="flex items-center gap-1">
        {ticks.map((tick) => (
          <button
            key={tick}
            type="button"
            disabled={disabled}
            onClick={() => onChange(tick)}
            className={cn(
              "h-6 w-6 rounded-md border text-[10px] font-medium",
              value === tick
                ? "border-primary/40 bg-primary/15 text-primary"
                : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"
            )}
          >
            {tick}
          </button>
        ))}
      </div>
    </div>
  );
}


