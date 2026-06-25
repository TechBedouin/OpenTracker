import type { GoalType, Frequency, GoalCategory } from '@prisma/client';

export interface GoalTemplate {
  id: string;
  title: string;
  description: string;
  type: GoalType;
  target: number | null;
  unit: string | null;
  frequency: Frequency;
  category: GoalCategory;
  successCriteria: string;
  color: string;
  icon: string;
  minAccountBalance: number;
  maxAccountBalance: number | null;
  suggestedDurationDays: number;
  opinionated: boolean;
}

export const SMALL_ACCOUNT_GOAL_LIBRARY: GoalTemplate[] = [
  {
    id: 'sa-no-new-capital-until-1k',
    title: "Don't add capital until $1K",
    description:
      'No deposits until your account reaches $1K from trading alone. Growth must come from the market, not your wallet.',
    type: 'BOOLEAN',
    target: null,
    unit: null,
    frequency: 'DAILY',
    category: 'ANTI_BAD_HABIT',
    successCriteria: 'Zero deposits made while account balance is below $1,000.',
    color: '#10B981',
    icon: 'Shield',
    minAccountBalance: 0,
    maxAccountBalance: 1000,
    suggestedDurationDays: 60,
    opinionated: true,
  },
  {
    id: 'sa-risk-max-1pct',
    title: 'Risk max 1% per trade',
    description:
      'Cap every trade at 1% risk until you string 30 days of rule-following together. Survive first; win later.',
    type: 'VALUE',
    target: 1,
    unit: '%',
    frequency: 'DAILY',
    category: 'ANTI_BAD_HABIT',
    successCriteria: 'Every trade risk ≤ 1% of equity for 30 consecutive days.',
    color: '#F87171',
    icon: 'AlertTriangle',
    minAccountBalance: 0,
    maxAccountBalance: 1000,
    suggestedDurationDays: 30,
    opinionated: true,
  },
  {
    id: 'sa-max-1-trade-per-day',
    title: 'Max 1 trade per day',
    description:
      'Until $2.5K, you take at most one trade per day. Overtrading is how small accounts die.',
    type: 'COUNT',
    target: 1,
    unit: 'trade',
    frequency: 'DAILY',
    category: 'ANTI_BAD_HABIT',
    successCriteria: 'No more than 1 trade entered per day until balance ≥ $2,500.',
    color: '#FBBF24',
    icon: 'Hash',
    minAccountBalance: 0,
    maxAccountBalance: 2500,
    suggestedDurationDays: 60,
    opinionated: true,
  },
  {
    id: 'sa-no-strategy-changes-60d',
    title: 'No strategy changes for 60 days',
    description:
      'Pick your playbook and leave it alone for 60 days. Tweaking is procrastination in disguise.',
    type: 'BOOLEAN',
    target: null,
    unit: null,
    frequency: 'DAILY',
    category: 'PROCESS',
    successCriteria: 'No new setups added or retired for 60 consecutive days.',
    color: '#34D399',
    icon: 'Lock',
    minAccountBalance: 0,
    maxAccountBalance: 1000,
    suggestedDurationDays: 60,
    opinionated: true,
  },
  {
    id: 'sa-no-news-trades-90d',
    title: 'No trading on news events for 90 days',
    description:
      'Skip the first 15 minutes around high-impact news for your first 90 days. Spreads will eat you.',
    type: 'BOOLEAN',
    target: null,
    unit: null,
    frequency: 'DAILY',
    category: 'ANTI_BAD_HABIT',
    successCriteria: 'No trades within 15 min of red-folder news for 90 days.',
    color: '#F472B6',
    icon: 'Newspaper',
    minAccountBalance: 0,
    maxAccountBalance: 1000,
    suggestedDurationDays: 90,
    opinionated: true,
  },
  {
    id: 'sa-mandatory-cooldown',
    title: '60-minute cool-down after any loss',
    description:
      'After a closed loss, wait 60 full minutes before re-entry. Kills the revenge trade at the root.',
    type: 'BOOLEAN',
    target: null,
    unit: null,
    frequency: 'DAILY',
    category: 'ANTI_BAD_HABIT',
    successCriteria: 'No re-entry within 60 minutes of a losing trade.',
    color: '#A78BFA',
    icon: 'Timer',
    minAccountBalance: 0,
    maxAccountBalance: null,
    suggestedDurationDays: 30,
    opinionated: true,
  },
  {
    id: 'sa-morning-ritual-daily',
    title: 'Complete morning ritual every trading day',
    description:
      'Lock the plan before the open: sleep, bias, max trades, risk. No ritual, no trades.',
    type: 'BOOLEAN',
    target: null,
    unit: null,
    frequency: 'DAILY',
    category: 'PROCESS',
    successCriteria: 'Morning ritual completed before first trade, every weekday.',
    color: '#38BDF8',
    icon: 'Sunrise',
    minAccountBalance: 0,
    maxAccountBalance: null,
    suggestedDurationDays: 30,
    opinionated: false,
  },
  {
    id: 'sa-weekly-review-sundays',
    title: 'Weekly review every Sunday',
    description:
      'Five questions, ten minutes. The compounding happens in the review, not the chart.',
    type: 'BOOLEAN',
    target: null,
    unit: null,
    frequency: 'WEEKLY',
    category: 'PROCESS',
    successCriteria: 'Weekly review submitted every Sunday for 12 weeks.',
    color: '#22D3EE',
    icon: 'NotebookPen',
    minAccountBalance: 0,
    maxAccountBalance: null,
    suggestedDurationDays: 84,
    opinionated: false,
  },
  {
    id: 'sa-sleep-7-hours',
    title: 'Sleep 7+ hours before trading',
    description:
      'Tired traders lose money. Log 7+ hours of sleep on trading days and watch your win rate climb.',
    type: 'DURATION',
    target: 7,
    unit: 'hours',
    frequency: 'DAILY',
    category: 'PROCESS',
    successCriteria: 'Sleep ≥ 7 hours on 80% of trading days for 30 days.',
    color: '#818CF8',
    icon: 'Moon',
    minAccountBalance: 0,
    maxAccountBalance: null,
    suggestedDurationDays: 30,
    opinionated: false,
  },
  {
    id: 'sa-journal-every-trade',
    title: 'Journal every trade within 1 hour of close',
    description: 'The lesson fades fast. Write the why within 60 minutes of exiting every trade.',
    type: 'BOOLEAN',
    target: null,
    unit: null,
    frequency: 'DAILY',
    category: 'PROCESS',
    successCriteria: 'Every closed trade has a journal entry within 60 minutes.',
    color: '#2DD4BF',
    icon: 'BookOpen',
    minAccountBalance: 0,
    maxAccountBalance: null,
    suggestedDurationDays: 30,
    opinionated: false,
  },
];

export function getTemplatesForAccount(accountBalance: number): GoalTemplate[] {
  return SMALL_ACCOUNT_GOAL_LIBRARY.filter((template) => {
    const aboveMin = accountBalance >= template.minAccountBalance;
    const belowMax =
      template.maxAccountBalance === null || accountBalance < template.maxAccountBalance;
    return aboveMin && belowMax;
  });
}

export function getOpinionatedTemplates(accountBalance: number): GoalTemplate[] {
  return getTemplatesForAccount(accountBalance).filter((template) => template.opinionated);
}

export function getTemplateById(id: string): GoalTemplate | null {
  return SMALL_ACCOUNT_GOAL_LIBRARY.find((t) => t.id === id) ?? null;
}

export function listAllTemplates(): GoalTemplate[] {
  return [...SMALL_ACCOUNT_GOAL_LIBRARY];
}
