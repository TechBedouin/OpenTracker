export type RuleOperator =
  | "equals"
  | "not_equals"
  | "in"
  | "not_in"
  | "gt"
  | "lt"
  | "gte"
  | "lte"
  | "is_true"
  | "is_false";

export interface RuleLike {
  id: string;
  field: string;
  operator: string;
  value: unknown;
  required: boolean;
  weight: number;
  humanText: string;
}

export interface TradeContext {
  htfBias?: string;
  ltfTrend?: string;
  session?: string;
  fvgPresent?: boolean;
  ifvgPresent?: boolean;
  obPresent?: boolean;
  bosConfirmed?: boolean;
  chochConfirmed?: boolean;
  liquiditySwept?: boolean;
  inDiscount?: boolean;
  inPremium?: boolean;
  newsWindow?: boolean;
  rsi?: number;
  atrRatio?: number;
  spread?: number;
  spreadMax?: number;
  vwapPosition?: "above" | "below" | "at";
  dayOfWeek?: string;
  volume?: number;
  [key: string]: unknown;
}

export interface RuleMatchResult {
  ruleId: string;
  matched: boolean;
  field: string;
  operator: string;
  value: unknown;
  reason: string;
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function toString(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  return null;
}

function toArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function isOperator(value: string): value is RuleOperator {
  return [
    "equals",
    "not_equals",
    "in",
    "not_in",
    "gt",
    "lt",
    "gte",
    "lte",
    "is_true",
    "is_false",
  ].includes(value);
}

export function matchRule(input: {
  rule: RuleLike;
  context: TradeContext;
}): RuleMatchResult {
  const { rule, context } = input;
  const operator = isOperator(rule.operator) ? rule.operator : "equals";
  const contextValue = context[rule.field];
  const expected = rule.value;
  const fieldLabel = rule.humanText || rule.field;

  switch (operator) {
    case "is_true": {
      const matched = contextValue === true || contextValue === "true";
      return {
        ruleId: rule.id,
        matched,
        field: rule.field,
        operator,
        value: expected,
        reason: matched ? `${fieldLabel} confirmed` : `${fieldLabel} not present`,
      };
    }
    case "is_false": {
      const matched = contextValue === false || contextValue === "false";
      return {
        ruleId: rule.id,
        matched,
        field: rule.field,
        operator,
        value: expected,
        reason: matched ? `${fieldLabel} correctly absent` : `${fieldLabel} unexpectedly present`,
      };
    }
    case "equals": {
      const matched = toString(contextValue) === toString(expected);
      return {
        ruleId: rule.id,
        matched,
        field: rule.field,
        operator,
        value: expected,
        reason: matched
          ? `${fieldLabel} matches`
          : `${fieldLabel} does not match (expected ${String(expected)})`,
      };
    }
    case "not_equals": {
      const matched = toString(contextValue) !== toString(expected);
      return {
        ruleId: rule.id,
        matched,
        field: rule.field,
        operator,
        value: expected,
        reason: matched
          ? `${fieldLabel} does not equal ${String(expected)}`
          : `${fieldLabel} equals ${String(expected)} unexpectedly`,
      };
    }
    case "in": {
      const expectedArr = toArray(expected).map((v) => toString(v));
      const actual = toString(contextValue);
      const matched = actual !== null && expectedArr.includes(actual);
      return {
        ruleId: rule.id,
        matched,
        field: rule.field,
        operator,
        value: expected,
        reason: matched
          ? `${fieldLabel} is ${actual}`
          : `${fieldLabel} (${actual ?? "unset"}) is not in [${expectedArr.join(", ")}]`,
      };
    }
    case "not_in": {
      const expectedArr = toArray(expected).map((v) => toString(v));
      const actual = toString(contextValue);
      const matched = actual !== null && !expectedArr.includes(actual);
      return {
        ruleId: rule.id,
        matched,
        field: rule.field,
        operator,
        value: expected,
        reason: matched
          ? `${fieldLabel} (${actual}) is outside restricted set`
          : `${fieldLabel} is in restricted set`,
      };
    }
    case "gt": {
      const a = toNumber(contextValue);
      const b = toNumber(expected);
      const matched = a !== null && b !== null && a > b;
      return {
        ruleId: rule.id,
        matched,
        field: rule.field,
        operator,
        value: expected,
        reason: matched
          ? `${fieldLabel} ${a} > ${b}`
          : `${fieldLabel} (${a ?? "?"}) not > ${b ?? "?"}`,
      };
    }
    case "lt": {
      const a = toNumber(contextValue);
      const b = toNumber(expected);
      const matched = a !== null && b !== null && a < b;
      return {
        ruleId: rule.id,
        matched,
        field: rule.field,
        operator,
        value: expected,
        reason: matched
          ? `${fieldLabel} ${a} < ${b}`
          : `${fieldLabel} (${a ?? "?"}) not < ${b ?? "?"}`,
      };
    }
    case "gte": {
      const a = toNumber(contextValue);
      const b = toNumber(expected);
      const matched = a !== null && b !== null && a >= b;
      return {
        ruleId: rule.id,
        matched,
        field: rule.field,
        operator,
        value: expected,
        reason: matched
          ? `${fieldLabel} ${a} ≥ ${b}`
          : `${fieldLabel} (${a ?? "?"}) not ≥ ${b ?? "?"}`,
      };
    }
    case "lte": {
      const a = toNumber(contextValue);
      const b = toNumber(expected);
      const matched = a !== null && b !== null && a <= b;
      return {
        ruleId: rule.id,
        matched,
        field: rule.field,
        operator,
        value: expected,
        reason: matched
          ? `${fieldLabel} ${a} ≤ ${b}`
          : `${fieldLabel} (${a ?? "?"}) not ≤ ${b ?? "?"}`,
      };
    }
    default: {
      return {
        ruleId: rule.id,
        matched: false,
        field: rule.field,
        operator,
        value: expected,
        reason: `Unknown operator: ${operator}`,
      };
    }
  }
}

export function matchAllRules(input: {
  rules: RuleLike[];
  context: TradeContext;
}): { matched: number; total: number; requiredMatched: boolean; results: RuleMatchResult[] } {
  const results = input.rules.map((rule) => matchRule({ rule, context: input.context }));
  const matched = results.filter((r) => r.matched).length;
  const requiredRules = input.rules.filter((r) => r.required);
  const requiredResults = results.filter((r) =>
    requiredRules.some((rule) => rule.id === r.ruleId)
  );
  const requiredMatched = requiredResults.every((r) => r.matched);
  return { matched, total: input.rules.length, requiredMatched, results };
}
