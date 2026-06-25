export interface RetirementStats {
  expectancy: number;
  winRate: number;
  n: number;
  profitFactor?: number;
  avgR?: number;
}

export interface RetirementInput {
  stats: RetirementStats;
  daysSinceLastTrade: number;
}

export interface RetirementOutput {
  retire: boolean;
  reason: string;
  confidence: number;
  severity: "none" | "watch" | "retire";
  drivers: string[];
}

export function shouldRetire(input: RetirementInput): RetirementOutput {
  const { stats, daysSinceLastTrade } = input;
  const drivers: string[] = [];

  if (stats.n >= 50 && stats.expectancy < 0) {
    drivers.push("Negative expectancy over 50+ trades");
  }
  if (stats.n >= 50 && stats.winRate < 0.4) {
    drivers.push("Win rate below 40% over 50+ trades");
  }
  if (stats.n >= 30 && stats.profitFactor !== undefined && stats.profitFactor < 0.8) {
    drivers.push(`Profit factor ${stats.profitFactor.toFixed(2)} (target ≥ 1.0)`);
  }
  if (daysSinceLastTrade > 90) {
    drivers.push(`No trades in ${daysSinceLastTrade} days (orphan)`);
  } else if (daysSinceLastTrade > 60 && stats.n < 10) {
    drivers.push(`Sparse activity: ${daysSinceLastTrade} days since last trade`);
  }

  if (drivers.length === 0) {
    return {
      retire: false,
      reason: "Healthy setup, no retirement triggers",
      confidence: 0,
      severity: "none",
      drivers: [],
    };
  }

  if (drivers.length >= 2 || drivers[0]?.startsWith("Negative expectancy") || drivers[0]?.startsWith("Win rate below")) {
    return {
      retire: true,
      reason: drivers[0] ?? "Retirement triggered",
      confidence: Math.min(0.95, 0.6 + drivers.length * 0.12),
      severity: "retire",
      drivers,
    };
  }

  return {
    retire: false,
    reason: drivers[0] ?? "Watch list",
    confidence: Math.min(0.85, 0.4 + drivers.length * 0.15),
    severity: "watch",
    drivers,
  };
}

export function retirementSeverityColor(
  severity: "none" | "watch" | "retire"
): "success" | "warning" | "destructive" {
  switch (severity) {
    case "none":
      return "success";
    case "watch":
      return "warning";
    case "retire":
      return "destructive";
  }
}
