"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Activity, ArrowUpRight, TrendingDown } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { driftColor, driftLabel, type DriftState } from "@/lib/playbook/drift";

export interface DriftFlag {
  setupId: string;
  name: string;
  market: string;
  driftState: DriftState;
  confidence: number;
  message: string;
}

interface DecayWarningProps {
  flags: DriftFlag[];
  className?: string;
}

export function DecayWarning({ flags, className }: DecayWarningProps) {
  if (flags.length === 0) {
    return (
      <Card variant="glass" className={className}>
        <CardContent className="flex flex-col items-center gap-2 p-6 text-center text-sm text-muted-foreground">
          <Activity className="h-5 w-5 text-success" />
          <p className="text-foreground">No drift detected.</p>
          <p className="text-xs">
            All active setups are within statistical baseline. Keep going.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className={cn("space-y-2", className)}>
      {flags.map((flag) => {
        const stateColor = driftColor(flag.driftState);
        return (
          <Card
            key={flag.setupId}
            variant="glass"
            className={cn(
              "border-l-2",
              stateColor === "destructive"
                ? "border-l-destructive"
                : stateColor === "warning"
                  ? "border-l-warning"
                  : "border-l-success"
            )}
          >
            <CardContent className="flex items-center justify-between gap-3 p-3">
              <div className="flex items-start gap-3">
                {stateColor === "destructive" ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 text-destructive" />
                ) : (
                  <TrendingDown className="mt-0.5 h-4 w-4 text-warning" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {flag.name}
                    </p>
                    <Badge
                      variant={
                        flag.driftState === "BROKEN" ? "destructive" : "warning"
                      }
                      size="sm"
                    >
                      {driftLabel(flag.driftState)}
                    </Badge>
                    <Badge variant="glass" size="sm">
                      {flag.market}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {flag.message}
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                    Confidence {(flag.confidence * 100).toFixed(0)}%
                  </p>
                </div>
              </div>
              <Button asChild size="sm" variant="ghost">
                <Link href={`/playbook/${flag.setupId}`}>
                  Review <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
