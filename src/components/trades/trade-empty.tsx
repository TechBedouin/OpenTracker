"use client";

import Link from "next/link";
import { Plus, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

interface TradeEmptyStateProps {
  title?: string;
  description?: string;
  hasFilters?: boolean;
}

export function TradeEmptyState({
  title = "No trades yet",
  description = "Your trade log is the single source of truth. Log your first trade and OpenTracker will start learning your edge.",
  hasFilters = false,
}: TradeEmptyStateProps) {
  return (
    <EmptyState
      variant="bordered"
      icon={
        <Sparkles
          className="h-7 w-7 text-primary"
          aria-hidden
        />
      }
      title={hasFilters ? "Nothing matches those filters" : title}
      description={
        hasFilters
          ? "Try removing a filter or widening the date range."
          : description
      }
      action={
        hasFilters ? null : (
          <Button asChild>
            <Link href="/trades/new">
              <Plus className="h-4 w-4" aria-hidden />
              Log your first trade
            </Link>
          </Button>
        )
      }
    />
  );
}
