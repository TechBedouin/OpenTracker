import { Quote } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface JournalSectionExcerpt {
  id: string;
  date: string;
  excerpt: string;
  moodScore: number | null;
}

interface JournalSectionProps {
  excerpts: JournalSectionExcerpt[];
  title?: string;
}

function fmtDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}

function moodTone(score: number | null): { label: string; color: string } {
  if (score === null) return { label: "—", color: "text-muted-foreground" };
  if (score >= 8) return { label: "Good", color: "text-success" };
  if (score >= 5) return { label: "Steady", color: "text-info" };
  return { label: "Hard", color: "text-warning" };
}

export function ReportSectionJournal({
  excerpts,
  title = "Journal Excerpts",
}: JournalSectionProps) {
  return (
    <Card variant="glass">
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <p className="text-xs text-muted-foreground">
          Your most recent entries from this period.
        </p>
      </CardHeader>
      <CardContent>
        {excerpts.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No journal entries logged in this period.
          </p>
        ) : (
          <div className="space-y-4">
            {excerpts.slice(0, 6).map((entry) => {
              const tone = moodTone(entry.moodScore);
              return (
                <blockquote
                  key={entry.id}
                  className="relative rounded-xl border-l-2 border-primary/60 bg-white/[0.02] px-4 py-3"
                >
                  <Quote
                    className="absolute right-3 top-3 h-4 w-4 text-muted-foreground/30"
                    aria-hidden
                  />
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">
                      {fmtDate(entry.date)}
                    </span>
                    <span className={`font-medium ${tone.color}`}>
                      {tone.label}
                    </span>
                  </div>
                  <p className="mt-2 text-sm italic leading-relaxed text-foreground/85">
                    “{entry.excerpt}”
                  </p>
                </blockquote>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
