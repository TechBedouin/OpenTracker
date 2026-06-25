"use client";

import * as React from "react";
import { ArrowLeft, ArrowRight, FileText, GitCommit, Tag as TagIcon, Target } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

export interface SetupVersionView {
  id: string;
  version: number;
  changeNote: string | null;
  createdAt: Date | string;
  snapshot: VersionSnapshot;
}

export interface VersionSnapshot {
  name?: string;
  description?: string | null;
  market?: string;
  session?: string | null;
  htfTimeframe?: string | null;
  ltfTimeframe?: string | null;
  rrTarget?: number | null;
  status?: string;
  rules?: Array<{
    category: string;
    order: number;
    field: string;
    operator: string;
    value: unknown;
    humanText: string;
    required: boolean;
    weight: number;
  }>;
  checklist?: Array<{
    order: number;
    text: string;
    type: string;
    weight: number;
    required: boolean;
    groupLabel: string | null;
  }>;
}

interface SetupHistoryProps {
  versions: SetupVersionView[];
  currentVersion: number;
  className?: string;
}

function formatDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function describeValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return JSON.stringify(value);
}

interface VersionRule {
  category: string;
  order: number;
  field: string;
  operator: string;
  value: unknown;
  humanText: string;
  required: boolean;
  weight: number;
}

interface VersionChecklistItem {
  order: number;
  text: string;
  type: string;
  weight: number;
  required: boolean;
  groupLabel: string | null;
}

function ruleKey(rule: VersionRule): string {
  return `${rule.category}:${rule.field}:${rule.operator}:${describeValue(rule.value)}`;
}

function diffRules(
  prev: VersionRule[] = [],
  next: VersionRule[] = []
): {
  added: VersionRule[];
  removed: VersionRule[];
  modified: Array<{ before: VersionRule; after: VersionRule }>;
} {
  const prevMap = new Map<string, VersionRule>();
  const nextMap = new Map<string, VersionRule>();
  for (const r of prev) prevMap.set(ruleKey(r), r);
  for (const r of next) nextMap.set(ruleKey(r), r);

  const added: VersionRule[] = [];
  const removed: VersionRule[] = [];
  const modified: Array<{ before: VersionRule; after: VersionRule }> = [];

  for (const [key, after] of nextMap.entries()) {
    const before = prevMap.get(key);
    if (!before) {
      added.push(after);
    } else if (before.humanText !== after.humanText || before.weight !== after.weight) {
      modified.push({ before, after });
    }
  }
  for (const [key, before] of prevMap.entries()) {
    if (!nextMap.has(key)) removed.push(before);
  }

  return { added, removed, modified };
}

function diffChecklist(
  prev: VersionChecklistItem[] = [],
  next: VersionChecklistItem[] = []
): {
  added: VersionChecklistItem[];
  removed: VersionChecklistItem[];
} {
  const prevSet = new Set(prev.map((c) => c.text));
  const nextSet = new Set(next.map((c) => c.text));
  return {
    added: next.filter((c) => !prevSet.has(c.text)),
    removed: prev.filter((c) => !nextSet.has(c.text)),
  };
}

export function SetupHistory({ versions, currentVersion, className }: SetupHistoryProps) {
  const [selected, setSelected] = React.useState<number>(
    versions[0]?.version ?? currentVersion
  );
  const selectedVersion = versions.find((v) => v.version === selected);
  const previousVersion = versions.find((v) => v.version === selected + 1);

  if (versions.length === 0) {
    return (
      <Card variant="glass" className={className}>
        <CardContent className="p-6 text-center text-sm text-muted-foreground">
          No version history yet.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className={cn("space-y-4", className)}>
      <Card variant="glass">
        <CardContent className="p-3">
          <ul className="space-y-2">
            {versions.map((version) => {
              const isCurrent = version.version === currentVersion;
              const isSelected = version.version === selected;
              return (
                <li key={version.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(version.version)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg border p-2 text-left transition-colors",
                      isSelected
                        ? "border-primary/40 bg-primary/10"
                        : "border-white/[0.05] bg-zinc-950/40 hover:border-white/15"
                    )}
                  >
                    <GitCommit className="h-4 w-4 text-muted-foreground" />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-foreground">
                          v{version.version}
                        </p>
                        {isCurrent ? (
                          <Badge variant="success" size="sm">
                            Current
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {formatDate(version.createdAt)}
                      </p>
                      {version.changeNote ? (
                        <p className="mt-0.5 text-xs text-foreground/80">
                          {version.changeNote}
                        </p>
                      ) : null}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      {selectedVersion ? (
        <Card variant="glass">
          <CardContent className="space-y-4 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                v{selectedVersion.version} · {formatDate(selectedVersion.createdAt)}
              </h3>
              {previousVersion ? (
                <Badge variant="glass" size="sm">
                  <ArrowLeft className="h-3 w-3" />
                  Diff vs v{previousVersion.version}
                </Badge>
              ) : (
                <Badge variant="glass" size="sm">
                  Initial version
                </Badge>
              )}
            </div>

            {previousVersion ? (
              <DiffView
                previous={previousVersion.snapshot}
                current={selectedVersion.snapshot}
              />
            ) : (
              <SnapshotView snapshot={selectedVersion.snapshot} />
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function SnapshotView({ snapshot }: { snapshot: VersionSnapshot }) {
  return (
    <div className="space-y-3 text-xs">
      <p className="text-sm text-foreground/90">
        {snapshot.description ?? "No description."}
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Field label="Market" value={snapshot.market ?? "—"} />
        <Field label="Session" value={snapshot.session ?? "—"} />
        <Field
          label="Timeframes"
          value={
            snapshot.htfTimeframe && snapshot.ltfTimeframe
              ? `${snapshot.htfTimeframe} → ${snapshot.ltfTimeframe}`
              : "—"
          }
        />
        <Field
          label="R:R"
          value={snapshot.rrTarget ? `${snapshot.rrTarget}R` : "—"}
        />
      </div>
      <Separator />
      <div>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Rules ({snapshot.rules?.length ?? 0})
        </p>
        <ul className="space-y-1.5">
          {(snapshot.rules ?? []).map((rule, idx) => (
            <li
              key={`${rule.category}-${rule.field}-${idx}`}
              className="rounded-md border border-white/[0.04] bg-zinc-950/40 p-2"
            >
              <p className="text-xs text-foreground">{rule.humanText}</p>
              <p className="text-[10px] text-muted-foreground">
                <code className="font-mono">
                  {rule.field} {rule.operator} {describeValue(rule.value)}
                </code>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function DiffView({
  previous,
  current,
}: {
  previous: VersionSnapshot;
  current: VersionSnapshot;
}) {
  const ruleDiff = diffRules(previous.rules ?? [], current.rules ?? []);
  const checklistDiff = diffChecklist(
    previous.checklist ?? [],
    current.checklist ?? []
  );

  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <DiffField
          label="R:R"
          before={previous.rrTarget ? `${previous.rrTarget}R` : "—"}
          after={current.rrTarget ? `${current.rrTarget}R` : "—"}
        />
        <DiffField
          label="Status"
          before={previous.status ?? "—"}
          after={current.status ?? "—"}
        />
        <DiffField
          label="Market"
          before={previous.market ?? "—"}
          after={current.market ?? "—"}
        />
        <DiffField
          label="Session"
          before={previous.session ?? "—"}
          after={current.session ?? "—"}
        />
      </div>

      <Separator />

      <div className="space-y-2">
        <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <Target className="h-3 w-3" /> Rules
        </p>
        {ruleDiff.added.length > 0 ? (
          <ul className="space-y-1">
            {ruleDiff.added.map((rule, idx) => (
              <li
                key={`added-${idx}`}
                className="rounded-md border border-success/30 bg-success/5 p-2 text-xs"
              >
                <p className="text-success">
                  <span className="font-semibold">+ Added</span> {rule.category}: {rule.humanText}
                </p>
              </li>
            ))}
          </ul>
        ) : null}
        {ruleDiff.removed.length > 0 ? (
          <ul className="space-y-1">
            {ruleDiff.removed.map((rule, idx) => (
              <li
                key={`removed-${idx}`}
                className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs"
              >
                <p className="text-destructive">
                  <span className="font-semibold">− Removed</span> {rule.category}: {rule.humanText}
                </p>
              </li>
            ))}
          </ul>
        ) : null}
        {ruleDiff.modified.length > 0 ? (
          <ul className="space-y-1">
            {ruleDiff.modified.map((mod, idx) => (
              <li
                key={`mod-${idx}`}
                className="rounded-md border border-warning/30 bg-warning/5 p-2 text-xs"
              >
                <p className="text-warning">
                  <span className="font-semibold">~ Modified</span> {mod.after.category}
                </p>
                <p className="mt-0.5 text-foreground/80">
                  <span className="line-through opacity-60">{mod.before.humanText}</span>
                  <ArrowRight className="mx-1 inline h-3 w-3" />
                  {mod.after.humanText}
                </p>
              </li>
            ))}
          </ul>
        ) : null}
        {ruleDiff.added.length === 0 &&
        ruleDiff.removed.length === 0 &&
        ruleDiff.modified.length === 0 ? (
          <p className="text-xs text-muted-foreground">No rule changes.</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <FileText className="h-3 w-3" /> Checklist
        </p>
        {checklistDiff.added.length > 0 ? (
          <ul className="space-y-1">
            {checklistDiff.added.map((item, idx) => (
              <li
                key={`c-added-${idx}`}
                className="rounded-md border border-success/30 bg-success/5 p-2 text-xs text-success"
              >
                + {item.text}
              </li>
            ))}
          </ul>
        ) : null}
        {checklistDiff.removed.length > 0 ? (
          <ul className="space-y-1">
            {checklistDiff.removed.map((item, idx) => (
              <li
                key={`c-removed-${idx}`}
                className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive"
              >
                − {item.text}
              </li>
            ))}
          </ul>
        ) : null}
        {checklistDiff.added.length === 0 && checklistDiff.removed.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No checklist changes.
          </p>
        ) : null}
      </div>

      <Separator />

      <div className="space-y-1">
        <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <TagIcon className="h-3 w-3" /> Description
        </p>
        <p className="text-xs text-foreground/90">
          {current.description ?? "No description."}
        </p>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 text-sm text-foreground">{value}</p>
    </div>
  );
}

function DiffField({
  label,
  before,
  after,
}: {
  label: string;
  before: string;
  after: string;
}) {
  const changed = before !== after;
  return (
    <div
      className={cn(
        "rounded-md border p-2",
        changed
          ? "border-warning/30 bg-warning/5"
          : "border-white/[0.05] bg-zinc-950/40"
      )}
    >
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      {changed ? (
        <p className="mt-0.5 text-xs">
          <span className="text-muted-foreground line-through">{before}</span>{" "}
          <ArrowRight className="inline h-3 w-3" />{" "}
          <span className="text-foreground">{after}</span>
        </p>
      ) : (
        <p className="mt-0.5 text-sm text-foreground">{after}</p>
      )}
    </div>
  );
}


