"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  Grid3x3,
  KanbanSquare,
  List as ListIcon,
  Plus,
  Search,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/ui/glass";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { cn, formatPercent } from "@/lib/utils";
import {
  SetupCard,
  type SetupCardData,
  type SetupCardKpis,
} from "@/components/playbook/setup-card";
import {
  MARKET_LABELS,
  SESSION_LABELS,
  setupStatusEnum,
  type SetupFilters,
} from "@/lib/validators/playbook";
import { driftColor, driftLabel, type DriftState } from "@/lib/playbook/drift";
import { SetupAdherenceRing } from "@/components/playbook/setup-adherence-ring";

type ViewMode = "grid" | "list" | "kanban";

const VIEW_STORAGE_KEY = "edge.playbook.view";

interface SetupLibraryProps {
  setups: SetupCardData[];
  filters: SetupFilters;
}

const SORT_OPTIONS = [
  { value: "createdAt:desc", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
  { value: "name:asc", label: "Name A→Z" },
  { value: "name:desc", label: "Name Z→A" },
  { value: "expectancy:desc", label: "Expectancy (high)" },
  { value: "adherence:desc", label: "Adherence (high)" },
  { value: "trades:desc", label: "Most traded" },
] as const;

const MARKET_FILTER_OPTIONS = [
  { value: "all", label: "All markets" },
  ...Object.entries(MARKET_LABELS).map(([value, label]) => ({ value, label })),
] as const;

const SESSION_FILTER_OPTIONS = [
  { value: "all", label: "All sessions" },
  ...Object.entries(SESSION_LABELS).map(([value, label]) => ({ value, label })),
] as const;

function sortSetups(
  setups: SetupCardData[],
  sort: SetupFilters["sort"]
): SetupCardData[] {
  const arr = [...setups];
  switch (sort) {
    case "name:asc":
      return arr.sort((a, b) => a.name.localeCompare(b.name));
    case "name:desc":
      return arr.sort((a, b) => b.name.localeCompare(a.name));
    case "createdAt:asc":
      return arr.sort(
        (a, b) =>
          new Date(a.id).getTime() - new Date(b.id).getTime()
      );
    case "expectancy:desc":
      return arr.sort(
        (a, b) =>
          (b.kpis?.expectancy ?? Number.NEGATIVE_INFINITY) -
          (a.kpis?.expectancy ?? Number.NEGATIVE_INFINITY)
      );
    case "adherence:desc":
      return arr.sort(
        (a, b) =>
          (b.kpis?.adherenceAvg ?? 0) - (a.kpis?.adherenceAvg ?? 0)
      );
    case "trades:desc":
      return arr.sort((a, b) => b.tradeCount - a.tradeCount);
    case "createdAt:desc":
    default:
      return arr;
  }
}

function filterSetups(
  setups: SetupCardData[],
  filters: SetupFilters
): SetupCardData[] {
  return setups.filter((s) => {
    if (filters.market && s.market !== filters.market) return false;
    if (filters.session && s.session !== filters.session) return false;
    if (filters.status && s.status !== filters.status) return false;
    if (filters.search) {
      const q = filters.search.toLowerCase();
      const hay =
        `${s.name} ${s.description ?? ""} ${s.market}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function SetupKanbanColumn({
  label,
  setups,
}: {
  label: string;
  setups: SetupCardData[];
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-white/[0.05] bg-zinc-950/30 p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold tracking-tight text-foreground">
            {label}
          </h3>
          <Badge variant="glass" size="sm">
            {setups.length}
          </Badge>
        </div>
      </div>
      <div className="space-y-2">
        {setups.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            Nothing here.
          </p>
        ) : (
          setups.map((setup) => (
            <Link
              key={setup.id}
              href={`/playbook/${setup.id}`}
              className="block rounded-xl border border-white/[0.05] bg-zinc-900/60 p-3 transition-all duration-base hover:border-white/15 hover:bg-zinc-900/80"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h4 className="truncate text-sm font-semibold tracking-tight text-foreground">
                    {setup.name}
                  </h4>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {MARKET_LABELS[setup.market as keyof typeof MARKET_LABELS] ??
                      setup.market}
                    {setup.session && setup.session !== "ANY"
                      ? ` · ${SESSION_LABELS[setup.session as keyof typeof SESSION_LABELS] ?? setup.session}`
                      : ""}
                  </p>
                </div>
                <SetupAdherenceRing
                  score={Math.round(setup.kpis?.adherenceAvg ?? 0)}
                  size={36}
                  strokeWidth={3}
                  showValue={false}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>
                  {setup.tradeCount} trade{setup.tradeCount === 1 ? "" : "s"}
                </span>
                <span>
                  {setup.kpis
                    ? `${setup.kpis.expectancy >= 0 ? "+" : ""}${setup.kpis.expectancy.toFixed(2)}R`
                    : "—"}
                </span>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}

function SetupListRow({ setup }: { setup: SetupCardData }) {
  const kpis = setup.kpis;
  return (
    <TableRow>
      <TableCell>
        <Link
          href={`/playbook/${setup.id}`}
          className="font-medium text-foreground hover:text-primary"
        >
          {setup.name}
        </Link>
        <div className="mt-0.5 text-[11px] text-muted-foreground">
          {MARKET_LABELS[setup.market as keyof typeof MARKET_LABELS] ??
            setup.market}
          {setup.session && setup.session !== "ANY"
            ? ` · ${SESSION_LABELS[setup.session as keyof typeof SESSION_LABELS] ?? setup.session}`
            : ""}
        </div>
      </TableCell>
      <TableCell>
        <span className="font-numeric tabular-nums">
          {setup.tradeCount}
        </span>
      </TableCell>
      <TableCell>
        <span
          className={cn(
            "font-numeric tabular-nums",
            kpis && kpis.trades > 0 && kpis.winRate >= 0.55
              ? "text-success"
              : kpis && kpis.trades > 0 && kpis.winRate < 0.45
                ? "text-destructive"
                : ""
          )}
        >
          {kpis && kpis.trades > 0
            ? formatPercent(kpis.winRate * 100, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })
            : "—"}
        </span>
      </TableCell>
      <TableCell>
        <span
          className={cn(
            "font-numeric tabular-nums",
            kpis && kpis.trades > 0 && kpis.expectancy > 0
              ? "text-success"
              : kpis && kpis.trades > 0 && kpis.expectancy < 0
                ? "text-destructive"
                : ""
          )}
        >
          {kpis && kpis.trades > 0
            ? `${kpis.expectancy >= 0 ? "+" : ""}${kpis.expectancy.toFixed(2)}R`
            : "—"}
        </span>
      </TableCell>
      <TableCell>
        <span className="font-numeric tabular-nums">
          {kpis && kpis.trades > 0 ? kpis.profitFactor.toFixed(2) : "—"}
        </span>
      </TableCell>
      <TableCell>
        <SetupAdherenceRing
          score={Math.round(kpis?.adherenceAvg ?? 0)}
          size={36}
          strokeWidth={3}
          showValue
        />
      </TableCell>
      <TableCell>
        {setup.drift && setup.drift.driftState !== "HEALTHY" ? (
          <Badge
            variant={
              driftColor(setup.drift.driftState) === "success"
                ? "success"
                : driftColor(setup.drift.driftState) === "warning"
                  ? "warning"
                  : "destructive"
            }
            size="sm"
          >
            {driftLabel(setup.drift.driftState)}
          </Badge>
        ) : (
          <Badge variant="success" size="sm">
            Healthy
          </Badge>
        )}
      </TableCell>
      <TableCell>
        <Badge
          variant={
            setup.status === "ACTIVE"
              ? "success"
              : setup.status === "WATCHLIST"
                ? "warning"
                : "outline"
          }
          size="sm"
        >
          {setup.status === "ACTIVE"
            ? "Active"
            : setup.status === "WATCHLIST"
              ? "Watchlist"
              : "Retired"}
        </Badge>
      </TableCell>
    </TableRow>
  );
}

export function SetupLibrary({ setups, filters }: SetupLibraryProps) {
  const [view, setView] = React.useState<ViewMode>("grid");
  const [localFilters, setLocalFilters] =
    React.useState<SetupFilters>(filters);
  const [search, setSearch] = React.useState(filters.search ?? "");

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = window.localStorage.getItem(VIEW_STORAGE_KEY);
    if (stored === "grid" || stored === "list" || stored === "kanban") {
      setView(stored);
    }
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(VIEW_STORAGE_KEY, view);
  }, [view]);

  const filtered = React.useMemo(
    () => sortSetups(filterSetups(setups, localFilters), localFilters.sort),
    [setups, localFilters]
  );

  const counts = React.useMemo(() => {
    const all = filterSetups(setups, {
      ...localFilters,
      status: undefined,
    });
    return {
      all: all.length,
      active: all.filter((s) => s.status === "ACTIVE").length,
      watchlist: all.filter((s) => s.status === "WATCHLIST").length,
      retired: all.filter((s) => s.status === "RETIRED").length,
    };
  }, [setups, localFilters]);

  function updateFilter<K extends keyof SetupFilters>(
    key: K,
    value: SetupFilters[K]
  ) {
    setLocalFilters((prev) => {
      const next = { ...prev, [key]: value };
      if (
        value === undefined ||
        value === null ||
        value === "" ||
        (Array.isArray(value) && value.length === 0)
      ) {
        delete next[key];
      }
      return next;
    });
  }

  function applySearch() {
    updateFilter("search", search.trim() || undefined);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Tabs
            value={view}
            onValueChange={(value) => setView(value as ViewMode)}
            className="w-auto"
          >
            <TabsList variant="glass">
              <TabsTrigger value="grid" size="sm" aria-label="Grid view">
                <Grid3x3 className="h-3.5 w-3.5" aria-hidden />
              </TabsTrigger>
              <TabsTrigger value="list" size="sm" aria-label="List view">
                <ListIcon className="h-3.5 w-3.5" aria-hidden />
              </TabsTrigger>
              <TabsTrigger value="kanban" size="sm" aria-label="Kanban view">
                <KanbanSquare className="h-3.5 w-3.5" aria-hidden />
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="hidden text-xs text-muted-foreground sm:block">
            {filtered.length} of {setups.length} setup
            {setups.length === 1 ? "" : "s"}
          </div>
        </div>
        <Button asChild>
          <Link href="/playbook/new">
            <Plus className="h-4 w-4" aria-hidden />
            New setup
          </Link>
        </Button>
      </div>

      <GlassCard intensity="low" className="p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              applySearch();
            }}
            className="flex-1"
          >
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search setups…"
                className="pl-9"
                aria-label="Search setups"
              />
            </div>
          </form>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={localFilters.market ?? "all"}
              onValueChange={(value) =>
                updateFilter(
                  "market",
                  value === "all" ? undefined : (value as SetupFilters["market"])
                )
              }
            >
              <SelectTrigger className="w-[160px]" aria-label="Market filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MARKET_FILTER_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={localFilters.session ?? "all"}
              onValueChange={(value) =>
                updateFilter(
                  "session",
                  value === "all"
                    ? undefined
                    : (value as SetupFilters["session"])
                )
              }
            >
              <SelectTrigger className="w-[160px]" aria-label="Session filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SESSION_FILTER_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={localFilters.status ?? "all"}
              onValueChange={(value) => {
                if (value === "all") {
                  updateFilter("status", undefined);
                } else {
                  const parsed = setupStatusEnum.safeParse(value);
                  if (parsed.success) updateFilter("status", parsed.data);
                }
              }}
            >
              <SelectTrigger className="w-[150px]" aria-label="Status filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="WATCHLIST">Watchlist</SelectItem>
                <SelectItem value="RETIRED">Retired</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={localFilters.sort ?? "createdAt:desc"}
              onValueChange={(value) =>
                updateFilter(
                  "sort",
                  value as SetupFilters["sort"]
                )
              }
            >
              <SelectTrigger className="w-[180px]" aria-label="Sort">
                <ArrowUpDown className="mr-1 h-3.5 w-3.5 opacity-60" />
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
      </GlassCard>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" aria-hidden />}
          title={
            setups.length === 0
              ? "Your playbook is empty"
              : "No setups match these filters"
          }
          description={
            setups.length === 0
              ? "Document your first setup. The rules, checklist, and adherence score you define now are the discipline engine for every trade that follows."
              : "Adjust the filters above, or clear them to see all setups."
          }
          action={
            <Button asChild>
              <Link href="/playbook/new">
                <Plus className="h-4 w-4" />
                Create your first setup
              </Link>
            </Button>
          }
          variant="bordered"
        />
      ) : view === "grid" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((setup) => (
            <SetupCard key={setup.id} setup={setup} />
          ))}
        </div>
      ) : view === "list" ? (
        <GlassCard intensity="low" className="overflow-hidden p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Setup</TableHead>
                <TableHead className="text-right">Trades</TableHead>
                <TableHead className="text-right">Win rate</TableHead>
                <TableHead className="text-right">Expectancy</TableHead>
                <TableHead className="text-right">PF</TableHead>
                <TableHead>Adherence</TableHead>
                <TableHead>Drift</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((setup) => (
                <SetupListRow key={setup.id} setup={setup} />
              ))}
            </TableBody>
          </Table>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <SetupKanbanColumn
            label="Active"
            setups={filtered.filter((s) => s.status === "ACTIVE")}
          />
          <SetupKanbanColumn
            label="Watchlist"
            setups={filtered.filter((s) => s.status === "WATCHLIST")}
          />
          <SetupKanbanColumn
            label="Retired"
            setups={filtered.filter((s) => s.status === "RETIRED")}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-2">
          <span>
            <span className="text-foreground">{counts.active}</span> active
          </span>
          <span aria-hidden>·</span>
          <span>
            <span className="text-foreground">{counts.watchlist}</span> watchlist
          </span>
          <span aria-hidden>·</span>
          <span>
            <span className="text-foreground">{counts.retired}</span> retired
          </span>
        </div>
        <span className="inline-flex items-center gap-1">
          <ArrowUp className="h-3 w-3 text-success" />
          <ArrowDown className="h-3 w-3 text-destructive" />
          Process quality over P&L
        </span>
      </div>
    </div>
  );
}

export type { SetupCardData, SetupCardKpis };
export type { DriftState };
