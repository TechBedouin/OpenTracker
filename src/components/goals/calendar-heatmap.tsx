'use client';

import * as React from 'react';
import { CalendarDays } from 'lucide-react';

import { cn } from '@/lib/utils';
import { GlassCard } from '@/components/ui/glass';

export interface HeatmapDay {
  date: string;
  status: 'full' | 'partial' | 'violation' | 'no-trade' | 'empty';
  score: number;
  ritualDone: boolean;
  violation: boolean;
  isNoTradeDay: boolean;
}

interface CalendarHeatmapProps {
  days: HeatmapDay[];
  weeks?: number;
  className?: string;
}

const STATUS_COLOR: Record<HeatmapDay['status'], string> = {
  full: '#10B981',
  partial: '#FBBF24',
  violation: '#F87171',
  'no-trade': '#334155',
  empty: '#1A1A1F',
};

const STATUS_LABEL: Record<HeatmapDay['status'], string> = {
  full: 'Process day',
  partial: 'Traded without ritual',
  violation: 'Rule violation',
  'no-trade': 'No-trade day (respected)',
  empty: 'No data',
};

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const DAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', ''];

interface WeekColumn {
  days: (HeatmapDay | null)[];
  startMonth: number | null;
}

function buildWeeks(days: HeatmapDay[]): WeekColumn[] {
  if (days.length === 0) return [];
  const sorted = [...days].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const first = sorted[0];
  if (!first) return [];
  const firstDow = new Date(first.date).getUTCDay();
  const padded: (HeatmapDay | null)[] = [...Array(firstDow).fill(null), ...sorted];
  const weeks: WeekColumn[] = [];
  for (let i = 0; i < padded.length; i += 7) {
    const slice = padded.slice(i, i + 7);
    while (slice.length < 7) slice.push(null);
    const firstReal = slice.find((d): d is HeatmapDay => d !== null);
    weeks.push({
      days: slice,
      startMonth: firstReal ? new Date(firstReal.date).getUTCMonth() : null,
    });
  }
  return weeks;
}

export function CalendarHeatmap({ days, className }: CalendarHeatmapProps) {
  const weeks = React.useMemo(() => buildWeeks(days), [days]);
  const [hovered, setHovered] = React.useState<{
    day: HeatmapDay;
    x: number;
    y: number;
  } | null>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const counts = React.useMemo(() => {
    const acc: Record<HeatmapDay['status'], number> = {
      full: 0,
      partial: 0,
      violation: 0,
      'no-trade': 0,
      empty: 0,
    };
    for (const d of days) acc[d.status] += 1;
    return acc;
  }, [days]);

  const fullPct =
    days.length > 0 ? Math.round(((counts.full + counts['no-trade']) / days.length) * 100) : 0;

  return (
    <GlassCard className={cn('p-5', className)}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5" />
            365-day process grid
          </p>
          <p className="mt-1 text-sm text-foreground">
            <span className="font-numeric font-semibold tabular-nums">{fullPct}%</span> clean
            process days
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
          {(Object.keys(STATUS_LABEL) as HeatmapDay['status'][]).map((key) => (
            <span key={key} className="flex items-center gap-1">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: STATUS_COLOR[key] }}
              />
              {STATUS_LABEL[key]}
            </span>
          ))}
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative overflow-x-auto scrollbar-thin"
        onMouseLeave={() => setHovered(null)}
      >
        <div className="inline-flex flex-col gap-1">
          <div className="flex gap-[3px] pl-7">
            {weeks.map((week, idx) => {
              const showLabel =
                week.startMonth !== null &&
                (idx === 0 || weeks[idx - 1]?.startMonth !== week.startMonth);
              return (
                <div key={idx} className="w-[12px] text-[9px] text-muted-foreground">
                  {showLabel && week.startMonth !== null
                    ? (MONTH_LABELS[week.startMonth] ?? '')
                    : ''}
                </div>
              );
            })}
          </div>
          <div className="flex gap-[3px]">
            <div className="flex w-6 flex-col gap-[3px]">
              {DAY_LABELS.map((label, i) => (
                <div key={i} className="h-[12px] text-[9px] leading-[12px] text-muted-foreground">
                  {label}
                </div>
              ))}
            </div>
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-[3px]">
                {week.days.map((day, dIdx) => {
                  if (!day) {
                    return (
                      <div key={dIdx} className="h-[12px] w-[12px] rounded-sm bg-transparent" />
                    );
                  }
                  return (
                    <button
                      key={dIdx}
                      type="button"
                      aria-label={`${STATUS_LABEL[day.status]} on ${day.date.slice(0, 10)}`}
                      className={cn(
                        'h-[12px] w-[12px] rounded-sm transition-transform hover:scale-125 hover:ring-1 hover:ring-white/30',
                        day.status === 'no-trade' && 'ring-1 ring-sky-500/30',
                      )}
                      style={{ backgroundColor: STATUS_COLOR[day.status] }}
                      onMouseEnter={(e) => {
                        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                        const containerRect = containerRef.current?.getBoundingClientRect();
                        setHovered({
                          day,
                          x: rect.left - (containerRect?.left ?? 0),
                          y: rect.top - (containerRect?.top ?? 0),
                        });
                      }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {hovered ? (
          <div
            className="pointer-events-none absolute z-10 rounded-md border border-white/[0.08] bg-zinc-950/95 px-2.5 py-1.5 text-[11px] shadow-xl backdrop-blur"
            style={{
              left: Math.min(hovered.x + 16, (containerRef.current?.clientWidth ?? 0) - 140),
              top: hovered.y - 40,
            }}
          >
            <p className="font-medium text-foreground">
              {new Date(hovered.day.date).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                timeZone: 'UTC',
              })}
            </p>
            <p className="text-muted-foreground">
              {STATUS_LABEL[hovered.day.status]} · {hovered.day.score}%
            </p>
          </div>
        ) : null}
      </div>
    </GlassCard>
  );
}
