import Link from "next/link";
import { ArrowRight, FileText, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface ReportsEmptyProps {
  hasData?: boolean;
}

export function ReportsEmpty({ hasData = false }: ReportsEmptyProps) {
  return (
    <Card variant="glass" className="border-dashed">
      <CardContent className="flex flex-col items-center justify-center gap-5 py-16 text-center">
        <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary">
          <FileText className="h-6 w-6" aria-hidden />
        </div>
        <div className="space-y-2">
          <h3 className="text-lg font-semibold text-foreground">
            {hasData ? "No reports match this view" : "Your reports live here"}
          </h3>
          <p className="max-w-md text-sm text-muted-foreground">
            {hasData
              ? "Try a different report type, or generate a new one for any date range."
              : "Generate a daily, weekly, or monthly report from your trades, or open Year Wrapped — a 10-slide cinematic of your year."}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button asChild>
            <Link href="/reports/builder">
              <FileText className="h-4 w-4" aria-hidden />
              Build a report
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/reports/wrapped">
              <Sparkles className="h-4 w-4" aria-hidden />
              Watch Year Wrapped
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
