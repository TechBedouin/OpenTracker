import Link from "next/link";
import { ArrowRight, BarChart3, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface AnalyticsEmptyProps {
  hasFilters: boolean;
}

export function AnalyticsEmpty({ hasFilters }: AnalyticsEmptyProps) {
  return (
    <Card variant="glass" className="border-dashed">
      <CardContent className="flex flex-col items-center justify-center gap-4 py-16 text-center">
        <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary">
          <BarChart3 className="h-6 w-6" aria-hidden />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-lg font-semibold text-foreground">
            {hasFilters
              ? "No trades match these filters"
              : "Performance Lab is waiting on data"}
          </h3>
          <p className="max-w-md text-sm text-muted-foreground">
            {hasFilters
              ? "Try widening the date range or clearing pair/session filters."
              : "Log at least 5 trades and Performance Lab will surface the truth: equity curve, behavior tax, regime fit, and what your edge is really worth."}
          </p>
        </div>
        {!hasFilters ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button asChild>
              <Link href="/trades/new">
                <Plus className="h-4 w-4" aria-hidden />
                Log a trade
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/trades">
                See trade log
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
