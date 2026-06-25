import { aiComplete, type AIMessage } from "@/lib/ai";
import { findSimilarTrades, findTradesAfterLoss } from "@/lib/coach/citations";
import type { TradeCompact } from "@/lib/coach/citations";
import { DEVILS_ADVOCATE_SYSTEM_PROMPT } from "@/lib/coach/system-prompts";

export interface DevilsAdvocateAnalogue {
  trade: TradeCompact;
  reason: string;
  similarity: "pair" | "session" | "post-loss" | "setup" | "bias";
}

export interface DevilsAdvocateResult {
  proposal: {
    pair: string;
    direction: string;
    session?: string;
    htfBias?: string;
    why?: string;
  };
  analogues: DevilsAdvocateAnalogue[];
  opening: string;
  fullArgument: string;
  mustAnswerPrompt: string;
}

export async function generateDevilsAdvocate(
  userId: string,
  proposal: {
    pair: string;
    direction: "LONG" | "SHORT";
    session?: string;
    htfBias?: string;
    setupId?: string;
    why?: string;
  },
): Promise<DevilsAdvocateResult> {
  const [pairAnalogues, sessionAnalogues, postLossAnalogues] = await Promise.all([
    findSimilarTrades(userId, {
      pair: proposal.pair,
      direction: proposal.direction,
      limit: 5,
    }),
    proposal.session
      ? findSimilarTrades(userId, {
          pair: proposal.pair,
          direction: proposal.direction,
          session: proposal.session,
          limit: 5,
        })
      : Promise.resolve([]),
    findTradesAfterLoss(userId, 60, 5),
  ]);

  const analogues: DevilsAdvocateAnalogue[] = [];
  for (const t of pairAnalogues.slice(0, 2)) {
    analogues.push({
      trade: t,
      reason: `Same pair (${t.pair}) and direction (${t.direction}) as your proposed trade.`,
      similarity: "pair",
    });
  }
  for (const t of sessionAnalogues.slice(0, 2)) {
    if (analogues.some((a) => a.trade.id === t.id)) continue;
    analogues.push({
      trade: t,
      reason: `Same ${t.session ?? "session"} ${t.direction} on ${t.pair}.`,
      similarity: "session",
    });
  }
  for (const t of postLossAnalogues) {
    if (analogues.some((a) => a.trade.id === t.id)) continue;
    if (t.pair !== proposal.pair) continue;
    analogues.push({
      trade: t,
      reason: `Taken ${t.gapMinutes} min after a loss of ${t.previousPnlR.toFixed(2)}R on ${t.pair}.`,
      similarity: "post-loss",
    });
    if (analogues.length >= 4) break;
  }

  const analoguesForPrompt = analogues.slice(0, 4);
  const promptContext = analoguesForPrompt
    .map((a, i) => {
      const t = a.trade;
      const r = t.pnlR;
      const date = new Date(t.entryTime).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      const quote = t.whyITookThis
        ? ` Said: "${t.whyITookThis.slice(0, 100)}${t.whyITookThis.length > 100 ? "…" : ""}"`
        : "";
      return `Trade #${i + 1} (id: ${t.id}) — ${t.pair} ${t.direction} on ${date} (${t.session ?? "session unknown"}), result: ${r >= 0 ? "+" : ""}${r.toFixed(2)}R.${quote}`;
    })
    .join("\n");

  const proposalText = [
    `${proposal.pair} ${proposal.direction}`,
    proposal.session ? `session ${proposal.session}` : "",
    proposal.htfBias ? `HTF bias ${proposal.htfBias}` : "",
    proposal.why ? `trader said: "${proposal.why}"` : "",
  ]
    .filter(Boolean)
    .join(", ");

  const userPrompt = `The trader proposes: ${proposalText}.

Their journal analogs:
${promptContext || "No clear analogs found in this pair/session."}

Argue the bear case. Find at least 2 historical analogs. Quote their past self. Highlight the weakest part of the plan. End with: "If you still want to take it, tell me why — in writing."`;

  const messages: AIMessage[] = [{ role: "user", content: userPrompt }];
  const response = await aiComplete({
    system: DEVILS_ADVOCATE_SYSTEM_PROMPT,
    messages,
    temperature: 0.6,
    maxTokens: 900,
  });

  return {
    proposal: {
      pair: proposal.pair,
      direction: proposal.direction,
      session: proposal.session,
      htfBias: proposal.htfBias,
      why: proposal.why,
    },
    analogues: analoguesForPrompt,
    opening: `The bear argues against ${proposal.pair} ${proposal.direction}.`,
    fullArgument: response.content,
    mustAnswerPrompt: "If you still want to take it, tell me why — in writing.",
  };
}
