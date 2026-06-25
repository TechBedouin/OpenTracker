"use client";

import * as React from "react";
import { Flame, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface AdherenceStreakProps {
  currentStreak: number;
  longestStreak: number;
  qualifiedDays: number;
  className?: string;
}

export function AdherenceStreak({
  currentStreak,
  longestStreak,
  qualifiedDays,
  className,
}: AdherenceStreakProps) {
  return (
    <Card variant="glass" className={className}>
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "flex h-12 w-12 items-center justify-center rounded-xl",
              currentStreak > 0
                ? "bg-success/15 text-success"
                : "bg-zinc-800/50 text-muted-foreground"
            )}
          >
            <Flame className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <div className="flex items-baseline gap-2">
              <p className="text-2xl font-semibold tracking-tight">
                {currentStreak}
              </p>
              <span className="text-xs text-muted-foreground">
                day{currentStreak === 1 ? "" : "s"}
              </span>
              {currentStreak > 0 ? (
                <Badge variant="success" size="sm">
                  Active
                </Badge>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">
              Discipline streak · longest ever {longestStreak}
            </p>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-md border border-white/[0.05] bg-zinc-950/40 p-2 text-xs text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          <span>
            {qualifiedDays} qualifying day{qualifiedDays === 1 ? "" : "s"} of
            ≥80% adherence.
          </span>
        </div>
      </CardContent>
    </Card>
  );
}


