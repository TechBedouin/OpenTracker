"use client";

import * as React from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { SESSION_LABELS } from "@/lib/validators/trade";

export interface TradeSectionRow {
  id: string;
  pair: string;
  pairLabel: string;
  direction: "LONG" | "SHORT";
  session: string;
  entryTime: string;
  exitTime: string | null;
  pnl: number | null;
  pnlR: number | null;
  grade: string | null;
  whyITookThis: string;
}

interface TradeSectionProps {
  trades: TradeSectionRow[];
  currency: string;
  title?: string;
  maxRows?: number;
}

function fmtDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

const GRADE_VARIANT: Record<string, never> = {};

export function ReportSectionTrades({
  trades,
  currency,
  title = "Trades",
  maxRows = 20,
}: TradeSectionProps) {
  const [expanded, setExpanded] = React.useState<string | null>(null);
  const rows = trades.slice(0, maxRows);

  return (
    <Card variant="glass">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Showing {rows.length} of {trades.length} trades in range.
          </p>
        </div>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No trades in this period.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pair</TableHead>
                  <TableHead>Dir</TableHead>
                  <TableHead>Session</TableHead>
                  <TableHead>Entry</TableHead>
                  <TableHead className="text-right">P&L</TableHead>
                  <TableHead className="text-right">R</TableHead>
                  <TableHead>Grade</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((trade) => {
                  const isOpen = trade.pnl === null;
                  const positive = (trade.pnl ?? 0) >= 0;
                  return (
                    <React.Fragment key={trade.id}>
                      <TableRow
                        className="cursor-pointer transition-colors hover:bg-white/[0.03]"
                        onClick={() =>
                          setExpanded((cur) => (cur === trade.id ? null : trade.id))
                        }
                      >
                        <TableCell className="font-medium">
                          {trade.pairLabel}
                        </TableCell>
                        <TableCell>
                          <span
                            className={cn(
                              "inline-flex items-center gap-0.5 text-xs font-medium",
                              trade.direction === "LONG"
                                ? "text-success"
                                : "text-destructive"
                            )}
                          >
                            {trade.direction === "LONG" ? (
                              <ArrowUpRight className="h-3 w-3" aria-hidden />
                            ) : (
                              <ArrowDownRight className="h-3 w-3" aria-hidden />
                            )}
                            {trade.direction === "LONG" ? "Long" : "Short"}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {SESSION_LABELS[trade.session as keyof typeof SESSION_LABELS] ??
                            trade.session}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {fmtDateTime(trade.entryTime)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right font-numeric tabular-nums",
                            isOpen
                              ? "text-muted-foreground"
                              : positive
                                ? "text-success"
                                : "text-destructive"
                          )}
                        >
                          {isOpen
                            ? "open"
                            : `${positive ? "+" : ""}${new Intl.NumberFormat(
                                "en-US",
                                {
                                  style: "currency",
                                  currency,
                                  minimumFractionDigits: 0,
                                  maximumFractionDigits: 0,
                                }
                              ).format(trade.pnl ?? 0)}`}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right font-numeric tabular-nums",
                            isOpen
                              ? "text-muted-foreground"
                              : positive
                                ? "text-success"
                                : "text-destructive"
                          )}
                        >
                          {trade.pnlR === null
                            ? "—"
                            : `${positive ? "+" : ""}${trade.pnlR.toFixed(2)}R`}
                        </TableCell>
                        <TableCell>
                          {trade.grade ? (
                            <Badge
                              variant={
                                (GRADE_VARIANT[trade.grade] as never) ??
                                (trade.grade.startsWith("A")
                                  ? "grade-a"
                                  : trade.grade === "B"
                                    ? "grade-b"
                                    : trade.grade === "C"
                                      ? "grade-c"
                                      : "grade-d")
                              }
                              size="sm"
                            >
                              {trade.grade.replace("A_PLUS", "A+")}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                      {expanded === trade.id ? (
                        <TableRow className="hover:bg-transparent">
                          <TableCell colSpan={7} className="bg-white/[0.02] py-3">
                            <div className="space-y-1.5">
                              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                                Why you took it
                              </div>
                              <p className="text-sm leading-relaxed text-foreground/90">
                                {trade.whyITookThis}
                              </p>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : null}
                    </React.Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
