"use client";

import * as React from "react";
import Link from "next/link";
import { Image as ImageIcon, Upload, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

interface ChartEmptyProps {
  hasFilters: boolean;
  isFirstTime?: boolean;
}

export function ChartEmpty({ hasFilters, isFirstTime }: ChartEmptyProps) {
  if (hasFilters) {
    return (
      <EmptyState
        variant="bordered"
        icon={<ImageIcon className="h-6 w-6" aria-hidden />}
        title="No charts match your filters"
        description="Adjust pair, timeframe, session, or pattern filters to see more results."
        action={
          <Button asChild variant="outline">
            <Link href="/charts">Clear all filters</Link>
          </Button>
        }
      />
    );
  }
  if (isFirstTime) {
    return (
      <EmptyState
        variant="bordered"
        size="lg"
        icon={<Upload className="h-6 w-6" aria-hidden />}
        title="Start your visual trading memory"
        description="Upload TradingView screenshots. The vault auto-detects market structure events, OCRs text, and links charts to your trades."
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button asChild>
              <Link href="/charts/upload">
                <Upload className="h-4 w-4" aria-hidden /> Upload first chart
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/charts?tab=tour">
                <Sparkles className="h-4 w-4" aria-hidden /> See how it works
              </Link>
            </Button>
          </div>
        }
      />
    );
  }
  return (
    <EmptyState
      variant="bordered"
      icon={<ImageIcon className="h-6 w-6" aria-hidden />}
      title="No charts yet"
      description="Once you upload screenshots, they show up here automatically."
      action={
        <Button asChild>
          <Link href="/charts/upload">
            <Upload className="h-4 w-4" aria-hidden /> Upload chart
          </Link>
        </Button>
      }
    />
  );
}
