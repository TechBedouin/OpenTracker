"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Hash,
  Loader2,
  Save,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { cn, formatCurrency } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { ConfidenceSelector } from "@/components/trades/confidence-selector";
import { ScreenshotUpload, type UploadedScreenshot } from "@/components/trades/screenshot-upload";
import { WhyITookThis } from "@/components/trades/why-i-took-this";

import {
  BIAS_LABELS,
  DIRECTION_LABELS,
  EMOTION_LABELS,
  PAIR_LABELS,
  SESSION_LABELS,
  type CreateTradeInput,
  createTradeSchema,
} from "@/lib/validators/trade";

const PAIR_OPTIONS = [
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

const SESSION_OPTIONS = [
  "ASIA",
  "LONDON",
  "NY",
  "OVERLAP",
  "OTHER",
] as const;

const EMOTION_OPTIONS = [
  "CALM",
  "FOCUSED",
  "CONFIDENT",
  "FOMO",
  "ANXIOUS",
  "REVENGE",
  "BORED",
  "EUPHORIC",
  "DISAPPOINTED",
  "NEUTRAL",
] as const;

const BIAS_OPTIONS = ["BULLISH", "BEARISH", "NEUTRAL"] as const;

const PRE_FLIGHT_ITEMS = [
  { id: "htf", label: "HTF bias identified and aligns with direction" },
  { id: "ltf", label: "LTF setup is visible on the chart" },
  { id: "sl", label: "Stop-loss is defined and below/above structure" },
  { id: "rr", label: "Risk:Reward is at least 1:2" },
] as const;

const COMMON_LTF_TAGS = [
  "OB",
  "FVG",
  "BOS",
  "CHoCH",
  "Liquidity Sweep",
  "IFVG",
  "Mitigation",
  "Discount",
  "Premium",
];

const TAG_REGEX = /^[a-zA-Z0-9 _-]{1,40}$/;

interface AccountOption {
  id: string;
  name: string;
  currency: string;
  currentBalance: number | null;
}

interface SetupOption {
  id: string;
  name: string;
}

interface TradeFormProps {
  mode: "create" | "edit";
  tradeId?: string;
  defaultValues: Partial<CreateTradeInput>;
  initialScreenshots?: UploadedScreenshot[];
  accounts: AccountOption[];
  setups: SetupOption[];
  recentTags: string[];
  preFilledTags?: string[];
  preFilledLtfSetup?: string[];
  submitEndpoint?: string;
  redirectOnSuccess?: (id: string) => string;
}

type FormValues = CreateTradeInput;

function inferSession(): (typeof SESSION_OPTIONS)[number] {
  const hour = new Date().getUTCHours();
  if (hour >= 0 && hour < 7) return "ASIA";
  if (hour >= 7 && hour < 12) return "LONDON";
  if (hour >= 12 && hour < 16) return "OVERLAP";
  if (hour >= 16 && hour < 21) return "NY";
  return "OTHER";
}

function toDecimalString(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  return value.toString();
}

function computeRrPlanned(input: {
  direction: "LONG" | "SHORT";
  entry: string;
  stopLoss: string;
  takeProfit: string;
}): number | null {
  const entry = Number(input.entry);
  const sl = Number(input.stopLoss);
  const tp = Number(input.takeProfit);
  if (!Number.isFinite(entry) || !Number.isFinite(sl) || !Number.isFinite(tp)) {
    return null;
  }
  if (entry === sl) return null;
  const slDist = Math.abs(entry - sl);
  const tpDist = input.direction === "LONG" ? tp - entry : entry - tp;
  if (slDist === 0) return null;
  return tpDist / slDist;
}

function computeRiskAmount(input: {
  entry: string;
  stopLoss: string;
  lotSize: string;
  pair: string;
}): number {
  const entry = Number(input.entry);
  const sl = Number(input.stopLoss);
  const lot = Number(input.lotSize);
  if (!Number.isFinite(entry) || !Number.isFinite(sl) || !Number.isFinite(lot)) {
    return 0;
  }
  const pipMultiplier =
    input.pair === "XAUUSD"
      ? 10
      : input.pair === "USDJPY" ||
        input.pair === "EURJPY" ||
        input.pair === "GBPJPY"
      ? 1000
      : 100000;
  return Math.abs(entry - sl) * lot * pipMultiplier;
}

function computePnlFromInputs(input: {
  direction: "LONG" | "SHORT";
  entry: string;
  exit: string | null;
  lotSize: string;
  pair: string;
}): number | null {
  if (!input.exit) return null;
  const entry = Number(input.entry);
  const exit = Number(input.exit);
  const lot = Number(input.lotSize);
  if (!Number.isFinite(entry) || !Number.isFinite(exit) || !Number.isFinite(lot)) {
    return null;
  }
  const pipMultiplier =
    input.pair === "XAUUSD"
      ? 10
      : input.pair === "USDJPY" ||
        input.pair === "EURJPY" ||
        input.pair === "GBPJPY"
      ? 1000
      : 100000;
  const diff = input.direction === "LONG" ? exit - entry : entry - exit;
  return diff * lot * pipMultiplier;
}

function computeRMultiple(input: {
  pnl: number | null;
  riskAmount: number;
}): number | null {
  if (input.pnl === null || !Number.isFinite(input.pnl)) return null;
  if (input.riskAmount <= 0) return null;
  return input.pnl / input.riskAmount;
}

type LetterGrade = "A_PLUS" | "A" | "B" | "C" | "D" | "F";

function autoGrade(input: {
  preFlightPassed: boolean;
  confidenceEntry: number;
  pnlR: number | null;
}): LetterGrade {
  if (!input.preFlightPassed || input.confidenceEntry <= 3) return "F";
  if (input.preFlightPassed && input.confidenceEntry >= 7 && (input.pnlR ?? 0) >= 1) {
    return "A_PLUS";
  }
  if (input.preFlightPassed && input.confidenceEntry >= 5) return "A";
  if (input.preFlightPassed) return "B";
  if (input.confidenceEntry >= 5) return "C";
  return "D";
}

function buildDefaultLtfSetup(seed: string[] | undefined, fallback: string[]): string[] {
  if (seed && seed.length > 0) return seed;
  return fallback;
}

export function TradeForm({
  mode,
  tradeId,
  defaultValues,
  initialScreenshots = [],
  accounts,
  setups,
  recentTags,
  preFilledTags,
  preFilledLtfSetup,
  submitEndpoint,
  redirectOnSuccess,
}: TradeFormProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [preFlightOpen, setPreFlightOpen] = React.useState(false);
  const [preFlightChecks, setPreFlightChecks] = React.useState<Record<string, boolean>>(
    () => Object.fromEntries(PRE_FLIGHT_ITEMS.map((item) => [item.id, false]))
  );
  const [preFlightSkipped, setPreFlightSkipped] = React.useState(false);
  const [skipReason, setSkipReason] = React.useState("");
  const [tagInput, setTagInput] = React.useState("");
  const [ltfInput, setLtfInput] = React.useState("");
  const [screenshots, setScreenshots] = React.useState<UploadedScreenshot[]>(initialScreenshots);

  const accountCurrency = React.useMemo(() => {
    if (defaultValues.accountId) {
      const acc = accounts.find((a) => a.id === defaultValues.accountId);
      if (acc) return acc.currency;
    }
    return accounts[0]?.currency ?? "USD";
  }, [defaultValues.accountId, accounts]);

  const accountBalance = React.useMemo(() => {
    if (defaultValues.accountId) {
      const acc = accounts.find((a) => a.id === defaultValues.accountId);
      if (acc?.currentBalance !== null && acc?.currentBalance !== undefined) {
        return Number(acc.currentBalance);
      }
    }
    return null;
  }, [defaultValues.accountId, accounts]);

  const form = useForm<FormValues>({
    resolver: zodResolver(createTradeSchema),
    defaultValues: {
      accountId: defaultValues.accountId ?? accounts[0]?.id ?? "",
      setupId: defaultValues.setupId ?? null,
      pair: defaultValues.pair ?? "XAUUSD",
      direction: defaultValues.direction ?? "LONG",
      session: defaultValues.session ?? inferSession(),
      status: defaultValues.status ?? "OPEN",
      entry: toDecimalString(defaultValues.entry) || "",
      stopLoss: toDecimalString(defaultValues.stopLoss) || "",
      takeProfit: defaultValues.takeProfit ? toDecimalString(defaultValues.takeProfit) : "",
      exit: defaultValues.exit ? toDecimalString(defaultValues.exit) : "",
      lotSize: toDecimalString(defaultValues.lotSize) || "0.10",
      riskPct: toDecimalString(defaultValues.riskPct) || "1.00",
      riskAmount: defaultValues.riskAmount ? toDecimalString(defaultValues.riskAmount) : "",
      rrPlanned: defaultValues.rrPlanned ? toDecimalString(defaultValues.rrPlanned) : "",
      rrActual: defaultValues.rrActual ? toDecimalString(defaultValues.rrActual) : "",
      pips: defaultValues.pips ? toDecimalString(defaultValues.pips) : "",
      pnl: defaultValues.pnl ? toDecimalString(defaultValues.pnl) : "",
      pnlR: defaultValues.pnlR ? toDecimalString(defaultValues.pnlR) : "",
      htfBias: defaultValues.htfBias ?? "BULLISH",
      ltfSetup: buildDefaultLtfSetup(
        preFilledLtfSetup ?? defaultValues.ltfSetup,
        preFilledLtfSetup ?? []
      ),
      whyITookThis: defaultValues.whyITookThis ?? "",
      confidenceEntry: defaultValues.confidenceEntry ?? 7,
      emotionEntry: defaultValues.emotionEntry ?? "FOCUSED",
      emotionMid: defaultValues.emotionMid ?? null,
      emotionClose: defaultValues.emotionClose ?? null,
      regretScore: defaultValues.regretScore ?? null,
      wouldTakeAgain: defaultValues.wouldTakeAgain ?? null,
      lessonsLearned: defaultValues.lessonsLearned ?? "",
      tags: preFilledTags ?? defaultValues.tags ?? [],
      preFlightPassed: defaultValues.preFlightPassed ?? false,
      preFlightSkips: defaultValues.preFlightSkips,
      grade: defaultValues.grade ?? null,
      entryTime: defaultValues.entryTime ?? new Date(),
      exitTime: defaultValues.exitTime ?? null,
    } as FormValues,
  });

  const watched = form.watch();

  const liveRiskAmount = React.useMemo(
    () =>
      computeRiskAmount({
        entry: watched.entry,
        stopLoss: watched.stopLoss,
        lotSize: watched.lotSize,
        pair: watched.pair,
      }),
    [watched.entry, watched.stopLoss, watched.lotSize, watched.pair]
  );

  const liveRiskPct = React.useMemo(() => {
    if (!accountBalance || accountBalance <= 0) return 0;
    return (liveRiskAmount / accountBalance) * 100;
  }, [liveRiskAmount, accountBalance]);

  const liveRr = React.useMemo(
    () =>
      computeRrPlanned({
        direction: watched.direction,
        entry: watched.entry,
        stopLoss: watched.stopLoss,
        takeProfit: watched.takeProfit ?? "",
      }),
    [watched.direction, watched.entry, watched.stopLoss, watched.takeProfit]
  );

  const livePnl = React.useMemo(
    () =>
      computePnlFromInputs({
        direction: watched.direction,
        entry: watched.entry,
        exit: watched.exit ? watched.exit : null,
        lotSize: watched.lotSize,
        pair: watched.pair,
      }),
    [watched.direction, watched.entry, watched.exit, watched.lotSize, watched.pair]
  );

  const liveRMultiple = React.useMemo(
    () => computeRMultiple({ pnl: livePnl, riskAmount: liveRiskAmount }),
    [livePnl, liveRiskAmount]
  );

  React.useEffect(() => {
    if (liveRr !== null) {
      form.setValue("rrPlanned", liveRr.toFixed(2), { shouldDirty: true });
    }
    if (liveRiskAmount > 0) {
      form.setValue("riskAmount", liveRiskAmount.toFixed(2), {
        shouldDirty: true,
      });
    }
  }, [liveRr, liveRiskAmount, form]);

  React.useEffect(() => {
    if (watched.exit) {
      if (livePnl !== null) {
        form.setValue("pnl", livePnl.toFixed(2), { shouldDirty: true });
      }
      if (liveRMultiple !== null) {
        form.setValue("pnlR", liveRMultiple.toFixed(2), { shouldDirty: true });
      }
    }
  }, [watched.exit, livePnl, liveRMultiple, form]);

  function addTag(tag: string) {
    const trimmed = tag.trim().replace(/^#/, "");
    if (!TAG_REGEX.test(trimmed)) {
      toast.error("Tags can only include letters, numbers, spaces, _ and -");
      return;
    }
    const current = form.getValues("tags") ?? [];
    if (current.includes(trimmed)) {
      toast.info("Tag already added");
      return;
    }
    form.setValue("tags", [...current, trimmed], { shouldDirty: true });
    setTagInput("");
  }

  function removeTag(tag: string) {
    const current = form.getValues("tags") ?? [];
    form.setValue(
      "tags",
      current.filter((t) => t !== tag),
      { shouldDirty: true }
    );
  }

  function addLtfTag(value: string) {
    const trimmed = value.trim();
    if (!trimmed) return;
    const current = form.getValues("ltfSetup") ?? [];
    if (current.includes(trimmed)) {
      toast.info("Already on the list");
      return;
    }
    form.setValue("ltfSetup", [...current, trimmed], { shouldDirty: true });
    setLtfInput("");
  }

  function removeLtfTag(value: string) {
    const current = form.getValues("ltfSetup") ?? [];
    form.setValue(
      "ltfSetup",
      current.filter((t) => t !== value),
      { shouldDirty: true }
    );
  }

  function setLtfFromCommon(tag: string) {
    addLtfTag(tag);
  }

  const whyLength = (watched.whyITookThis ?? "").length;
  const canSubmit = whyLength >= 50;

  function runPreFlight() {
    const errors = form.formState.errors;
    if (Object.keys(errors).length > 0) {
      void form.trigger();
      return;
    }
    if (!canSubmit) {
      form.setError("whyITookThis", {
        type: "manual",
        message: "Add at least 50 characters to the 'why' field",
      });
      return;
    }
    setPreFlightOpen(true);
  }

  async function finalizeSubmit(overrides?: {
    preFlightPassed: boolean;
    preFlightSkips: FormValues["preFlightSkips"];
  }) {
    setSubmitting(true);
    try {
      const baseValues = form.getValues();
      const grade = autoGrade({
        preFlightPassed: overrides?.preFlightPassed ?? baseValues.preFlightPassed,
        confidenceEntry: baseValues.confidenceEntry,
        pnlR: baseValues.pnlR ? Number(baseValues.pnlR) : null,
      });
      const values: FormValues = {
        ...baseValues,
        grade,
        preFlightPassed: overrides?.preFlightPassed ?? baseValues.preFlightPassed,
        preFlightSkips: overrides?.preFlightSkips ?? baseValues.preFlightSkips,
      };
      const url =
        submitEndpoint ??
        (mode === "create" ? "/api/trades" : `/api/trades/${tradeId}`);
      const method = mode === "create" ? "POST" : "PATCH";
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!response.ok) {
        const err = (await response.json().catch(() => null)) as
          | { error?: string; issues?: unknown }
          | null;
        const message = err?.error ?? "Could not save trade";
        if (err?.issues) {
          toast.error(message, {
            description: "Check the highlighted fields",
          });
        } else {
          toast.error(message);
        }
        return;
      }
      const payload = (await response.json()) as { trade: { id: string } };
      toast.success(mode === "create" ? "Trade logged" : "Trade updated");
      const target = redirectOnSuccess
        ? redirectOnSuccess(payload.trade.id)
        : mode === "create"
        ? `/trades/${payload.trade.id}`
        : `/trades/${payload.trade.id}`;
      router.push(target);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Save failed";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  function confirmPreFlight() {
    const passed = PRE_FLIGHT_ITEMS.every((item) => preFlightChecks[item.id]);
    const skips = PRE_FLIGHT_ITEMS.filter((item) => !preFlightChecks[item.id]).map(
      (item) => ({ item: item.id, checked: false })
    );
    setPreFlightOpen(false);
    void finalizeSubmit({
      preFlightPassed: passed,
      preFlightSkips: passed ? undefined : skips,
    });
  }

  function skipPreFlight() {
    setPreFlightOpen(false);
    if (!skipReason.trim()) {
      toast.error("Please add a reason for skipping the pre-flight");
      return;
    }
    setPreFlightSkipped(true);
    void finalizeSubmit({
      preFlightPassed: false,
      preFlightSkips: PRE_FLIGHT_ITEMS.map((item) => ({
        item: item.id,
        checked: preFlightChecks[item.id] ?? false,
        reason: skipReason.trim(),
      })),
    });
  }

  return (
    <Form {...form}>
      <form className="space-y-6" noValidate>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Account &amp; instrument</CardTitle>
            <CardDescription>
              Where the trade lives and what you&apos;re trading.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="accountId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Account</FormLabel>
                  <FormControl>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value ?? ""}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select account" />
                      </SelectTrigger>
                      <SelectContent>
                        {accounts.map((acc) => (
                          <SelectItem key={acc.id} value={acc.id}>
                            {acc.name}
                            {acc.currentBalance !== null &&
                            acc.currentBalance !== undefined
                              ? ` · ${formatCurrency(
                                  Number(acc.currentBalance),
                                  acc.currency
                                )}`
                              : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="pair"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Pair</FormLabel>
                  <FormControl>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PAIR_OPTIONS.map((p) => (
                          <SelectItem key={p} value={p}>
                            {PAIR_LABELS[p]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="direction"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Direction</FormLabel>
                  <FormControl>
                    <div className="grid grid-cols-2 gap-2">
                      {(["LONG", "SHORT"] as const).map((dir) => {
                        const active = field.value === dir;
                        return (
                          <button
                            key={dir}
                            type="button"
                            onClick={() => field.onChange(dir)}
                            className={cn(
                              "inline-flex h-12 items-center justify-center gap-2 rounded-md border text-sm font-semibold transition-colors",
                              active && dir === "LONG"
                                ? "border-success/40 bg-success/15 text-success"
                                : active && dir === "SHORT"
                                ? "border-destructive/40 bg-destructive/15 text-destructive"
                                : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"
                            )}
                            aria-pressed={active}
                          >
                            {dir === "LONG" ? (
                              <TrendingUp className="h-4 w-4" aria-hidden />
                            ) : (
                              <TrendingDown className="h-4 w-4" aria-hidden />
                            )}
                            {DIRECTION_LABELS[dir]}
                          </button>
                        );
                      })}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="session"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Session</FormLabel>
                  <FormControl>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SESSION_OPTIONS.map((s) => (
                          <SelectItem key={s} value={s}>
                            {SESSION_LABELS[s]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormDescription>
                    Auto-suggested from your local time. Override if needed.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="setupId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Setup (optional)</FormLabel>
                  <FormControl>
                    <Select
                      onValueChange={(value) =>
                        field.onChange(value === "none" ? null : value)
                      }
                      value={field.value ?? "none"}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Ad-hoc trade" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Ad-hoc trade</SelectItem>
                        {setups.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="htfBias"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>HTF bias</FormLabel>
                  <FormControl>
                    <div className="grid grid-cols-3 gap-2">
                      {BIAS_OPTIONS.map((bias) => {
                        const active = field.value === bias;
                        return (
                          <button
                            key={bias}
                            type="button"
                            onClick={() => field.onChange(bias)}
                            className={cn(
                              "inline-flex h-10 items-center justify-center rounded-md border text-xs font-semibold uppercase tracking-wider transition-colors",
                              active && bias === "BULLISH"
                                ? "border-success/40 bg-success/15 text-success"
                                : active && bias === "BEARISH"
                                ? "border-destructive/40 bg-destructive/15 text-destructive"
                                : active
                                ? "border-white/30 bg-white/[0.06] text-foreground"
                                : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"
                            )}
                            aria-pressed={active}
                          >
                            {BIAS_LABELS[bias]}
                          </button>
                        );
                      })}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Setup &amp; levels</CardTitle>
            <CardDescription>
              The mechanical part. Entry, stop, target, sizing.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <FormField
              control={form.control}
              name="entry"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Entry</FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      inputMode="decimal"
                      placeholder="1.08765"
                      autoFocus
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="stopLoss"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Stop loss</FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      inputMode="decimal"
                      placeholder="1.08500"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="takeProfit"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Take profit (optional)</FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      inputMode="decimal"
                      placeholder="1.09250"
                      value={field.value ?? ""}
                      onChange={(e) =>
                        field.onChange(e.target.value === "" ? "" : e.target.value)
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="lotSize"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Lot size</FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      inputMode="decimal"
                      step="0.01"
                      placeholder="0.10"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="riskPct"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Risk %</FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      inputMode="decimal"
                      step="0.1"
                      placeholder="1.0"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Max 5% — anything higher is a hard block.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="space-y-2 rounded-md border border-white/[0.06] bg-zinc-950/40 p-3 text-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Live calc
              </p>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Risk amount</span>
                <span className="font-numeric font-semibold tabular-nums">
                  {formatCurrency(liveRiskAmount, accountCurrency)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">R:R planned</span>
                <span
                  className={cn(
                    "font-numeric font-semibold tabular-nums",
                    liveRr !== null && liveRr >= 2
                      ? "text-emerald-400"
                      : liveRr !== null && liveRr > 0
                      ? "text-amber-400"
                      : "text-muted-foreground"
                  )}
                >
                  {liveRr !== null && Number.isFinite(liveRr)
                    ? `1 : ${liveRr.toFixed(2)}`
                    : "—"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Lot risk %</span>
                <span className="font-numeric font-semibold tabular-nums">
                  {accountBalance
                    ? `${liveRiskPct.toFixed(2)}%`
                    : "—"}
                </span>
              </div>
              {watched.exit ? (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">P&amp;L (live)</span>
                  <span
                    className={cn(
                      "font-numeric font-semibold tabular-nums",
                      (livePnl ?? 0) > 0
                        ? "text-emerald-400"
                        : (livePnl ?? 0) < 0
                        ? "text-destructive"
                        : "text-muted-foreground"
                    )}
                  >
                    {livePnl !== null
                      ? formatCurrency(livePnl, accountCurrency)
                      : "—"}
                  </span>
                </div>
              ) : null}
            </div>
          </CardContent>
          <CardContent>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                LTF setup tags
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(form.watch("ltfSetup") ?? []).map((tag) => (
                  <Badge key={tag} variant="default" size="sm">
                    {tag}
                    <button
                      type="button"
                      onClick={() => removeLtfTag(tag)}
                      className="ml-1 inline-flex items-center"
                      aria-label={`Remove ${tag}`}
                    >
                      <X className="h-3 w-3" aria-hidden />
                    </button>
                  </Badge>
                ))}
                {form.watch("ltfSetup")?.length === 0 ? (
                  <span className="text-xs text-muted-foreground">
                    Add the patterns that set up this trade.
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={ltfInput}
                  onChange={(e) => setLtfInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addLtfTag(ltfInput);
                    }
                  }}
                  placeholder="Add LTF pattern (e.g. BOS, FVG)"
                  className="max-w-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addLtfTag(ltfInput)}
                >
                  Add
                </Button>
                <div className="flex flex-wrap items-center gap-1">
                  {COMMON_LTF_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setLtfFromCommon(tag)}
                      className="rounded-md border border-white/10 bg-white/[0.02] px-1.5 py-0.5 text-[10px] text-muted-foreground transition-colors hover:border-white/20 hover:text-foreground"
                    >
                      + {tag}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden /> Process &amp; mind
            </CardTitle>
            <CardDescription>
              The contract. What you thought, how you felt, why this trade.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <FormField
              control={form.control}
              name="whyITookThis"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <WhyITookThis
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      error={form.formState.errors.whyITookThis?.message}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="confidenceEntry"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Confidence at entry</FormLabel>
                  <FormControl>
                    <ConfidenceSelector
                      value={field.value}
                      onChange={field.onChange}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="emotionEntry"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Emotion at entry</FormLabel>
                    <FormControl>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {EMOTION_OPTIONS.map((emotion) => (
                            <SelectItem key={emotion} value={emotion}>
                              {EMOTION_LABELS[emotion]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="emotionMid"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Emotion mid (optional)</FormLabel>
                    <FormControl>
                      <Select
                        onValueChange={(value) =>
                          field.onChange(value === "none" ? null : value)
                        }
                        value={field.value ?? "none"}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Not set" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Not set</SelectItem>
                          {EMOTION_OPTIONS.map((emotion) => (
                            <SelectItem key={emotion} value={emotion}>
                              {EMOTION_LABELS[emotion]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Tags
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(form.watch("tags") ?? []).map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-xs"
                  >
                    <Hash className="h-3 w-3" aria-hidden />
                    {tag}
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      className="text-muted-foreground hover:text-foreground"
                      aria-label={`Remove ${tag}`}
                    >
                      <X className="h-3 w-3" aria-hidden />
                    </button>
                  </span>
                ))}
                {form.watch("tags")?.length === 0 ? (
                  <span className="text-xs text-muted-foreground">
                    Add tags like &quot;scalp&quot;, &quot;news-trade&quot;, or
                    &quot;london-open&quot;.
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTag(tagInput);
                    }
                  }}
                  placeholder="Add a tag"
                  className="max-w-[200px]"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addTag(tagInput)}
                >
                  Add tag
                </Button>
                {recentTags.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Recent:
                    </span>
                    {recentTags.slice(0, 8).map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => addTag(tag)}
                        className="rounded-md border border-white/10 bg-white/[0.02] px-1.5 py-0.5 text-[10px] text-muted-foreground transition-colors hover:border-white/20 hover:text-foreground"
                      >
                        + {tag}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>

        {mode === "edit" || watched.status === "CLOSED" ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Outcome</CardTitle>
              <CardDescription>
                Required to close a trade. Optional while the trade is open.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="exit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Exit price</FormLabel>
                    <FormControl>
                      <Input
                        type="text"
                        inputMode="decimal"
                        placeholder="1.09000"
                        value={field.value ?? ""}
                        onChange={(e) =>
                          field.onChange(e.target.value === "" ? "" : e.target.value)
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="exitTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Exit time</FormLabel>
                    <FormControl>
                      <Input
                        type="datetime-local"
                        value={
                          field.value
                            ? new Date(field.value)
                                .toISOString()
                                .slice(0, 16)
                            : ""
                        }
                        onChange={(e) =>
                          field.onChange(
                            e.target.value === "" ? null : new Date(e.target.value)
                          )
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="regretScore"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Regret: {field.value ?? "—"}/10</FormLabel>
                    <FormControl>
                      <Slider
                        min={0}
                        max={10}
                        step={1}
                        value={[field.value ?? 5]}
                        onValueChange={(value) => field.onChange(value[0] ?? 0)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="wouldTakeAgain"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Would take again</FormLabel>
                    <FormControl>
                      <Select
                        onValueChange={(value) =>
                          field.onChange(value === "yes" ? true : value === "no" ? false : null)
                        }
                        value={
                          field.value === true
                            ? "yes"
                            : field.value === false
                            ? "no"
                            : "unset"
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unset">Not set</SelectItem>
                          <SelectItem value="yes">Yes</SelectItem>
                          <SelectItem value="no">No</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="lessonsLearned"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Lessons learned</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={3}
                        placeholder="What will future-you take away from this trade?"
                        value={field.value ?? ""}
                        onChange={(e) =>
                          field.onChange(e.target.value === "" ? "" : e.target.value)
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>
        ) : null}

        {tradeId ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Screenshots</CardTitle>
              <CardDescription>
                Drag, drop, or paste (Ctrl/⌘ + V). Up to 5 per trade, 10MB
                each.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ScreenshotUpload
                tradeId={tradeId}
                value={screenshots}
                onChange={setScreenshots}
              />
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Screenshots</CardTitle>
              <CardDescription>
                Save the trade first, then attach charts from the detail page.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Screenshots unlock after the trade exists.
              </p>
            </CardContent>
          </Card>
        )}

        <Separator />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-muted-foreground">
            {canSubmit ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                Contract satisfied
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-amber-400">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden />
                {50 - whyLength} more character{50 - whyLength === 1 ? "" : "s"} needed
              </span>
            )}
            {preFlightSkipped ? (
              <span className="ml-3 inline-flex items-center gap-1.5 text-warning">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
                Pre-flight skipped — this trade is flagged.
              </span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="ghost" onClick={() => router.back()}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => {
                void finalizeSubmit({
                  preFlightPassed: form.getValues("preFlightPassed"),
                  preFlightSkips: form.getValues("preFlightSkips"),
                });
              }}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Save className="h-4 w-4" aria-hidden />
              )}
              Save draft
            </Button>
            <Button
              type="button"
              onClick={runPreFlight}
              disabled={submitting || !canSubmit}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden />
              {mode === "create" ? "Save & open trade" : "Save & close"}
            </Button>
          </div>
        </div>
      </form>

      <Dialog open={preFlightOpen} onOpenChange={setPreFlightOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pre-flight checklist</DialogTitle>
            <DialogDescription>
              Confirm all four gates before risking real capital. Skipping
              flags the trade for analytics.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {PRE_FLIGHT_ITEMS.map((item) => {
              const checked = preFlightChecks[item.id] ?? false;
              return (
                <label
                  key={item.id}
                  className="flex cursor-pointer items-start gap-3 rounded-md border border-white/[0.06] bg-zinc-950/40 p-3 hover:border-white/10"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(value) =>
                      setPreFlightChecks((prev) => ({
                        ...prev,
                        [item.id]: value === true,
                      }))
                    }
                    aria-label={item.label}
                  />
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {item.label}
                    </p>
                  </div>
                </label>
              );
            })}
            <div className="rounded-md border border-dashed border-white/[0.08] bg-white/[0.02] p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Skip with reason
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Trade will save with <code className="font-mono">preFlightPassed=false</code> and be
                flagged in your analytics.
              </p>
              <Textarea
                rows={2}
                value={skipReason}
                onChange={(e) => setSkipReason(e.target.value)}
                placeholder="Why are you skipping?"
                className="mt-2"
                maxLength={280}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={() => setPreFlightOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={skipPreFlight}
              disabled={submitting || !skipReason.trim()}
            >
              <AlertTriangle className="h-4 w-4" aria-hidden />
              Skip with reason
            </Button>
            <Button
              type="button"
              onClick={confirmPreFlight}
              disabled={submitting}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden />
              Confirm &amp; save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Form>
  );
}
