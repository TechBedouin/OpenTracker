export interface StreakLog {
  date: Date;
  completed: boolean;
  isFreezeDay: boolean;
}

export interface StreakResult {
  current: number;
  longest: number;
  freezesUsed: number;
  freezesRemaining: number;
  frozen: boolean;
  lastCompletedAt: Date | null;
}

export interface CalculateStreakInput {
  habitLogs: StreakLog[];
  freezesAvailable: number;
  asOfDate?: Date;
  startDate?: Date;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toUtcMidnight(date: Date): Date {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

function dateKey(date: Date): string {
  return toUtcMidnight(date).toISOString().slice(0, 10);
}

function dayDiff(a: Date, b: Date): number {
  const ua = toUtcMidnight(a).getTime();
  const ub = toUtcMidnight(b).getTime();
  return Math.round((ub - ua) / MS_PER_DAY);
}

function buildCoveredMap(logs: StreakLog[]): Map<string, StreakLog> {
  const map = new Map<string, StreakLog>();
  for (const log of logs) {
    const key = dateKey(log.date);
    const existing = map.get(key);
    if (!existing || log.completed) {
      map.set(key, log);
    }
  }
  return map;
}

export function calculateStreak(input: CalculateStreakInput): StreakResult {
  const asOf = toUtcMidnight(input.asOfDate ?? new Date());
  const startBoundary = input.startDate ? toUtcMidnight(input.startDate) : null;
  const freezesAvailable = Math.max(0, Math.floor(input.freezesAvailable));
  const covered = buildCoveredMap(input.habitLogs);

  let freezesUsed = 0;
  let frozen = false;
  let lastCompletedAt: Date | null = null;

  let remainingFreezes = freezesAvailable;
  let current = 0;

  const todayKey = dateKey(asOf);
  const todayLog = covered.get(todayKey);

  if (todayLog?.completed) {
    current = 1;
    lastCompletedAt = toUtcMidnight(todayLog.date);
  }

  if (current === 0) {
    const cursor = new Date(asOf);
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    let safety = 0;
    while (safety < 365 * 5) {
      safety += 1;
      if (startBoundary && cursor.getTime() < startBoundary.getTime()) {
        break;
      }
      const key = dateKey(cursor);
      const log = covered.get(key);
      if (log?.completed || log?.isFreezeDay) {
        current += 1;
        if (log.isFreezeDay && !log.completed) {
          frozen = true;
        }
        if (log.completed) {
          lastCompletedAt = toUtcMidnight(log.date);
        }
        cursor.setUTCDate(cursor.getUTCDate() - 1);
        continue;
      }

      if (remainingFreezes > 0) {
        remainingFreezes -= 1;
        freezesUsed += 1;
        frozen = true;
        current += 1;
        cursor.setUTCDate(cursor.getUTCDate() - 1);
        continue;
      }
      break;
    }
  } else {
    const cursor = new Date(asOf);
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    let safety = 0;
    while (safety < 365 * 5) {
      safety += 1;
      if (startBoundary && cursor.getTime() < startBoundary.getTime()) {
        break;
      }
      const key = dateKey(cursor);
      const log = covered.get(key);
      if (log?.completed || log?.isFreezeDay) {
        current += 1;
        if (log.isFreezeDay && !log.completed) {
          frozen = true;
        }
        if (log.completed) {
          lastCompletedAt = toUtcMidnight(log.date);
        }
        cursor.setUTCDate(cursor.getUTCDate() - 1);
        continue;
      }

      if (remainingFreezes > 0) {
        remainingFreezes -= 1;
        freezesUsed += 1;
        frozen = true;
        current += 1;
        cursor.setUTCDate(cursor.getUTCDate() - 1);
        continue;
      }
      break;
    }
  }

  const longest = computeLongest(covered, startBoundary);

  return {
    current,
    longest: Math.max(longest, current),
    freezesUsed,
    freezesRemaining: remainingFreezes,
    frozen,
    lastCompletedAt,
  };
}

function computeLongest(covered: Map<string, StreakLog>, startBoundary: Date | null): number {
  const coveredDates: Date[] = [];
  for (const log of covered.values()) {
    if (startBoundary && toUtcMidnight(log.date) < startBoundary) {
      continue;
    }
    if (log.completed || log.isFreezeDay) {
      coveredDates.push(toUtcMidnight(log.date));
    }
  }
  if (coveredDates.length === 0) return 0;
  coveredDates.sort((a, b) => a.getTime() - b.getTime());

  let best = 1;
  let run = 1;
  for (let i = 1; i < coveredDates.length; i += 1) {
    const diff = dayDiff(coveredDates[i - 1]!, coveredDates[i]!);
    if (diff === 1) {
      run += 1;
      best = Math.max(best, run);
    } else {
      run = 1;
    }
  }
  return best;
}

export interface StreakMilestone {
  days: number;
  label: string;
  emoji: string;
}

export const STREAK_MILESTONES: StreakMilestone[] = [
  { days: 3, label: '3-day rhythm', emoji: '✦' },
  { days: 7, label: '1-week streak', emoji: '✦' },
  { days: 14, label: '2-week streak', emoji: '✦✦' },
  { days: 30, label: '1-month streak', emoji: '✦✦' },
  { days: 60, label: '2-month streak', emoji: '✦✦✦' },
  { days: 100, label: 'Centurion', emoji: '✦✦✦' },
];

export function nextStreakMilestone(current: number): StreakMilestone | null {
  for (const milestone of STREAK_MILESTONES) {
    if (current < milestone.days) return milestone;
  }
  return null;
}

export function isStreakMilestoneHit(previous: number, current: number): StreakMilestone | null {
  for (const milestone of STREAK_MILESTONES) {
    if (previous < milestone.days && current >= milestone.days) {
      return milestone;
    }
  }
  return null;
}
