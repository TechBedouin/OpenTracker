export interface ProcessGate {
  description?: string;
  minProcessScore?: number;
  minStreakDays?: number;
  maxRiskPct?: number;
  minRuleAdherenceDays?: number;
  minTradesWithPreFlight?: number;
}

export interface DefaultMilestone {
  balanceTarget: number;
  label: string;
  subtitle: string;
  processGate: ProcessGate;
  estimatedWeeks: number;
}

export interface ProcessGateContext {
  processScore: number;
  currentStreak: number;
  recentMaxRiskPct: number;
  ruleAdherenceDays: number;
  preFlightTrades: number;
  currentBalance: number;
}

export interface ProcessGateResult {
  met: boolean;
  reasons: string[];
  completed: string[];
  remaining: string[];
}

export const DEFAULT_MILESTONES: DefaultMilestone[] = [
  {
    balanceTarget: 500,
    label: '$500',
    subtitle: 'First doubling',
    estimatedWeeks: 4,
    processGate: {
      description: 'Survive your first weeks without blowing risk.',
      minProcessScore: 50,
      minStreakDays: 3,
      maxRiskPct: 3,
    },
  },
  {
    balanceTarget: 1000,
    label: '$1K',
    subtitle: 'The safety floor',
    estimatedWeeks: 8,
    processGate: {
      description: '30 days of capped risk before you add a cent.',
      minProcessScore: 60,
      minStreakDays: 7,
      maxRiskPct: 2,
      minRuleAdherenceDays: 30,
    },
  },
  {
    balanceTarget: 2500,
    label: '$2.5K',
    subtitle: 'Capital can breathe',
    estimatedWeeks: 16,
    processGate: {
      description: 'Two clean months of process before you scale size.',
      minProcessScore: 65,
      minStreakDays: 14,
      maxRiskPct: 2,
      minRuleAdherenceDays: 60,
    },
  },
  {
    balanceTarget: 5000,
    label: '$5K',
    subtitle: 'Strategy unlocked',
    estimatedWeeks: 26,
    processGate: {
      description: '60 days under 2% risk. Balance growth is downstream of behavior.',
      minProcessScore: 70,
      minStreakDays: 21,
      maxRiskPct: 2,
      minRuleAdherenceDays: 60,
      minTradesWithPreFlight: 20,
    },
  },
  {
    balanceTarget: 10000,
    label: '$10K',
    subtitle: 'The real bankroll',
    estimatedWeeks: 40,
    processGate: {
      description: '90 days of disciplined process. This is where most traders relapse.',
      minProcessScore: 75,
      minStreakDays: 30,
      maxRiskPct: 2,
      minRuleAdherenceDays: 90,
      minTradesWithPreFlight: 40,
    },
  },
  {
    balanceTarget: 25000,
    label: '$25K',
    subtitle: 'Prop-firm territory',
    estimatedWeeks: 60,
    processGate: {
      description: '120 days. Process is now identity, not effort.',
      minProcessScore: 80,
      minStreakDays: 60,
      maxRiskPct: 1.5,
      minRuleAdherenceDays: 120,
      minTradesWithPreFlight: 80,
    },
  },
  {
    balanceTarget: 50000,
    label: '$50K',
    subtitle: 'Compounding visible',
    estimatedWeeks: 84,
    processGate: {
      description: '150 days of elite process. Boring is the edge.',
      minProcessScore: 82,
      minStreakDays: 90,
      maxRiskPct: 1.5,
      minRuleAdherenceDays: 150,
      minTradesWithPreFlight: 120,
    },
  },
  {
    balanceTarget: 100000,
    label: '$100K',
    subtitle: 'Inevitable',
    estimatedWeeks: 120,
    processGate: {
      description: 'A career, not a streak. Process is who you are.',
      minProcessScore: 85,
      minStreakDays: 120,
      maxRiskPct: 1,
      minRuleAdherenceDays: 180,
      minTradesWithPreFlight: 200,
    },
  },
];

export function formatMilestoneLabel(balance: number): string {
  if (balance >= 1000) {
    const k = balance / 1000;
    return Number.isInteger(k) ? `$${k}K` : `$${k}K`;
  }
  return `$${balance}`;
}

export function findNextMilestone(
  currentBalance: number,
  milestones: DefaultMilestone[] = DEFAULT_MILESTONES,
): DefaultMilestone | null {
  for (const m of milestones) {
    if (currentBalance < m.balanceTarget) return m;
  }
  return null;
}

export function findCurrentMilestone(
  currentBalance: number,
  milestones: DefaultMilestone[] = DEFAULT_MILESTONES,
): DefaultMilestone | null {
  let current: DefaultMilestone | null = null;
  for (const m of milestones) {
    if (currentBalance >= m.balanceTarget) current = m;
    else break;
  }
  return current;
}

export function milestoneProgress(
  currentBalance: number,
  next: { balanceTarget: number } | null,
  previousBalanceTarget: number,
): number {
  if (!next) return 100;
  const span = next.balanceTarget - previousBalanceTarget;
  if (span <= 0) return 0;
  const done = Math.max(0, currentBalance - previousBalanceTarget);
  return Math.min(100, Math.max(0, Math.round((done / span) * 100)));
}

export function checkProcessGate(
  gate: ProcessGate,
  context: ProcessGateContext,
): ProcessGateResult {
  const completed: string[] = [];
  const remaining: string[] = [];

  if (typeof gate.minProcessScore === 'number' && context.processScore < gate.minProcessScore) {
    remaining.push(`Process Score ${context.processScore}/${gate.minProcessScore}`);
  } else if (typeof gate.minProcessScore === 'number') {
    completed.push(`Process Score ≥ ${gate.minProcessScore}`);
  }

  if (typeof gate.minStreakDays === 'number' && context.currentStreak < gate.minStreakDays) {
    remaining.push(`Process streak ${context.currentStreak}/${gate.minStreakDays} days`);
  } else if (typeof gate.minStreakDays === 'number') {
    completed.push(`${gate.minStreakDays}-day process streak`);
  }

  if (typeof gate.maxRiskPct === 'number' && context.recentMaxRiskPct > gate.maxRiskPct) {
    remaining.push(`Risk ≤ ${gate.maxRiskPct}% (recent max ${context.recentMaxRiskPct}%)`);
  } else if (typeof gate.maxRiskPct === 'number') {
    completed.push(`Risk capped ≤ ${gate.maxRiskPct}%`);
  }

  if (
    typeof gate.minRuleAdherenceDays === 'number' &&
    context.ruleAdherenceDays < gate.minRuleAdherenceDays
  ) {
    remaining.push(`${context.ruleAdherenceDays}/${gate.minRuleAdherenceDays} rule-adherence days`);
  } else if (typeof gate.minRuleAdherenceDays === 'number') {
    completed.push(`${gate.minRuleAdherenceDays} rule-adherence days`);
  }

  if (
    typeof gate.minTradesWithPreFlight === 'number' &&
    context.preFlightTrades < gate.minTradesWithPreFlight
  ) {
    remaining.push(
      `${context.preFlightTrades}/${gate.minTradesWithPreFlight} pre-flight checked trades`,
    );
  } else if (typeof gate.minTradesWithPreFlight === 'number') {
    completed.push(`${gate.minTradesWithPreFlight} pre-flight checked trades`);
  }

  return {
    met: remaining.length === 0,
    reasons: remaining,
    completed,
    remaining,
  };
}

export interface MilestoneRowInput {
  balanceTarget: number;
  label: string;
  subtitle?: string;
  processGate: ProcessGate;
  estimatedWeeks: number;
}

export function buildMilestoneRows(
  currentBalance: number,
  rows: MilestoneRowInput[],
): Array<{
  balanceTarget: number;
  label: string;
  subtitle: string;
  estimatedWeeks: number;
  processGate: ProcessGate;
  isUnlocked: boolean;
  isNext: boolean;
  progress: number;
}> {
  const sorted = [...rows].sort((a, b) => a.balanceTarget - b.balanceTarget);
  let previousTarget = 0;
  let nextAssigned = false;
  return sorted.map((row) => {
    const isUnlocked = currentBalance >= row.balanceTarget;
    const isNext = !isUnlocked && !nextAssigned;
    if (isNext) nextAssigned = true;
    const progress = isUnlocked
      ? 100
      : isNext
        ? milestoneProgress(currentBalance, row, previousTarget)
        : 0;
    previousTarget = row.balanceTarget;
    return {
      balanceTarget: row.balanceTarget,
      label: row.label,
      subtitle: row.subtitle ?? '',
      estimatedWeeks: row.estimatedWeeks,
      processGate: row.processGate,
      isUnlocked,
      isNext,
      progress,
    };
  });
}
