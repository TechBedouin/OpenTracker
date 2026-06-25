"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Calendar, Filter, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  PAIR_LABELS,
  pairEnum,
  type TradeFilters,
} from "@/lib/validators/trade";

const PAIR_VALUES = pairEnum.options;
const PNL_OPTIONS = [
  { value: "all", label: "All P&L" },
  { value: "positive", label: "Winners" },
  { value: "negative", label: "Losers" },
] as const;

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "OPEN", label: "Open" },
  { value: "CLOSED", label: "Closed" },
  { value: "CANCELLED", label: "Cancelled" },
] as const;

const DIRECTION_OPTIONS = [
  { value: "all", label: "Both sides" },
  { value: "LONG", label: "Long only" },
  { value: "SHORT", label: "Short only" },
] as const;

const SORT_OPTIONS = [
  { value: "entryTime:desc", label: "Newest first" },
  { value: "entryTime:asc", label: "Oldest first" },
  { value: "pnl:desc", label: "Highest P&L" },
  { value: "pnl:asc", label: "Lowest P&L" },
  { value: "rr:desc", label: "Highest R" },
] as const;

interface AccountOption {
  id: string;
  name: string;
}

interface SetupOption {
  id: string;
  name: string;
}

interface TradeFiltersBarProps {
  accounts: AccountOption[];
  setups: SetupOption[];
  initialFilters: TradeFilters;
}

function toQueryString(filters: TradeFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      for (const item of value) {
        params.append(key, String(item));
      }
    } else {
      params.set(key, String(value));
    }
  }
  return params.toString();
}

function fromSearchParams(
  searchParams: URLSearchParams
): TradeFilters {
  const filters: TradeFilters = {};
  const pair = searchParams.getAll("pair");
  if (pair.length > 0) {
    filters.pair = pair.filter((p): p is (typeof PAIR_VALUES)[number] =>
      PAIR_VALUES.includes(p as (typeof PAIR_VALUES)[number])
    );
  }
  const direction = searchParams.get("direction");
  if (direction === "LONG" || direction === "SHORT") {
    filters.direction = direction;
  }
  const status = searchParams.get("status");
  if (status === "OPEN" || status === "CLOSED" || status === "CANCELLED") {
    filters.status = status;
  }
  const accountId = searchParams.get("accountId");
  if (accountId) filters.accountId = accountId;
  const setupId = searchParams.get("setupId");
  if (setupId) filters.setupId = setupId;
  const pnlSign = searchParams.get("pnlSign");
  if (pnlSign === "positive" || pnlSign === "negative") {
    filters.pnlSign = pnlSign;
  }
  const dateFrom = searchParams.get("dateFrom");
  if (dateFrom) filters.dateFrom = new Date(dateFrom);
  const dateTo = searchParams.get("dateTo");
  if (dateTo) filters.dateTo = new Date(dateTo);
  const search = searchParams.get("search");
  if (search) filters.search = search;
  const minConfidence = searchParams.get("minConfidence");
  if (minConfidence) filters.minConfidence = Number(minConfidence);
  const maxConfidence = searchParams.get("maxConfidence");
  if (maxConfidence) filters.maxConfidence = Number(maxConfidence);
  const sort = searchParams.get("sort");
  if (
    sort === "entryTime:desc" ||
    sort === "entryTime:asc" ||
    sort === "pnl:desc" ||
    sort === "pnl:asc" ||
    sort === "rr:desc"
  ) {
    filters.sort = sort;
  }
  return filters;
}

export function TradeFiltersBar({
  accounts,
  setups,
  initialFilters,
}: TradeFiltersBarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [filters, setFilters] = React.useState<TradeFilters>(initialFilters);
  const [search, setSearch] = React.useState(initialFilters.search ?? "");

  React.useEffect(() => {
    setFilters(fromSearchParams(new URLSearchParams(searchParams.toString())));
  }, [searchParams]);

  function applyFilters(next: TradeFilters) {
    const query = toQueryString(next);
    const url = query.length > 0 ? `/trades?${query}` : "/trades";
    router.push(url, { scroll: false });
  }

  function updateField<K extends keyof TradeFilters>(
    key: K,
    value: TradeFilters[K]
  ) {
    const next: TradeFilters = { ...filters, [key]: value };
    if (
      value === undefined ||
      value === null ||
      value === "" ||
      (Array.isArray(value) && value.length === 0)
    ) {
      delete next[key];
    }
    setFilters(next);
    applyFilters(next);
  }

  function togglePair(value: (typeof PAIR_VALUES)[number]) {
    const current = filters.pair ?? [];
    const next = current.includes(value)
      ? current.filter((p) => p !== value)
      : [...current, value];
    updateField("pair", next);
  }

  function clearAll() {
    setSearch("");
    router.push("/trades", { scroll: false });
  }

  function onSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateField("search", search.trim() || undefined);
  }

  const activeCount = Object.entries(filters).filter(
    ([key, value]) =>
      key !== "sort" &&
      value !== undefined &&
      value !== null &&
      value !== "" &&
      !(Array.isArray(value) && value.length === 0)
  ).length;

  return (
    <div className="space-y-3 rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-3 backdrop-blur-md">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <form onSubmit={onSearchSubmit} className="flex-1">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes, lessons, tags, pair…"
              className="pl-9"
              aria-label="Search trades"
            />
          </div>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={filters.status ?? "all"}
            onValueChange={(value) =>
              updateField(
                "status",
                value === "all"
                  ? undefined
                  : (value as TradeFilters["status"])
              )
            }
          >
            <SelectTrigger className="w-[150px]" aria-label="Status filter">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((opt) => (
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
                value === "all"
                  ? undefined
                  : (value as TradeFilters["direction"])
              )
            }
          >
            <SelectTrigger className="w-[140px]" aria-label="Direction filter">
              <SelectValue placeholder="Direction" />
            </SelectTrigger>
            <SelectContent>
              {DIRECTION_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={filters.pnlSign ?? "all"}
            onValueChange={(value) =>
              updateField(
                "pnlSign",
                value === "all"
                  ? undefined
                  : (value as TradeFilters["pnlSign"])
              )
            }
          >
            <SelectTrigger className="w-[130px]" aria-label="P&L filter">
              <SelectValue placeholder="P&L" />
            </SelectTrigger>
            <SelectContent>
              {PNL_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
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
              <div className="space-y-1.5">
                <label
                  htmlFor="filter-account"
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
                  <SelectTrigger id="filter-account">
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
                  htmlFor="filter-setup"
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
                  <SelectTrigger id="filter-setup">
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
                      updateField("dateFrom", val ? new Date(val) : undefined);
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
                      updateField("dateTo", val ? new Date(val) : undefined);
                    }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="filter-min"
                    className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    Min conf
                  </label>
                  <Input
                    id="filter-min"
                    type="number"
                    min={1}
                    max={10}
                    value={filters.minConfidence ?? ""}
                    onChange={(e) => {
                      const v = e.target.value;
                      updateField(
                        "minConfidence",
                        v ? Number(v) : undefined
                      );
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="filter-max"
                    className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    Max conf
                  </label>
                  <Input
                    id="filter-max"
                    type="number"
                    min={1}
                    max={10}
                    value={filters.maxConfidence ?? ""}
                    onChange={(e) => {
                      const v = e.target.value;
                      updateField(
                        "maxConfidence",
                        v ? Number(v) : undefined
                      );
                    }}
                  />
                </div>
              </div>
            </PopoverContent>
          </Popover>
          <Select
            value={filters.sort ?? "entryTime:desc"}
            onValueChange={(value) =>
              updateField("sort", value as TradeFilters["sort"])
            }
          >
            <SelectTrigger className="w-[160px]" aria-label="Sort order">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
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
