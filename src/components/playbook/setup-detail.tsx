"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Archive,
  CheckCircle2,
  Edit,
  Eye,
  FileText,
  History,
  ListChecks,
  Loader2,
  Tag as TagIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatPercent } from "@/lib/utils";
import { SetupAdherenceRing } from "@/components/playbook/setup-adherence-ring";
import { SetupRules } from "@/components/playbook/setup-rules";
import { SetupChecklist } from "@/components/playbook/setup-checklist";
import { SetupExamples } from "@/components/playbook/setup-examples";
import { SetupNotes } from "@/components/playbook/setup-notes";
import { SetupHistory } from "@/components/playbook/setup-history";
import { SetupPerformanceView } from "@/components/playbook/setup-performance";
import { ChecklistEvaluator } from "@/components/playbook/checklist-evaluator";
import {
  MARKET_LABELS,
  SESSION_LABELS,
  type ruleCategoryEnum,
  type setupStatusEnum,
  type checklistTypeEnum,
} from "@/lib/validators/playbook";
import type { z } from "zod";
import type { SetupCardKpis } from "@/components/playbook/setup-card";
import type { SetupVersionView } from "@/components/playbook/setup-history";
import type { SetupPerformanceKpis } from "@/lib/playbook/performance";
import { driftColor, driftLabel, type DriftState } from "@/lib/playbook/drift";

type SetupStatus = z.infer<typeof setupStatusEnum>;
type RuleCategory = z.infer<typeof ruleCategoryEnum>;
type ChecklistType = z.infer<typeof checklistTypeEnum>;

export interface SetupDetailRule {
  id: string;
  category: RuleCategory;
  order: number;
  field: string;
  operator: string;
  value: unknown;
  humanText: string;
  required: boolean;
  weight: number;
}

export interface SetupDetailChecklist {
  id: string;
  setupId?: string;
  order: number;
  text: string;
  type: ChecklistType;
  weight: number;
  required: boolean;
  groupLabel: string | null;
}

export interface SetupDetailNote {
  id: string;
  body: string;
  createdAt: Date | string;
}

export interface SetupDetailExample {
  id: string;
  chartId: string;
  outcome: string;
  grade: string | null;
  notes: string | null;
  takenAt: Date | string;
}

interface SetupDetailProps {
  setup: {
    id: string;
    name: string;
    description: string | null;
    market: string;
    session: string | null;
    htfTimeframe: string | null;
    ltfTimeframe: string | null;
    rrTarget: number | null;
    status: SetupStatus;
    currentVersion: number;
    retiredReason: string | null;
    retiredAt: Date | string | null;
    createdAt: Date | string;
    updatedAt: Date | string;
    tags: { id: string; name: string; color: string }[];
    rules: SetupDetailRule[];
    checklist: SetupDetailChecklist[];
    examples: SetupDetailExample[];
    notes: SetupDetailNote[];
    versions: SetupVersionView[];
  };
  performance: {
    kpis: SetupCardKpis & SetupPerformanceKpis;
    drift: { driftState: DriftState; confidence: number; pValue: number; dropMagnitude: number; message: string };
    baseline: { n: number; winRate: number; avgR: number };
    recent: { n: number; winRate: number; trades: number };
  };
}

const STATUS_VARIANT: Record<SetupStatus, "success" | "warning" | "outline"> = {
  ACTIVE: "success",
  WATCHLIST: "warning",
  RETIRED: "outline",
};

const STATUS_LABEL: Record<SetupStatus, string> = {
  ACTIVE: "Active",
  WATCHLIST: "Watchlist",
  RETIRED: "Retired",
};

export function SetupDetail({ setup, performance }: SetupDetailProps) {
  const router = useRouter();
  const [checklistResponses, setChecklistResponses] = React.useState<
    Record<string, boolean | number | string>
  >({});
  const [checklistScore, setChecklistScore] = React.useState(0);
  const [retireOpen, setRetireOpen] = React.useState(false);
  const [retireReason, setRetireReason] = React.useState(setup.retiredReason ?? "");
  const [retiring, setRetiring] = React.useState(false);
  const [checklistTab, setChecklistTab] = React.useState("preview");

  const drift = performance.drift;
  const adherenceScore = performance.kpis.adherenceAvg;

  async function confirmRetire() {
    if (retireReason.trim().length < 3) {
      toast.error("Reason is required");
      return;
    }
    setRetiring(true);
    try {
      const response = await fetch(`/api/playbook/${setup.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "RETIRED",
          retiredReason: retireReason.trim(),
          changeNote: "Retired from detail view",
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        const message =
          (body && typeof body === "object" && "error" in body
            ? String((body as { error: unknown }).error)
            : null) ?? "Failed to retire";
        toast.error(message);
        return;
      }
      toast.success(`${setup.name} retired`);
      setRetireOpen(false);
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error";
      toast.error(message);
    } finally {
      setRetiring(false);
    }
  }

  async function unretire() {
    setRetiring(true);
    try {
      const response = await fetch(`/api/playbook/${setup.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "ACTIVE",
          retiredReason: null,
          changeNote: "Un-retired",
        }),
      });
      if (!response.ok) {
        toast.error("Failed to un-retire");
        return;
      }
      toast.success("Setup reactivated");
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error";
      toast.error(message);
    } finally {
      setRetiring(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-1">
            <Link href="/playbook">
              <ArrowLeft className="h-4 w-4" /> Back to Playbook
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={STATUS_VARIANT[setup.status]} size="lg">
              {STATUS_LABEL[setup.status]}
            </Badge>
            <Badge variant="glass" size="lg">
              {MARKET_LABELS[setup.market as keyof typeof MARKET_LABELS] ??
                setup.market}
            </Badge>
            {setup.session && setup.session !== "ANY" ? (
              <Badge variant="outline" size="lg">
                {SESSION_LABELS[setup.session as keyof typeof SESSION_LABELS] ??
                  setup.session}
              </Badge>
            ) : null}
            {setup.htfTimeframe && setup.ltfTimeframe ? (
              <Badge variant="outline" size="lg">
                {setup.htfTimeframe} → {setup.ltfTimeframe}
              </Badge>
            ) : null}
            {setup.rrTarget ? (
              <Badge variant="glass" size="lg">
                {setup.rrTarget}R target
              </Badge>
            ) : null}
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            {setup.name}
          </h1>
          {setup.description ? (
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              {setup.description}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/playbook/${setup.id}/checklist`}>
              <ListChecks className="h-4 w-4" /> Run checklist
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href={`/playbook/${setup.id}/edit`}>
              <Edit className="h-4 w-4" /> Edit
            </Link>
          </Button>
        </div>
      </div>

      {setup.status === "RETIRED" ? (
        <Alert variant="warning">
          <Archive className="h-4 w-4" />
          <AlertTitle>This setup is retired</AlertTitle>
          <AlertDescription>
            {setup.retiredReason ?? "No reason recorded."}
          </AlertDescription>
          <Button
            size="sm"
            variant="outline"
            className="mt-2 self-start"
            onClick={unretire}
            disabled={retiring}
          >
            Reactivate setup
          </Button>
        </Alert>
      ) : null}

      {drift.driftState !== "HEALTHY" ? (
        <Alert
          variant={driftColor(drift.driftState) === "destructive" ? "destructive" : "warning"}
        >
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>
            {driftLabel(drift.driftState)} edge — {drift.message}
          </AlertTitle>
          <AlertDescription>
            Confidence {(drift.confidence * 100).toFixed(0)}%. Consider
            reviewing the rules or retiring this setup.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Tabs defaultValue="rules" className="w-full">
            <TabsList variant="underline" className="w-full justify-start">
              <TabsTrigger value="rules">
                <FileText className="h-3.5 w-3.5" /> Rules
              </TabsTrigger>
              <TabsTrigger value="checklist">
                <ListChecks className="h-3.5 w-3.5" /> Checklist
              </TabsTrigger>
              <TabsTrigger value="examples">
                <Eye className="h-3.5 w-3.5" /> Examples
              </TabsTrigger>
              <TabsTrigger value="performance">
                <CheckCircle2 className="h-3.5 w-3.5" /> Performance
              </TabsTrigger>
              <TabsTrigger value="history">
                <History className="h-3.5 w-3.5" /> History
              </TabsTrigger>
              <TabsTrigger value="notes">
                <FileText className="h-3.5 w-3.5" /> Notes
              </TabsTrigger>
            </TabsList>

            <TabsContent value="rules" className="space-y-3">
              <SetupRules rules={setup.rules} />
            </TabsContent>

            <TabsContent value="checklist" className="space-y-3">
              <Tabs
                value={checklistTab}
                onValueChange={setChecklistTab}
                className="w-full"
              >
                <TabsList variant="pills" className="w-full justify-start">
                  <TabsTrigger value="preview" size="sm">
                    Preview
                  </TabsTrigger>
                  <TabsTrigger value="fill" size="sm">
                    Fill in
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="preview" className="mt-3">
                  <SetupChecklist
                    items={setup.checklist.map((c) => ({
                      ...c,
                      setupId: setup.id,
                    }))}
                    readOnly
                  />
                </TabsContent>
                <TabsContent value="fill" className="mt-3 space-y-3">
                  <ChecklistEvaluator
                    items={setup.checklist.map((c) => ({
                      ...c,
                      setupId: setup.id,
                    }))}
                    responses={checklistResponses}
                  />
                  <SetupChecklist
                    items={setup.checklist.map((c) => ({
                      ...c,
                      setupId: setup.id,
                    }))}
                    initialResponses={checklistResponses}
                    showLiveScore={false}
                    onChange={(state) => {
                      setChecklistResponses(
                        state.responses as Record<string, boolean | number | string>
                      );
                      setChecklistScore(state.score);
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    Live score: {checklistScore}% — submit via the standalone
                    checklist page when paired with a trade.
                  </p>
                </TabsContent>
              </Tabs>
            </TabsContent>

            <TabsContent value="examples" className="space-y-3">
              <SetupExamples setupId={setup.id} examples={setup.examples} />
            </TabsContent>

            <TabsContent value="performance" className="space-y-3">
              <SetupPerformanceView
                kpis={performance.kpis}
                drift={performance.drift}
                baseline={performance.baseline}
                recent={performance.recent}
              />
            </TabsContent>

            <TabsContent value="history" className="space-y-3">
              <SetupHistory
                versions={setup.versions}
                currentVersion={setup.currentVersion}
              />
            </TabsContent>

            <TabsContent value="notes" className="space-y-3">
              <SetupNotes setupId={setup.id} notes={setup.notes} />
            </TabsContent>
          </Tabs>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-4 lg:self-start">
          <Card variant="glass">
            <CardContent className="space-y-3 p-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Snapshot
              </h3>
              <div className="flex items-center gap-3">
                <SetupAdherenceRing
                  score={Math.round(adherenceScore)}
                  size={72}
                  strokeWidth={6}
                  label="Adherence"
                />
                <div className="flex-1">
                  <p className="font-numeric text-2xl font-semibold tabular-nums">
                    {performance.kpis.trades}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    Trades on this setup
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    WR{" "}
                    {performance.kpis.trades > 0
                      ? formatPercent(performance.kpis.winRate * 100, {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })
                      : "—"}
                  </p>
                </div>
              </div>
              <Separator />
              <dl className="space-y-1.5 text-xs">
                <Row label="Version" value={`v${setup.currentVersion}`} />
                <Row
                  label="Updated"
                  value={new Date(setup.updatedAt).toLocaleDateString()}
                />
                <Row
                  label="Created"
                  value={new Date(setup.createdAt).toLocaleDateString()}
                />
                <Row label="Rules" value={String(setup.rules.length)} />
                <Row label="Checklist" value={String(setup.checklist.length)} />
                <Row label="Examples" value={String(setup.examples.length)} />
              </dl>
            </CardContent>
          </Card>

          {setup.tags.length > 0 ? (
            <Card variant="glass">
              <CardContent className="space-y-2 p-4">
                <h3 className="inline-flex items-center gap-1 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  <TagIcon className="h-3.5 w-3.5" /> Tags
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {setup.tags.map((tag) => (
                    <span
                      key={tag.id}
                      className="inline-flex items-center gap-1 rounded-md border border-white/[0.05] bg-white/[0.02] px-2 py-0.5 text-[10px] text-muted-foreground"
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: tag.color }}
                        aria-hidden
                      />
                      {tag.name}
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : null}

          <Card variant="glass">
            <CardContent className="space-y-3 p-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Actions
              </h3>
              <div className="flex flex-col gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href={`/playbook/${setup.id}/history`}>
                    <History className="h-3.5 w-3.5" /> View history
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href={`/playbook/${setup.id}/checklist`}>
                    <ListChecks className="h-3.5 w-3.5" /> Pre-trade checklist
                  </Link>
                </Button>
                {setup.status === "RETIRED" ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={unretire}
                    disabled={retiring}
                  >
                    {retiring ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    Reactivate
                  </Button>
                ) : (
                  <Dialog open={retireOpen} onOpenChange={setRetireOpen}>
                    <DialogTrigger asChild>
                      <Button variant="destructive" size="sm">
                        <Archive className="h-3.5 w-3.5" /> Retire setup
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Retire {setup.name}?</DialogTitle>
                        <DialogDescription>
                          Capture why. Retirement is a learning artifact, not a
                          failure.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-2">
                        <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                          Reason
                        </label>
                        <Textarea
                          value={retireReason}
                          onChange={(event) => setRetireReason(event.target.value)}
                          className="min-h-[100px]"
                        />
                      </div>
                      <DialogFooter>
                        <Button
                          variant="ghost"
                          onClick={() => setRetireOpen(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="destructive"
                          onClick={confirmRetire}
                          disabled={retiring}
                        >
                          {retiring ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Archive className="h-3.5 w-3.5" />
                          )}
                          Retire
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div
      className={cn(
        "flex items-center justify-between rounded-md border border-white/[0.04] bg-zinc-950/30 px-2 py-1.5"
      )}
    >
      <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
      <dd className="text-xs text-foreground">{value}</dd>
    </div>
  );
}


