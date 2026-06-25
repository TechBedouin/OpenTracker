export type PromptSlot = "morning" | "pre_trade" | "post_trade" | "evening";

interface Prompt {
  id: string;
  text: string;
  category: PromptSlot;
}

const MORNING_PROMPTS: Prompt[] = [
  {
    id: "m1",
    text: "What's the one setup that earns your attention today — and the one that doesn't?",
    category: "morning",
  },
  {
    id: "m2",
    text: "Name the emotional state that would warn you off the next trade.",
    category: "morning",
  },
  {
    id: "m3",
    text: "If the first three trades are losses, what is the plan?",
    category: "morning",
  },
  {
    id: "m4",
    text: "What would 'process over outcome' look like for you today?",
    category: "morning",
  },
  {
    id: "m5",
    text: "Write one sentence your future self needs to read tonight.",
    category: "morning",
  },
];

const PRE_TRADE_PROMPTS: Prompt[] = [
  {
    id: "p1",
    text: "If this trade loses, will you still respect the setup tomorrow?",
    category: "pre_trade",
  },
  {
    id: "p2",
    text: "Are you trading because the chart earned it, or because you need it to work?",
    category: "pre_trade",
  },
  {
    id: "p3",
    text: "What's the smallest position size that still lets you execute well?",
    category: "pre_trade",
  },
];

const POST_TRADE_PROMPTS: Prompt[] = [
  {
    id: "x1",
    text: "What did this trade teach you that the chart couldn't?",
    category: "post_trade",
  },
  {
    id: "x2",
    text: "If you could redo one decision, which one — entry, size, or exit?",
    category: "post_trade",
  },
  {
    id: "x3",
    text: "What emotion is loudest right now? Sit with it for 10 seconds.",
    category: "post_trade",
  },
  {
    id: "x4",
    text: "Did you follow your process, even if the result disappointed?",
    category: "post_trade",
  },
];

const EVENING_PROMPTS: Prompt[] = [
  {
    id: "e1",
    text: "What is one thing you did today that your future self will thank you for?",
    category: "evening",
  },
  {
    id: "e2",
    text: "Where did your discipline hold? Where did it slip?",
    category: "evening",
  },
  {
    id: "e3",
    text: "If you scored today's process 0-10, what number — and what would earn half a point more?",
    category: "evening",
  },
  {
    id: "e4",
    text: "What's the single rule you want to enforce tomorrow without exception?",
    category: "evening",
  },
];

const PROMPT_MAP: Record<PromptSlot, Prompt[]> = {
  morning: MORNING_PROMPTS,
  pre_trade: PRE_TRADE_PROMPTS,
  post_trade: POST_TRADE_PROMPTS,
  evening: EVENING_PROMPTS,
};

export function getPrompts(slot: PromptSlot): Prompt[] {
  return PROMPT_MAP[slot];
}

export function pickPrompt(slot: PromptSlot, seed: number | string | Date): Prompt {
  const prompts = PROMPT_MAP[slot];
  const numeric = typeof seed === "number" ? seed : new Date(seed).getTime();
  const idx = Math.abs(Math.floor(numeric / 86_400_000)) % prompts.length;
  const prompt = prompts[idx];
  if (!prompt) {
    return prompts[0] ?? { id: "default", text: "Stay present.", category: slot };
  }
  return prompt;
}

export function rotatingPrompt(slot: PromptSlot, offsetDays = 0): Prompt {
  const base = new Date();
  base.setDate(base.getDate() + offsetDays);
  return pickPrompt(slot, base);
}
