"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";
import type { SegmentationReport, SegmentationRow } from "@/lib/queries/analytics";
import { PAIR_LABELS, SESSION_LABELS } from "@/lib/validators/trade";
import type { pairEnum, sessionEnum } from "@/lib/validators/trade";

type Segment = keyof SegmentationReport;
type SortKey = "trades" | "winRate" | "totalR" | "avgR" | "profitFactor" | "totalPnl";

interface SegmentationTableProps {
  report: SegmentationReport;
  currency: string;
  isLoading?: boolean;
}

function pairLabel(key: string): string {
  return PAIR_LABELS[key as (typeof pairEnum.options)[number]] ?? key;
}

function sessionLabel(key: string): string {
  return SESSION_LABELS[key as (typeof sessionEnum.options)[number]] ?? key;
}

function labelFor(segment: Segment, key: string): string {
  if (segment === "byPair") return pairLabel(key);
  if (segment === "bySession") return sessionLabel(key);
  return key;
}

interface SegmentTableProps {
  rows: SegmentationRow[];
  currency: string;
  sortKey: SortKey;
  sortDir: "asc" | "desc";
  onSort: (key: SortKey) => void;
  labelMap: (key: string) => string;
  emptyHint?: string;
}

function SortHeader({
  label,
  active,
  dir,
  onClick,
}: {
  label: string;
  active: boolean;
  dir: "asc" | "desc";
  onClick: () => void;
}) {
  const Icon = active ? (dir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1 uppercase tracking-wider",
        active ? "text-foreground" : "text-muted-foreground"
      )}
    >
      {label}
      <Icon className="h-3 w-3" aria-hidden />
    </button>
  );
}

function SegmentTable({
  rows,
  currency,
  sortKey,
  sortDir,
  onSort,
  labelMap,
  emptyHint,
}: SegmentTableProps) {
  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 bg-zinc-950/30 p-6 text-center text-sm text-muted-foreground">
        {emptyHint ?? "No data yet."}
      </div>
    );
  }
  const sorted = [...rows].sort((a, b) => {
    const av = a[sortKey] as number;
    const bv = b[sortKey] as number;
    return sortDir === "asc" ? av - bv : bv - av;
  });

  return (
    <div className="rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-1">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Key</TableHead>
            <TableHead className="text-right">
              <SortHeader
                label="Trades"
                active={sortKey === "trades"}
                dir={sortDir}
                onClick={() => onSort("trades")}
              />
            </TableHead>
            <TableHead className="text-right">
              <SortHeader
                label="Win %"
                active={sortKey === "winRate"}
                dir={sortDir}
                onClick={() => onSort("winRate")}
              />
            </TableHead>
            <TableHead className="text-right">
              <SortHeader
                label="Avg R"
                active={sortKey === "avgR"}
                dir={sortDir}
                onClick={() => onSort("avgR")}
              />
            </TableHead>
            <TableHead className="text-right">
              <SortHeader
                label="PF"
                active={sortKey === "profitFactor"}
                dir={sortDir}
                onClick={() => onSort("profitFactor")}
              />
            </TableHead>
            <TableHead className="text-right">
              <SortHeader
                label="Net"
                active={sortKey === "totalPnl"}
                dir={sortDir}
                onClick={() => onSort("totalPnl")}
              />
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((row) => {
            const positive = row.totalR >= 0;
            return (
              <TableRow key={row.key}>
                <TableCell>
                  <span className="font-medium text-foreground">
                    {labelMap(row.key)}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <Badge variant="outline" size="sm">
                    {formatNumber(row.trades)}
                  </Badge>
                </TableCell>
                <TableCell
                  className={cn(
                    "text-right font-numeric tabular-nums",
                    row.winRate >= 50 ? "text-success" : row.winRate >= 40 ? "text-info" : "text-warning"
                  )}
                >
                  {row.winRate.toFixed(1)}%
                </TableCell>
                <TableCell
                  className={cn(
                    "text-right font-numeric tabular-nums",
                    positive ? "text-success" : "text-destructive"
                  )}
                >
                  {row.avgR >= 0 ? "+" : ""}
                  {row.avgR.toFixed(2)}R
                </TableCell>
                <TableCell className="text-right font-numeric tabular-nums">
                  {row.profitFactor >= 99 ? "∞" : row.profitFactor.toFixed(2)}
                </TableCell>
                <TableCell
                  className={cn(
                    "text-right font-numeric tabular-nums",
                    row.totalPnl >= 0 ? "text-success" : "text-destructive"
                  )}
                >
                  {formatCurrency(row.totalPnl, currency)}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

const TABS: Array<{ value: Segment; label: string }> = [
  { value: "byPair", label: "By Pair" },
  { value: "bySession", label: "By Session" },
  { value: "byDayOfWeek", label: "By DOW" },
  { value: "byHour", label: "By Hour" },
  { value: "bySetup", label: "By Setup" },
  { value: "byDirection", label: "By Direction" },
];

export function SegmentationTable({
  report,
  currency,
  isLoading,
}: SegmentationTableProps) {
  const [activeTab, setActiveTab] = React.useState<Segment>("byPair");
  const [sortKey, setSortKey] = React.useState<SortKey>("totalR");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");

  if (isLoading) {
    return <Skeleton className="h-80 w-full" />;
  }

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => {
          const active = t.value === activeTab;
          return (
            <button
              key={t.value}
              type="button"
              onClick={() => setActiveTab(t.value)}
              className={cn(
                "rounded-md border px-3 py-1 text-xs font-medium transition-colors",
                active
                  ? "border-primary/40 bg-primary/15 text-primary"
                  : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"
              )}
              aria-pressed={active}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <SegmentTable
        rows={report[activeTab]}
        currency={currency}
        sortKey={sortKey}
        sortDir={sortDir}
        onSort={handleSort}
        labelMap={(k) => labelFor(activeTab, k)}
        emptyHint={`No trades in this dimension for the current filters.`}
      />
    </div>
  );
}
