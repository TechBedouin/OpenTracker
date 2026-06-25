"use client";

import * as React from "react";
import { CalendarDays, CheckCircle2, Loader2, MessageCircle, Target, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface CoachingPlanAction {
  title: string;
  detail: string;
  measure: string;
}

interface CoachingPlanDay {
  day: string;
  actions: CoachingPlanAction[];
}

interface CoachingPlan {
  id: string;
  weekOf: string;
  focusArea: string;
  actions: { days: CoachingPlanDay[]; rationale: string; fridayReview: string };
  review: string | null;
  createdAt: string;
}

interface CoachingPlanCardProps {
  plan: CoachingPlan;
  className?: string;
  onDiscussWithCoach?: () => void;
}

const DAYS_ORDER = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function CoachingPlanCard({ plan, className, onDiscussWithCoach }: CoachingPlanCardProps) {
  const router = useRouter();
  const [discussing, setDiscussing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const days: CoachingPlanDay[] = React.useMemo(() => {
    if (!plan.actions?.days) return [];
    const map = new Map(plan.actions.days.map((d) => [d.day, d]));
    return DAYS_ORDER.map((day) => map.get(day) ?? { day, actions: [] });
  }, [plan.actions]);

  const weekOfDate = new Date(plan.weekOf);

  async function handleDiscuss() {
    if (onDiscussWithCoach) {
      onDiscussWithCoach();
      return;
    }
    setDiscussing(true);
    setError(null);
    try {
      const res = await fetch("/api/coach/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Coaching plan: ${plan.focusArea}`,
          tone: "MENTOR",
          mode: "CHAT",
          seedPrompt: `Help me execute my coaching plan for this week.\n\nFocus: ${plan.focusArea}\n\n${
            plan.actions.days
              .map((d) => `${d.day}:\n${d.actions.map((a) => `- ${a.title}: ${a.detail} (measure: ${a.measure})`).join("\n")}`)
              .join("\n\n")
          }\n\nFriday review: ${plan.actions.fridayReview}`,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Could not start chat");
      }
      const data = (await res.json()) as { conversation: { id: string } };
      router.push(`/coach/${data.conversation.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not start chat";
      setError(msg);
    } finally {
      setDiscussing(false);
    }
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-zinc-950/40 p-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
            <CalendarDays className="h-3 w-3" aria-hidden />
            Week of {weekOfDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </div>
          <h3 className="mt-1 flex items-center gap-2 text-base font-semibold text-foreground">
            <Target className="h-4 w-4 text-primary" aria-hidden />
            {plan.focusArea}
          </h3>
          {plan.actions.rationale ? (
            <p className="mt-1 text-xs text-muted-foreground">{plan.actions.rationale}</p>
          ) : null}
        </div>
        <Button
          size="sm"
          variant="default"
          onClick={handleDiscuss}
          disabled={discussing}
        >
          {discussing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <MessageCircle className="h-3.5 w-3.5" aria-hidden />
          )}
          Discuss
        </Button>
      </div>

      {error ? <p className="text-xs text-destructive">{error}</p> : null}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
        {days.map((d) => (
          <div
            key={d.day}
            className="rounded-xl border border-white/[0.06] bg-zinc-950/40 p-3"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {d.day}
            </p>
            {d.actions.length === 0 ? (
              <p className="mt-2 text-[11px] italic text-muted-foreground/70">
                No actions scheduled.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {d.actions.map((a, i) => (
                  <li
                    key={i}
                    className="rounded-md border border-white/[0.04] bg-white/[0.02] p-2 text-xs"
                  >
                    <p className="font-medium text-foreground">{a.title}</p>
                    <p className="mt-0.5 text-muted-foreground">{a.detail}</p>
                    <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-primary">
                      <CheckCircle2 className="h-3 w-3" aria-hidden /> {a.measure}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      {plan.actions.fridayReview ? (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-3">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
            <Sparkles className="h-3 w-3" aria-hidden /> Friday review
          </p>
          <p className="mt-1.5 text-xs text-foreground/90">{plan.actions.fridayReview}</p>
        </div>
      ) : null}

      {plan.review ? (
        <div className="rounded-xl border border-white/[0.06] bg-zinc-950/40 p-3 text-xs text-foreground/90">
          <Badge variant="info" size="sm" className="mb-1.5">
            Review
          </Badge>
          <p>{plan.review}</p>
        </div>
      ) : null}
    </div>
  );
}
