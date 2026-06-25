import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { aiComplete, type AIMessage } from "@/lib/ai";
import { COACHING_PLAN_SYSTEM_PROMPT } from "@/lib/coach/system-prompts";
import { buildCoachContext } from "@/lib/coach/context-builder";
import { detectPatterns } from "@/lib/coach/pattern-detector";

export const runtime = "nodejs";
export const maxDuration = 60;

const schema = z.object({
  persist: z.boolean().default(true),
  focusArea: z.string().min(1).max(120).optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const plan = await prisma.coachingPlan.findFirst({
      where: { userId: session.user.id },
      orderBy: { weekOf: "desc" },
    });
    return NextResponse.json({ plan });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load plan";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => ({}));
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid coaching plan request", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    const ctx = await buildCoachContext(session.user.id);
    const patterns = await detectPatterns(session.user.id, { persist: false, minConfidence: 0.5 });
    const topPattern = patterns.patterns[0];
    const focusArea =
      parsed.data.focusArea?.trim() ||
      topPattern?.title ||
      deriveFocusFromContext(ctx);

    const system = COACHING_PLAN_SYSTEM_PROMPT;
    const userPrompt = `Build a 7-day coaching plan for the week starting ${new Date().toISOString().slice(0, 10)}.

Focus area: ${focusArea}

User data signals:
- Win rate: ${ctx.winRate}
- Avg R: ${ctx.avgR}
- Current streak: ${ctx.streak}
- Today's check-ins: ${ctx.todaysCheckIns}
- Drawdown: ${ctx.drawdown}
- Open positions: ${ctx.openPositionCount}

Detected patterns (top 3):
${patterns.patterns
    .slice(0, 3)
    .map((p) => `- ${p.title} (${(p.confidence * 100).toFixed(0)}%): ${p.description}`)
    .join("\n")}

Return strict JSON: { weekOf, focusArea, rationale, days: [{ day, actions: [{ title, detail, measure }] }], fridayReview }. 3 actions per day. All measurable.`;

    const messages: AIMessage[] = [{ role: "user", content: userPrompt }];
    const response = await aiComplete({
      system,
      messages,
      temperature: 0.6,
      maxTokens: 1400,
    });

    const parsedPlan = safeJson(response.content) ?? buildFallbackPlan(focusArea);

    let saved = null;
    if (parsed.data.persist) {
      saved = await prisma.coachingPlan.create({
        data: {
          userId: session.user.id,
          weekOf: startOfWeek(new Date()),
          focusArea: parsedPlan.focusArea,
          actions: parsedPlan as unknown as object,
          review: null,
        },
      });
    }

    return NextResponse.json({ plan: saved, draft: parsedPlan });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create plan";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function safeJson(text: string): null | {
  weekOf: string;
  focusArea: string;
  rationale: string;
  days: Array<{ day: string; actions: Array<{ title: string; detail: string; measure: string }> }>;
  fridayReview: string;
} {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const obj = JSON.parse(match[0]) as {
      weekOf?: string;
      focusArea?: string;
      rationale?: string;
      days?: Array<{ day?: string; actions?: Array<{ title?: string; detail?: string; measure?: string }> }>;
      fridayReview?: string;
    };
    if (!obj.days || !Array.isArray(obj.days)) return null;
    return {
      weekOf: obj.weekOf ?? new Date().toISOString().slice(0, 10),
      focusArea: obj.focusArea ?? "Process discipline",
      rationale: obj.rationale ?? "Generated from your trading data.",
      days: obj.days.map((d) => ({
        day: d.day ?? "Day",
        actions: (d.actions ?? []).slice(0, 3).map((a) => ({
          title: a.title ?? "Action",
          detail: a.detail ?? "",
          measure: a.measure ?? "",
        })),
      })),
      fridayReview: obj.fridayReview ?? "Score yourself against the 3 actions per day.",
    };
  } catch {
    return null;
  }
}

function buildFallbackPlan(focusArea: string) {
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const defaultActions = [
    {
      title: "Pre-flight on every setup",
      detail: "Log mood, energy, FOMO, hesitation before each trade.",
      measure: "100% of trades have a pre-trade check-in",
    },
    {
      title: "Risk cap held",
      detail: "No trade > 2% account risk.",
      measure: "0 trades over 2% risk",
    },
    {
      title: "Why-I-took-this ≥ 50 chars",
      detail: "Write a specific thesis before entry.",
      measure: "Why field on every trade ≥ 50 chars",
    },
  ];
  return {
    weekOf: new Date().toISOString().slice(0, 10),
    focusArea,
    rationale: "Default plan. The coach will refine on your next request.",
    days: days.map((day) => ({ day, actions: defaultActions })),
    fridayReview: "Score yourself: how many actions did you complete each day?",
  };
}

function deriveFocusFromContext(ctx: { winRate: string; avgR: string; streak: string; todaysCheckIns: string }): string {
  if (ctx.todaysCheckIns.includes("FOMO") || ctx.todaysCheckIns.includes("mood: 4")) {
    return "Process recovery — protect from FOMO";
  }
  if (ctx.avgR.startsWith("-")) {
    return "Restore baseline — tighten entry quality";
  }
  return "Build on the current edge";
}

function startOfWeek(d: Date): Date {
  const day = d.getUTCDay();
  const diff = (day + 6) % 7;
  const start = new Date(d);
  start.setUTCDate(d.getUTCDate() - diff);
  start.setUTCHours(0, 0, 0, 0);
  return start;
}
