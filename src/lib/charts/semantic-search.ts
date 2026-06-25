import type { Prisma } from "@prisma/client";

export interface SemanticHit {
  id: string;
  score: number;
  reasons: string[];
}

export interface SemanticContext {
  ocrText?: string | null;
  notes?: string | null;
  detectedPair?: string | null;
  detectedTimeframe?: string | null;
  detectedSession?: string | null;
  tags?: Array<{ name: string; category: string }>;
  detections?: Array<{ type: string; accepted: boolean }>;
  isAplus?: boolean;
  tradePnls?: number[];
}

const TOKEN_RX = /[a-z0-9]+/g;

function tokenize(text: string): string[] {
  return text.toLowerCase().match(TOKEN_RX) ?? [];
}

const STOPWORDS = new Set([
  "the", "a", "an", "of", "to", "and", "or", "in", "on", "is", "it", "this", "that", "i", "you", "we",
  "for", "with", "as", "at", "be", "are", "by", "from", "if", "into", "no", "not", "than", "then", "so",
  "show", "me", "all", "my", "any", "your", "our", "what", "which", "who", "how", "when", "where",
]);

const PAIR_SYNONYMS: Record<string, string[]> = {
  xauusd: ["xau", "xauusd", "gold", "xauusd", "xau/usd"],
  eurusd: ["eur", "eurusd", "euro"],
  gbpusd: ["gbp", "cable", "gbpusd"],
  usdjpy: ["jpy", "usdjpy", "yen", "dollar-yen"],
  audusd: ["aud", "audusd", "aussie"],
  usdcad: ["cad", "usdcad", "loonie"],
  nzdusd: ["nzd", "nzdusd", "kiwi"],
  eurjpy: ["eurjpy"],
  gbpjpy: ["gbpjpy", "guppy"],
};

const PATTERN_SYNONYMS: Record<string, string[]> = {
  bos: ["bos", "break", "structure", "break-of-structure", "breakofstructure"],
  choch: ["choch", "change", "character", "change-of-character", "changeofcharacter"],
  fvg: ["fvg", "fair", "value", "gap", "imbalance"],
  order_block: ["ob", "order", "block", "order-block", "orderblock"],
  liquidity_sweep: ["sweep", "liquidity", "raid", "stophunt", "stop-hunt"],
  inducement: ["inducement", "mitigation"],
};

const OUTCOME_SYNONYMS = {
  win: ["win", "winner", "winning", "wins", "profit", "profits", "profitable", "green"],
  loss: ["loss", "loser", "losing", "losses", "red"],
  aplus: ["a+", "a plus", "aplus", "best", "premium"],
};

export function buildSemanticQuery(q: string): {
  tokens: string[];
  pairs: string[];
  patterns: string[];
  outcomes: string[];
  isAplus: boolean;
  isWinner: boolean;
  isLoser: boolean;
} {
  const lowered = q.toLowerCase();
  const tokens = tokenize(lowered).filter((t) => !STOPWORDS.has(t) && t.length > 1);
  const pairs: string[] = [];
  for (const [key, syns] of Object.entries(PAIR_SYNONYMS)) {
    if (syns.some((s) => lowered.includes(s))) pairs.push(key);
  }
  const patterns: string[] = [];
  for (const [key, syns] of Object.entries(PATTERN_SYNONYMS)) {
    if (syns.some((s) => lowered.includes(s))) patterns.push(key.toUpperCase());
  }
  const outcomes: string[] = [];
  let isWinner = false;
  let isLoser = false;
  if (OUTCOME_SYNONYMS.win.some((s) => lowered.includes(s))) {
    outcomes.push("win");
    isWinner = true;
  }
  if (OUTCOME_SYNONYMS.loss.some((s) => lowered.includes(s))) {
    outcomes.push("loss");
    isLoser = true;
  }
  const isAplus = OUTCOME_SYNONYMS.aplus.some((s) => lowered.includes(s));
  return { tokens, pairs, patterns, outcomes, isAplus, isWinner, isLoser };
}

function jaccard(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let intersection = 0;
  for (const v of setA) if (setB.has(v)) intersection += 1;
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function scoreChart(
  ctx: SemanticContext,
  query: ReturnType<typeof buildSemanticQuery>
): SemanticHit {
  const reasons: string[] = [];
  let score = 0;

  const haystackTokens = [
    ...tokenize(ctx.ocrText ?? ""),
    ...tokenize(ctx.notes ?? ""),
    ...(ctx.detectedPair ? tokenize(ctx.detectedPair) : []),
    ...(ctx.detectedTimeframe ? tokenize(ctx.detectedTimeframe) : []),
    ...(ctx.detectedSession ? tokenize(ctx.detectedSession) : []),
    ...(ctx.tags ?? []).flatMap((t) => tokenize(t.name)),
  ];
  const overlap = jaccard(query.tokens, haystackTokens);
  if (overlap > 0) {
    score += overlap * 0.6;
    reasons.push(`token overlap ${(overlap * 100).toFixed(0)}%`);
  }

  if (query.pairs.length > 0 && ctx.detectedPair) {
    if (query.pairs.includes(ctx.detectedPair.toLowerCase())) {
      score += 0.35;
      reasons.push(`matches pair ${ctx.detectedPair}`);
    }
  }

  if (query.patterns.length > 0 && ctx.detections) {
    const types = ctx.detections.map((d) => d.type);
    const matched = query.patterns.filter((p) => types.includes(p));
    if (matched.length > 0) {
      score += 0.25 * (matched.length / query.patterns.length);
      reasons.push(`detections ${matched.join(", ")}`);
    }
  }

  if (query.isAplus && ctx.isAplus) {
    score += 0.2;
    reasons.push("A+ flagged");
  }

  if (ctx.tradePnls && ctx.tradePnls.length > 0) {
    const wins = ctx.tradePnls.filter((p) => p > 0).length;
    const losses = ctx.tradePnls.filter((p) => p < 0).length;
    const winRate = ctx.tradePnls.length > 0 ? wins / ctx.tradePnls.length : 0;
    if (query.isWinner && wins > 0) {
      score += 0.15 * winRate;
      reasons.push(`win rate ${(winRate * 100).toFixed(0)}%`);
    }
    if (query.isLoser && losses > 0) {
      score += 0.1;
      reasons.push(`${losses} loss(es)`);
    }
  }

  if (ctx.tags) {
    for (const tag of ctx.tags) {
      if (query.tokens.includes(tag.name.toLowerCase())) {
        score += 0.05;
        reasons.push(`tag #${tag.name}`);
      }
    }
  }

  return { id: "", score, reasons };
}

export interface SearchCandidate {
  id: string;
  context: SemanticContext;
}

export function rankCandidates(
  q: string,
  candidates: SearchCandidate[]
): Array<SemanticHit & { id: string }> {
  const query = buildSemanticQuery(q);
  if (query.tokens.length === 0 && query.pairs.length === 0 && query.patterns.length === 0) {
    return [];
  }
  const hits = candidates
    .map((c) => {
      const hit = scoreChart(c.context, query);
      return { ...hit, id: c.id };
    })
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score);
  return hits;
}

export function buildPrismaWhereFromQuery(q: string): Prisma.ScreenshotWhereInput {
  const query = buildSemanticQuery(q);
  const ors: Prisma.ScreenshotWhereInput[] = [];
  if (query.tokens.length > 0) {
    for (const token of query.tokens.slice(0, 8)) {
      ors.push({ ocrText: { contains: token, mode: "insensitive" } });
      ors.push({ notes: { contains: token, mode: "insensitive" } });
    }
  }
  if (query.pairs.length > 0) {
    ors.push({ detectedPair: { in: query.pairs.map((p) => p.toUpperCase()) } });
  }
  if (query.isAplus) {
    ors.push({ isAplus: true });
  }
  return ors.length > 0 ? { OR: ors } : {};
}
