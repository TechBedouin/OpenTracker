import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { aiComplete, type AIMessage } from "@/lib/ai";
import { CHART_ANALYSIS_SYSTEM_PROMPT } from "@/lib/coach/system-prompts";
import { buildCoachContext } from "@/lib/coach/context-builder";

export const runtime = "nodejs";
export const maxDuration = 90;

const schema = z.object({
  image: z.string().min(20).max(8_000_000),
  note: z.string().max(2000).optional(),
  mimeType: z.string().optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid chart payload", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const ctx = await buildCoachContext(session.user.id);

  const prompt = [
    "Analyze the attached chart screenshot.",
    parsed.data.note ? `Trader context: ${parsed.data.note}` : "",
    `User context: ${ctx.sessionContext}. Recent performance: ${ctx.winRate}, ${ctx.avgR}, ${ctx.streak}.`,
    "Output: 3-5 observations, then a verdict line. Use SMT terminology (BOS, CHoCH, FVG, OB, liquidity).",
  ]
    .filter(Boolean)
    .join("\n");

  const messages: AIMessage[] = [
    {
      role: "user",
      content: `${prompt}\n\n[attached image mime: ${parsed.data.mimeType ?? "image/png"}, data-url length ${parsed.data.image.length} chars]`,
    },
  ];

  try {
    const response = await aiComplete({
      system: CHART_ANALYSIS_SYSTEM_PROMPT,
      messages,
      temperature: 0.5,
      maxTokens: 800,
    });
    const fullText = response.content;
    const observations = fullText
      .split(/\n+/)
      .map((l) => l.replace(/^[-*•]\s*/, "").trim())
      .filter((l) => l.length > 10)
      .slice(0, 5);
    const bias = detectLabel(fullText, ["BULLISH", "BEARISH", "NEUTRAL"]) ?? "NEUTRAL";
    const structure = detectLabel(fullText, ["BOS", "CHoCH", "RANGE", "TREND"]) ?? "STRUCTURE";
    const liquidity =
      detectLabel(fullText, ["LIQUIDITY SWEEP", "LIQUIDITY POOL", "EQUAL LOWS", "EQUAL HIGHS"]) ??
      "STANDARD";
    const verdict = fullText.split(/\n+/).slice(-1)[0]?.trim() ?? fullText;

    return NextResponse.json({
      result: {
        observations: observations.length > 0 ? observations : [fullText.slice(0, 200)],
        bias,
        structure,
        liquidity,
        verdict,
        fullText,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Chart analysis failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function detectLabel(text: string, labels: string[]): string | null {
  for (const label of labels) {
    if (text.toUpperCase().includes(label)) return label;
  }
  return null;
}
