import { Sparkles } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface AiCommentaryData {
  headline: string;
  body: string;
  model: string;
}

interface AiCommentaryProps {
  commentary: AiCommentaryData | null;
  title?: string;
}

export function ReportSectionAiCommentary({
  commentary,
  title = "AI Commentary",
}: AiCommentaryProps) {
  return (
    <Card
      variant="elevated"
      className="border-primary/20 bg-gradient-to-br from-primary/[0.06] via-zinc-950/70 to-zinc-950/60"
    >
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Sparkles className="h-4 w-4" aria-hidden />
          </div>
          <div>
            <CardTitle className="text-base">{title}</CardTitle>
            <p className="text-xs text-muted-foreground">
              {commentary
                ? "One insight pulled from the period."
                : "No commentary generated for this report."}
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {commentary ? (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold tracking-tight text-foreground">
              {commentary.headline}
            </h3>
            <p className="text-sm leading-relaxed text-foreground/85">
              {commentary.body}
            </p>
            <div className="pt-1 text-[10px] uppercase tracking-wider text-muted-foreground">
              via {commentary.model}
            </div>
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Generate this report again to pull an AI insight for the period.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
