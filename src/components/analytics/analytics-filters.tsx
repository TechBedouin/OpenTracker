"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Calendar, Filter, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  PAIR_LABELS,
  SESSION_LABELS,
  pairEnum,
  sessionEnum,
} from "@/lib/validators/trade";
import { analyticsRangePresetEnum, type AnalyticsFilters } from "@/lib/validators/analytics";

const PAIR_VALUES = pairEnum.options;
const SESSION_VALUES = sessionEnum.options;

const RANGE_OPTIONS: Array<{ value: (typeof analyticsRangePresetEnum.options)[number]; label: string }> = [
  { value: "7D", label: "Last 7 days" },
  { value: "30D", label: "Last 30 days" },
  { value: "90D", label: "Last 90 days" },
  { value: "180D", label: "Last 180 days" },
  { value: "365D", label: "Last 365 days" },
  { value: "YTD", label: "Year to date" },
  { value: "ALL", label: "All time" },
];

interface AccountOption {
  id: string;
  name: string;
}

interface SetupOption {
  id: string;
  name: string;
}

interface AnalyticsFiltersBarProps {
  accounts: AccountOption[];
  setups: SetupOption[];
  initialFilters: AnalyticsFilters;
  initialRange: (typeof analyticsRangePresetEnum.options)[number];
}

function toQueryString(filters: AnalyticsFilters, range: string): string {
  const params = new URLSearchParams();
  params.set("range", range);
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === "") continue;
    if (key === "range") continue;
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      for (const item of value) {
        params.append(key, String(item));
      }
    } else if (value instanceof Date) {
      params.set(key, value.toISOString());
    } else {
      params.set(key, String(value));
    }
  }
  return params.toString();
}

function fromSearchParams(
  searchParams: URLSearchParams
): { filters: AnalyticsFilters; range: (typeof analyticsRangePresetEnum.options)[number] } {
  const rangeRaw = searchParams.get("range");
  const range = (analyticsRangePresetEnum.options.find((r) => r === rangeRaw) ??
    "30D") as (typeof analyticsRangePresetEnum.options)[number];
  const filters: AnalyticsFilters = { range };
  const pair = searchParams.getAll("pair");
  if (pair.length > 0) {
    const filtered = pair.filter((p): p is (typeof PAIR_VALUES)[number] =>
      PAIR_VALUES.includes(p as (typeof PAIR_VALUES)[number])
    );
    if (filtered.length > 0) filters.pair = filtered;
  }
  const session = searchParams.getAll("session");
  if (session.length > 0) {
    const filtered = session.filter((s): s is (typeof SESSION_VALUES)[number] =>
      SESSION_VALUES.includes(s as (typeof SESSION_VALUES)[number])
    );
    if (filtered.length > 0) filters.session = filtered;
  }
  const accountId = searchParams.get("accountId");
  if (accountId) filters.accountId = accountId;
  const setupId = searchParams.get("setupId");
  if (setupId) filters.setupId = setupId;
  const direction = searchParams.get("direction");
  if (direction === "LONG" || direction === "SHORT") {
    filters.direction = direction;
  }
  return { filters, range };
}

export function AnalyticsFiltersBar({
  accounts,
  setups,
  initialFilters,
  initialRange,
}: AnalyticsFiltersBarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [filters, setFilters] = React.useState<AnalyticsFilters>(initialFilters);
  const [range, setRange] = React.useState<(typeof analyticsRangePresetEnum.options)[number]>(initialRange);

  React.useEffect(() => {
    const next = fromSearchParams(new URLSearchParams(searchParams.toString()));
    setFilters(next.filters);
    setRange(next.range);
  }, [searchParams]);

  function applyFilters(nextFilters: AnalyticsFilters, nextRange: (typeof analyticsRangePresetEnum.options)[number]) {
    const query = toQueryString(nextFilters, nextRange);
    router.push(`/analytics${query ? `?${query}` : ""}`, { scroll: false });
  }

  function updateField<K extends keyof AnalyticsFilters>(
    key: K,
    value: AnalyticsFilters[K]
  ) {
    const next: AnalyticsFilters = { ...filters, [key]: value };
    if (
      value === undefined ||
      value === null ||
      value === "" ||
      (Array.isArray(value) && value.length === 0)
    ) {
      delete next[key];
    }
    setFilters(next);
    applyFilters(next, range);
  }

  function updateRange(nextRange: (typeof analyticsRangePresetEnum.options)[number]) {
    setRange(nextRange);
    applyFilters(filters, nextRange);
  }

  function togglePair(value: (typeof PAIR_VALUES)[number]) {
    const current = filters.pair ?? [];
    const next = current.includes(value)
      ? current.filter((p) => p !== value)
      : [...current, value];
    updateField("pair", next.length > 0 ? next : undefined);
  }

  function toggleSession(value: (typeof SESSION_VALUES)[number]) {
    const current = filters.session ?? [];
    const next = current.includes(value)
      ? current.filter((s) => s !== value)
      : [...current, value];
    updateField("session", next.length > 0 ? next : undefined);
  }

  function clearAll() {
    setFilters({ range });
    router.push(`/analytics?range=${range}`, { scroll: false });
  }

  const activeCount = Object.entries(filters).filter(
    ([key, value]) =>
      key !== "range" &&
      value !== undefined &&
      value !== null &&
      value !== "" &&
      !(Array.isArray(value) && value.length === 0)
  ).length;

  return (
    <div className="space-y-3 rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-3 backdrop-blur-md">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Select
          value={range}
          onValueChange={(value) => updateRange(value as (typeof analyticsRangePresetEnum.options)[number])}
        >
          <SelectTrigger className="w-[180px]" aria-label="Date range">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {RANGE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={filters.direction ?? "all"}
          onValueChange={(value) =>
            updateField(
              "direction",
              value === "all" ? undefined : (value as "LONG" | "SHORT")
            )
          }
        >
          <SelectTrigger className="w-[150px]" aria-label="Direction">
            <SelectValue placeholder="Direction" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Both sides</SelectItem>
            <SelectItem value="LONG">Long only</SelectItem>
            <SelectItem value="SHORT">Short only</SelectItem>
          </SelectContent>
        </Select>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="default">
              <Filter className="h-4 w-4" aria-hidden />
              More
              {activeCount > 0 ? (
                <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary/20 px-1 text-[10px] font-semibold text-primary">
                  {activeCount}
                </span>
              ) : null}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 space-y-3">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Pairs
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PAIR_VALUES.map((p) => {
                  const active = (filters.pair ?? []).includes(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => togglePair(p)}
                      className={cn(
                        "rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                        active
                          ? "border-primary/40 bg-primary/15 text-primary"
                          : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"
                      )}
                      aria-pressed={active}
                    >
                      {PAIR_LABELS[p]}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Sessions
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SESSION_VALUES.map((s) => {
                  const active = (filters.session ?? []).includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleSession(s)}
                      className={cn(
                        "rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                        active
                          ? "border-primary/40 bg-primary/15 text-primary"
                          : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"
                      )}
                      aria-pressed={active}
                    >
                      {SESSION_LABELS[s]}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="analytics-account"
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Account
              </label>
              <Select
                value={filters.accountId ?? "all"}
                onValueChange={(value) =>
                  updateField("accountId", value === "all" ? undefined : value)
                }
              >
                <SelectTrigger id="analytics-account">
                  <SelectValue placeholder="All accounts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All accounts</SelectItem>
                  {accounts.map((acc) => (
                    <SelectItem key={acc.id} value={acc.id}>
                      {acc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="analytics-setup"
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Setup
              </label>
              <Select
                value={filters.setupId ?? "all"}
                onValueChange={(value) =>
                  updateField("setupId", value === "all" ? undefined : value)
                }
              >
                <SelectTrigger id="analytics-setup">
                  <SelectValue placeholder="All setups" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All setups</SelectItem>
                  {setups.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="analytics-from"
                  className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  From
                </label>
                <Input
                  id="analytics-from"
                  type="date"
                  value={
                    filters.dateFrom
                      ? filters.dateFrom.toISOString().slice(0, 10)
                      : ""
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    updateField("dateFrom", val ? new Date(val) : undefined);
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="analytics-to"
                  className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  To
                </label>
                <Input
                  id="analytics-to"
                  type="date"
                  value={
                    filters.dateTo
                      ? filters.dateTo.toISOString().slice(0, 10)
                      : ""
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    updateField("dateTo", val ? new Date(val) : undefined);
                  }}
                />
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5" aria-hidden />
          {activeCount === 0
            ? "No filters active"
            : `${activeCount} filter${activeCount === 1 ? "" : "s"} active`}
        </div>
        {activeCount > 0 ? (
          <button
            type="button"
            onClick={clearAll}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="h-3 w-3" aria-hidden />
            Clear all
          </button>
        ) : null}
      </div>
    </div>
  );
}
