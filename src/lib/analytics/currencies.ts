export const PERFORMANCE_LAB_LIMITS = {
  RECENT_TRADES: 500,
  CALENDAR_DAYS: 365,
  R_DISTRIBUTION_BIN: 0.25,
  DEFAULT_RISK_PCT: 1,
  MAX_SIMULATION_TRADES: 5000,
  MAX_WHAT_IF_TRADES: 5000,
} as const;

export function formatPercent(value: number, digits: number = 1): string {
  return `${value.toFixed(digits)}%`;
}

export function formatRatio(value: number, digits: number = 2): string {
  if (!Number.isFinite(value)) return "∞";
  if (Math.abs(value) >= 100) return value.toFixed(0);
  return value.toFixed(digits);
}

export function formatSignedR(value: number, digits: number = 2): string {
  if (!Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${Math.abs(value).toFixed(digits)}R`;
}

export function formatCompactCurrency(value: number, currency: string): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "−" : "";
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}M ${currency}`;
  if (abs >= 10_000) return `${sign}${(abs / 1_000).toFixed(1)}k ${currency}`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(2)}k ${currency}`;
  return `${sign}${abs.toFixed(0)} ${currency}`;
}

export function formatCalendarBucket(value: number): string {
  if (!Number.isFinite(value)) return "0";
  if (value === 0) return "0";
  const sign = value < 0 ? "−" : "+";
  return `${sign}${Math.abs(value).toFixed(1)}R`;
}

export function behaviorTaxSeverity(totalCost: number): {
  label: string;
  tone: "safe" | "warning" | "danger";
} {
  if (totalCost >= 1000) return { label: "Critical", tone: "danger" };
  if (totalCost >= 250) return { label: "High", tone: "danger" };
  if (totalCost >= 75) return { label: "Moderate", tone: "warning" };
  return { label: "Low", tone: "safe" };
}

export function severityToTone(severity: "HEALTHY" | "DRIFTING" | "BROKEN"): {
  label: string;
  tone: "safe" | "warning" | "danger";
} {
  if (severity === "BROKEN") return { label: "Broken", tone: "danger" };
  if (severity === "DRIFTING") return { label: "Drifting", tone: "warning" };
  return { label: "Healthy", tone: "safe" };
}
