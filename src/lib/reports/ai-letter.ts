import { aiComplete } from "@/lib/ai";

import type { YearWrappedData } from "@/lib/reports/year-wrapped-data";
import { MONTH_LABELS } from "@/lib/reports/year-wrapped-data";

export interface LetterInput {
  userId: string;
  year: number;
  wrapped: YearWrappedData;
  tone?: "mentor" | "self" | "drill-sergeant";
  voiceSamples?: string[];
}

export interface LetterOutput {
  letter: string;
  wordCount: number;
  model: string;
  generatedAt: string;
}

const SYSTEM_PROMPT = `You are the writer of an annual "Letter to Self" for a retail forex trader. The letter is written in the second person ("you"), as if the trader's own future-self were addressing their past-year self. The tone is confident, not congratulatory. Specific with numbers. No exclamation marks in body copy. One quiet sign-off. 400-600 words. Cite the data you are given. Do not invent statistics. If a data point is missing, omit it rather than guessing. Never use the word "journey".`;

function buildDataBrief(wrapped: YearWrappedData, year: number): string {
  const lines: string[] = [];
  lines.push(`Year: ${year}`);
  lines.push(`Trader display name: ${wrapped.displayName}`);
  lines.push(
    `Total R for the year: ${wrapped.overview.totalR >= 0 ? "+" : ""}${wrapped.overview.totalR.toFixed(1)}R`
  );
  lines.push(`Total trades: ${wrapped.volume.tradeCount}`);
  lines.push(`Pairs traded: ${wrapped.volume.pairsCount}`);
  lines.push(
    `Starting balance: $${wrapped.overview.startingBalance.toFixed(0)} · Ending: $${wrapped.overview.endingBalance.toFixed(0)}`
  );

  if (wrapped.pairs.bestPair) {
    lines.push(
      `Best pair: ${wrapped.pairs.bestPair.pair} at ${wrapped.pairs.bestPair.totalR >= 0 ? "+" : ""}${wrapped.pairs.bestPair.totalR.toFixed(1)}R across ${wrapped.pairs.bestPair.trades} trades`
    );
  }
  if (wrapped.pairs.worstPair && wrapped.pairs.worstPair.totalR < 0) {
    lines.push(
      `Worst pair: ${wrapped.pairs.worstPair.pair} at ${wrapped.pairs.worstPair.totalR.toFixed(1)}R`
    );
  }

  if (wrapped.pattern.bestDay) {
    lines.push(
      `Best day of week: ${wrapped.pattern.bestDay.label} with ${Math.round(wrapped.pattern.bestDay.winRate)}% win rate over ${wrapped.pattern.bestDay.trades} trades`
    );
  }

  if (wrapped.setback.worstMonth && wrapped.setback.worstMonth.totalR < 0) {
    const m = wrapped.setback.worstMonth;
    const label = MONTH_LABELS[m.month] ?? `Month ${m.month + 1}`;
    lines.push(
      `Hardest month: ${label}, gave back ${m.totalR.toFixed(1)}R across ${m.trades} trades`
    );
    if (wrapped.setback.recovery.recovered && wrapped.setback.recovery.recoveredDate) {
      lines.push(
        `Recovered to a new high on ${wrapped.setback.recovery.recoveredDate}`
      );
    }
  }
  lines.push(
    `Max drawdown from peak R: ${wrapped.setback.maxDrawdownR.toFixed(1)}R`
  );

  if (wrapped.breakthrough) {
    lines.push(
      `Breakthrough moment: on ${wrapped.breakthrough.date} they wrote "${wrapped.breakthrough.rule}"`
    );
    lines.push(
      `Win rate before that entry: ${Math.round(wrapped.breakthrough.beforeWinRate)}%, after: ${Math.round(wrapped.breakthrough.afterWinRate)}%`
    );
  }

  lines.push(
    `Journaling habit: ${wrapped.habit.journalDays} of ${wrapped.habit.journalTotal} days, longest streak ${wrapped.habit.longestStreak} days`
  );
  lines.push(`Weekly reviews completed: ${wrapped.habit.weeklyReviews}`);

  for (const surprise of wrapped.surprises) {
    lines.push(`Surprising insight: ${surprise.title} — ${surprise.detail}`);
  }

  return lines.join("\n");
}

function buildTwoShotPrompt(wrapped: YearWrappedData, year: number): string {
  const brief = buildDataBrief(wrapped, year);
  return `Write the trader's "${year} Letter to Self" using only the data below.

Structure:
- Opening: frame the year in one concrete sentence (cite the first and last trade outcome if known, or the total R).
- "The breakthrough" section: cite the rule or habit that changed things and the win-rate shift.
- "The setback" section: name the hard month and the drawdown; note whether they came back.
- "What worked" section: the best pair, the best day, the golden hour — the edges worth protecting.
- "What to protect next year" section: forward-looking, specific, one quiet instruction.
- Closing sign-off: "— You, December 31 ${year}". No exclamation marks.

DATA:
${brief}

Write the letter now. 400-600 words. Second person. Confident, specific, no platitudes.`;
}

const FALLBACK_TEMPLATES = {
  mentor: (wrapped: YearWrappedData, year: number) =>
    fallbackLetter(wrapped, year),
  self: (wrapped: YearWrappedData, year: number) =>
    fallbackLetter(wrapped, year),
  "drill-sergeant": (wrapped: YearWrappedData, year: number) =>
    fallbackLetter(wrapped, year),
};

function fallbackLetter(wrapped: YearWrappedData, year: number): string {
  const open = `December 31, ${year}.

You started ${year} the way most traders start a year: uncertain whether the edge was still there. You ended it with ${wrapped.overview.totalR >= 0 ? "+" : ""}${wrapped.overview.totalR.toFixed(1)}R across ${wrapped.volume.tradeCount} trades and ${wrapped.volume.pairsCount} pairs. That is the headline. The detail beneath it is more interesting.`;

  const breakthrough = wrapped.breakthrough
    ? `The breakthrough. On ${wrapped.breakthrough.date} you wrote "${wrapped.breakthrough.rule}". Your win rate moved from ${Math.round(wrapped.breakthrough.beforeWinRate)}% before to ${Math.round(wrapped.breakthrough.afterWinRate)}% after. One sentence reframed the rest of the year. The rule did not make you lucky. It made you consistent, and consistency is what compounds.`
    : `The breakthrough. You did not have one dramatic rule change this year. What you had was the quieter version: you kept showing up. ${wrapped.habit.journalDays} of ${wrapped.habit.journalTotal} days you opened the journal. That is the unsexy edge most traders never build.`;

  const setback = wrapped.setback.worstMonth && wrapped.setback.worstMonth.totalR < 0
    ? `The setback. ${MONTH_LABELS[wrapped.setback.worstMonth.month] ?? "One month"} was hard. You gave back ${Math.abs(wrapped.setback.worstMonth.totalR).toFixed(1)}R in ${wrapped.setback.worstMonth.trades} trades. The drawdown from your peak was ${wrapped.setback.maxDrawdownR.toFixed(1)}R. ${
        wrapped.setback.recovery.recovered
          ? `You came back. The recovery did not erase March, but it proved March was not the whole story.`
          : `You had not fully recovered by year end. That is information, not a verdict.`
      }`
    : `The setback. You did not have a month that broke you. The drawdown from your peak R was ${wrapped.setback.maxDrawdownR.toFixed(1)}R. That is the number to respect next year.`;

  const worked = [
    wrapped.pairs.bestPair
      ? `What worked. ${wrapped.pairs.bestPair.pair} was your pair — ${wrapped.pairs.bestPair.totalR >= 0 ? "+" : ""}${wrapped.pairs.bestPair.totalR.toFixed(1)}R across ${wrapped.pairs.bestPair.trades} trades.`
      : null,
    wrapped.pattern.bestDay
      ? `Tuesdays were your day at ${Math.round(wrapped.pattern.bestDay.winRate)}% win rate.`
      : null,
    wrapped.surprises[0]
      ? `${wrapped.surprises[0].title}: ${wrapped.surprises[0].detail}`
      : null,
  ]
    .filter(Boolean)
    .join(" ");

  const protect = wrapped.pairs.worstPair && wrapped.pairs.worstPair.totalR < 0
    ? `What to protect next year. ${wrapped.pairs.worstPair.pair} cost you ${wrapped.pairs.worstPair.totalR.toFixed(1)}R. Cut it earlier. Protect the morning. The data is clear — the morning is where you live.`
    : `What to protect next year. Protect the discipline that got you here. The data is clear — keep the rules you set, and the edge stays.`;

  return `${open}

${breakthrough}

${setback}

${worked || "What worked. The edges were small and they stacked."}

${protect}

— You, December 31 ${year}`;
}

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
}

function clampLength(text: string): string {
  const words = countWords(text);
  if (words >= 400 && words <= 600) return text.trim();
  if (words < 400) return text.trim();
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const kept: string[] = [];
  let running = 0;
  for (const s of sentences) {
    const sw = countWords(s);
    if (running + sw > 600 && running >= 400) break;
    kept.push(s);
    running += sw;
  }
  const result = kept.join(" ").trim();
  return countWords(result) >= 400 ? result : text.trim();
}

export async function generateLetterToSelf(
  input: LetterInput
): Promise<LetterOutput> {
  const { wrapped, year, tone = "mentor" } = input;
  const prompt = buildTwoShotPrompt(wrapped, year);
  const voiceHint = input.voiceSamples && input.voiceSamples.length > 0
    ? `Match the trader's own voice from these journal samples: ${input.voiceSamples
        .slice(0, 3)
        .map((s) => `"${s.slice(0, 160)}"`)
        .join(" ; ")}`
    : "";

  try {
    const response = await aiComplete({
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: voiceHint ? `${prompt}\n\n${voiceHint}` : prompt,
        },
      ],
      temperature: 0.7,
      maxTokens: 900,
    });
    const letter = clampLength(response.content);
    const words = countWords(letter);
    if (words < 200) {
      const fb = FALLBACK_TEMPLATES[tone](wrapped, year);
      return {
        letter: fb,
        wordCount: countWords(fb),
        model: `${response.model}:fallback`,
        generatedAt: new Date().toISOString(),
      };
    }
    return {
      letter,
      wordCount: words,
      model: response.model,
      generatedAt: new Date().toISOString(),
    };
  } catch {
    const fb = FALLBACK_TEMPLATES[tone](wrapped, year);
    return {
      letter: fb,
      wordCount: countWords(fb),
      model: "fallback",
      generatedAt: new Date().toISOString(),
    };
  }
}

export function letterWordCount(text: string): number {
  return countWords(text);
}

export { fallbackLetter };
