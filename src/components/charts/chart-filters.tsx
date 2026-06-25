"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Calendar, Filter, Sparkles, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  PAIR_LABELS,
  SESSION_LABELS,
  DETECTION_SHORT,
  DETECTION_COLORS,
  type chartFiltersSchema,
  type detectedPairEnum,
  type detectedTimeframeEnum,
  type detectedSessionEnum,
  type detectionTypeEnum,
} from "@/lib/validators/chart";
import type { z } from "zod";

const PAIRS = [
  "XAUUSD",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "AUDUSD",
  "USDCAD",
  "NZDUSD",
  "EURJPY",
  "GBPJPY",
  "OTHER",
] as const;

const TIMEFRAMES = [
  "1m",
  "3m",
  "5m",
  "15m",
  "30m",
  "1h",
  "2h",
  "4h",
  "1d",
  "1w",
  "MN",
] as const;

const SESSIONS = ["ASIA", "LONDON", "NY", "OVERLAP", "OTHER"] as const;

const PATTERNS = [
  "BOS",
  "CHOCH",
  "FVG",
  "ORDER_BLOCK",
  "LIQUIDITY_SWEEP",
  "INDUCEMENT",
  "PREMIUM_ZONE",
  "DISCOUNT_ZONE",
  "SESSION_HIGH",
  "SESSION_LOW",
  "SWING_HIGH",
  "SWING_LOW",
] as const;

type ChartFilters = z.infer<typeof chartFiltersSchema>;

interface ChartFiltersBarProps {
  initialFilters: ChartFilters;
  tagOptions?: Array<{ id: string; name: string; color: string | null; category: string }>;
}

function toQuery(filters: ChartFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      for (const item of value) params.append(key, String(item));
    } else {
      params.set(key, String(value));
    }
  }
  return params.toString();
}

function fromQuery(searchParams: URLSearchParams): ChartFilters {
  const filters: ChartFilters = {};
  const pair = searchParams.getAll("pair");
  if (pair.length > 0) filters.pair = pair as ChartFilters["pair"];
  const tf = searchParams.getAll("timeframe");
  if (tf.length > 0) filters.timeframe = tf as ChartFilters["timeframe"];
  const session = searchParams.getAll("session");
  if (session.length > 0) filters.session = session as ChartFilters["session"];
  const tagIds = searchParams.getAll("tagIds");
  if (tagIds.length > 0) filters.tagIds = tagIds;
  const pattern = searchParams.getAll("pattern");
  if (pattern.length > 0) filters.pattern = pattern as ChartFilters["pattern"];
  const aplus = searchParams.get("isAplus");
  if (aplus === "true") filters.isAplus = true;
  const archived = searchParams.get("isArchived");
  if (archived === "true") filters.isArchived = true;
  const trash = searchParams.get("isTrashed");
  if (trash === "true") filters.isTrashed = true;
  const ai = searchParams.get("aiAnalyzed");
  if (ai === "true") filters.aiAnalyzed = true;
  const dateFrom = searchParams.get("dateFrom");
  if (dateFrom) filters.dateFrom = new Date(dateFrom);
  const dateTo = searchParams.get("dateTo");
  if (dateTo) filters.dateTo = new Date(dateTo);
  const sort = searchParams.get("sort");
  if (sort) filters.sort = sort as ChartFilters["sort"];
  const view = searchParams.get("view");
  if (view) filters.view = view as ChartFilters["view"];
  return filters;
}

export function ChartFiltersBar({
  initialFilters,
  tagOptions = [],
}: ChartFiltersBarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [filters, setFilters] = React.useState<ChartFilters>(initialFilters);
  const [confidence, setConfidence] = React.useState<number[]>([0]);

  React.useEffect(() => {
    setFilters(fromQuery(new URLSearchParams(searchParams.toString())));
  }, [searchParams]);

  function apply(next: ChartFilters) {
    const query = toQuery(next);
    const url = query.length > 0 ? `/charts?${query}` : "/charts";
    router.push(url, { scroll: false });
  }

  function update<K extends keyof ChartFilters>(key: K, value: ChartFilters[K]) {
    const next: ChartFilters = { ...filters, [key]: value };
    if (
      value === undefined ||
      value === null ||
      value === "" ||
      (Array.isArray(value) && value.length === 0)
    ) {
      delete next[key];
    }
    setFilters(next);
    apply(next);
  }

  function toggleArrayValue<T extends string>(key: keyof ChartFilters, value: T) {
    const current = (filters[key] as T[] | undefined) ?? [];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    update(key, next as ChartFilters[keyof ChartFilters]);
  }

  function clearAll() {
    router.push("/charts", { scroll: false });
    setConfidence([0]);
  }

  const activeCount = Object.entries(filters).filter(
    ([key, value]) =>
      key !== "sort" &&
      key !== "view" &&
      key !== "take" &&
      key !== "skip" &&
      value !== undefined &&
      value !== null &&
      value !== "" &&
      !(Array.isArray(value) && value.length === 0)
  ).length;

  return (
    <div className="space-y-3 rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-3 backdrop-blur-md">
      <div className="flex flex-wrap items-center gap-2">
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm">
              <Filter className="h-3.5 w-3.5" aria-hidden /> Pair
              {filters.pair && filters.pair.length > 0 ? (
                <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary/20 px-1 text-[10px] font-semibold text-primary">
                  {filters.pair.length}
                </span>
              ) : null}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-72">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Pairs
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PAIRS.map((p) => {
                const active = (filters.pair ?? []).includes(p as z.infer<typeof detectedPairEnum>);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => toggleArrayValue("pair", p)}
                    className={cn(
                      "rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                      active
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"
                    )}
                    aria-pressed={active}
                  >
                    {PAIR_LABELS[p as keyof typeof PAIR_LABELS]}
                  </button>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm">
              <Filter className="h-3.5 w-3.5" aria-hidden /> Timeframe
              {filters.timeframe && filters.timeframe.length > 0 ? (
                <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary/20 px-1 text-[10px] font-semibold text-primary">
                  {filters.timeframe.length}
                </span>
              ) : null}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-72">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Timeframes
            </p>
            <div className="flex flex-wrap gap-1.5">
              {TIMEFRAMES.map((t) => {
                const active = (filters.timeframe ?? []).includes(t as z.infer<typeof detectedTimeframeEnum>);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleArrayValue("timeframe", t)}
                    className={cn(
                      "rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                      active
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"
                    )}
                    aria-pressed={active}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm">
              <Filter className="h-3.5 w-3.5" aria-hidden /> Session
              {filters.session && filters.session.length > 0 ? (
                <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary/20 px-1 text-[10px] font-semibold text-primary">
                  {filters.session.length}
                </span>
              ) : null}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-64">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Sessions
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SESSIONS.map((s) => {
                const active = (filters.session ?? []).includes(s as z.infer<typeof detectedSessionEnum>);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleArrayValue("session", s)}
                    className={cn(
                      "rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                      active
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"
                    )}
                    aria-pressed={active}
                  >
                    {SESSION_LABELS[s as keyof typeof SESSION_LABELS]}
                  </button>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm">
              <Sparkles className="h-3.5 w-3.5" aria-hidden /> Pattern
              {filters.pattern && filters.pattern.length > 0 ? (
                <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary/20 px-1 text-[10px] font-semibold text-primary">
                  {filters.pattern.length}
                </span>
              ) : null}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-72">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Detected patterns
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PATTERNS.map((p) => {
                const active = (filters.pattern ?? []).includes(p as z.infer<typeof detectionTypeEnum>);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => toggleArrayValue("pattern", p)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                      active
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"
                    )}
                    aria-pressed={active}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: DETECTION_COLORS[p as keyof typeof DETECTION_COLORS] }}
                      aria-hidden
                    />
                    {DETECTION_SHORT[p as keyof typeof DETECTION_SHORT]}
                  </button>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm">
              <Calendar className="h-3.5 w-3.5" aria-hidden /> More
              {activeCount > 0 ? (
                <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary/20 px-1 text-[10px] font-semibold text-primary">
                  {activeCount}
                </span>
              ) : null}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 space-y-3">
            {tagOptions.length > 0 ? (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Tags
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {tagOptions.slice(0, 24).map((t) => {
                    const active = (filters.tagIds ?? []).includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggleArrayValue("tagIds", t.id)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                          active
                            ? "border-primary/40 bg-primary/15 text-primary"
                            : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"
                        )}
                        aria-pressed={active}
                        style={
                          active && t.color
                            ? { borderColor: `${t.color}66`, color: t.color }
                            : undefined
                        }
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ background: t.color ?? "#94a3b8" }}
                          aria-hidden
                        />
                        {t.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="filter-from"
                  className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  From
                </label>
                <Input
                  id="filter-from"
                  type="date"
                  value={
                    filters.dateFrom
                      ? filters.dateFrom.toISOString().slice(0, 10)
                      : ""
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    update("dateFrom", val ? new Date(val) : undefined);
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="filter-to"
                  className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  To
                </label>
                <Input
                  id="filter-to"
                  type="date"
                  value={
                    filters.dateTo
                      ? filters.dateTo.toISOString().slice(0, 10)
                      : ""
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    update("dateTo", val ? new Date(val) : undefined);
                  }}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Min AI confidence
              </label>
              <Slider
                value={confidence}
                min={0}
                max={1}
                step={0.05}
                onValueChange={setConfidence}
                onValueCommit={(v) => {
                  if (v[0] === 0) {
                    update("search", filters.search);
                  }
                }}
              />
              <p className="text-[11px] text-muted-foreground">
                {(confidence[0] ?? 0).toFixed(2)}
              </p>
            </div>
            <div className="flex items-center justify-between rounded-md border border-white/10 bg-white/[0.02] px-3 py-2">
              <div>
                <p className="text-sm font-medium">A+ only</p>
                <p className="text-[11px] text-muted-foreground">
                  Show only flagged A+ setups
                </p>
              </div>
              <Switch
                checked={filters.isAplus === true}
                onCheckedChange={(v) => update("isAplus", v ? true : undefined)}
                aria-label="A+ only"
              />
            </div>
            <div className="flex items-center justify-between rounded-md border border-white/10 bg-white/[0.02] px-3 py-2">
              <div>
                <p className="text-sm font-medium">AI analyzed</p>
                <p className="text-[11px] text-muted-foreground">
                  Charts with vision detections
                </p>
              </div>
              <Switch
                checked={filters.aiAnalyzed === true}
                onCheckedChange={(v) =>
                  update("aiAnalyzed", v ? true : undefined)
                }
                aria-label="AI analyzed"
              />
            </div>
            <div className="flex items-center justify-between rounded-md border border-white/10 bg-white/[0.02] px-3 py-2">
              <div>
                <p className="text-sm font-medium">Linked to trade</p>
                <p className="text-[11px] text-muted-foreground">
                  Only charts attached to a trade
                </p>
              </div>
              <Switch
                checked={filters.hasTrades === true}
                onCheckedChange={(v) =>
                  update("hasTrades", v ? true : undefined)
                }
                aria-label="Linked to trade"
              />
            </div>
          </PopoverContent>
        </Popover>
      </div>
      {activeCount > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {filters.pair?.map((p) => (
            <Badge key={p} variant="outline" size="sm">
              {PAIR_LABELS[p as keyof typeof PAIR_LABELS]}
            </Badge>
          ))}
          {filters.timeframe?.map((t) => (
            <Badge key={t} variant="outline" size="sm">
              {t}
            </Badge>
          ))}
          {filters.session?.map((s) => (
            <Badge key={s} variant="outline" size="sm">
              {SESSION_LABELS[s as keyof typeof SESSION_LABELS]}
            </Badge>
          ))}
          {filters.pattern?.map((p) => (
            <Badge key={p} variant="outline" size="sm">
              {DETECTION_SHORT[p as keyof typeof DETECTION_SHORT]}
            </Badge>
          ))}
          {filters.isAplus ? <Badge variant="grade-a" size="sm">A+</Badge> : null}
          {filters.aiAnalyzed ? <Badge variant="info" size="sm">AI</Badge> : null}
          {filters.hasTrades ? <Badge variant="success" size="sm">Linked</Badge> : null}
          {filters.dateFrom ? (
            <Badge variant="outline" size="sm">
              From {filters.dateFrom.toLocaleDateString()}
            </Badge>
          ) : null}
          {filters.dateTo ? (
            <Badge variant="outline" size="sm">
              To {filters.dateTo.toLocaleDateString()}
            </Badge>
          ) : null}
          <button
            type="button"
            onClick={clearAll}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="h-3 w-3" aria-hidden />
            Clear all
          </button>
        </div>
      ) : null}
    </div>
  );
}
