"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardEdit,
  Hash,
  History,
  Pencil,
  Target,
  Trash2,
  TrendingUp,
  XCircle,
  Zap,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GlassCard } from "@/components/ui/glass";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ScreenshotGallery, type ScreenshotItem } from "@/components/trades/screenshot-gallery";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { cn, formatCurrency } from "@/lib/utils";
import {
  BIAS_LABELS,
  DIRECTION_LABELS,
  EMOTION_LABELS,
  LETTER_GRADE_LABELS,
  PAIR_LABELS,
  SESSION_LABELS,
  TRADE_STATUS_LABELS,
  type directionEnum,
  type emotionEnum,
  type letterGradeEnum,
  type pairEnum,
  type sessionEnum,
  type tradeStatusEnum,
} from "@/lib/validators/trade";
import type { TradeWithRelations } from "@/lib/queries/trades";

interface TradeDetailProps {
  trade: TradeWithRelations;
  currency: string;
  canEdit: boolean;
}

function formatPrice(value: { toString(): string } | null | undefined, fallback = "—") {
  if (value === null || value === undefined) return fallback;
  return Number(value.toString()).toString();
}

function formatPnl(value: { toString(): string } | null | undefined): number {
  if (!value) return 0;
  const n = Number(value.toString());
  return Number.isFinite(n) ? n : 0;
}

function formatR(value: { toString(): string } | null | undefined): number {
  if (!value) return 0;
  const n = Number(value.toString());
  return Number.isFinite(n) ? n : 0;
}

function gradeVariant(grade: (typeof letterGradeEnum.options)[number] | null) {
  switch (grade) {
    case "A_PLUS":
    case "A":
      return "grade-a" as const;
    case "B":
      return "grade-b" as const;
    case "C":
      return "grade-c" as const;
    case "D":
    case "F":
      return "grade-d" as const;
    default:
      return "outline" as const;
  }
}

function statusVariant(status: (typeof tradeStatusEnum.options)[number]) {
  switch (status) {
    case "OPEN":
      return "info" as const;
    case "CLOSED":
      return "success" as const;
    case "CANCELLED":
      return "warning" as const;
    default:
      return "default" as const;
  }
}

function directionVariant(direction: (typeof directionEnum.options)[number]) {
  return direction === "LONG" ? ("success" as const) : ("destructive" as const);
}

function biasVariant(bias: string) {
  if (bias === "BULLISH") return "success" as const;
  if (bias === "BEARISH") return "destructive" as const;
  return "outline" as const;
}

function formatDateTime(value: Date | string | null | undefined) {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(value: Date | string | null | undefined) {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const closeFormSchema = z.object({
  exit: z.string().min(1, "Exit price required"),
  exitTime: z.string().optional(),
  regretScore: z.coerce.number().int().min(0).max(10),
  wouldTakeAgain: z.boolean(),
  emotionClose: z.enum([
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
  ]),
  lessonsLearned: z.string().max(4000).optional(),
});

type CloseFormValues = z.infer<typeof closeFormSchema>;

interface CloseTradeFormProps {
  trade: TradeWithRelations;
  onClose: () => void;
  onSuccess: () => void;
}

function CloseTradeForm({ trade, onClose, onSuccess }: CloseTradeFormProps) {
  const form = useForm<CloseFormValues>({
    resolver: zodResolver(closeFormSchema),
    defaultValues: {
      exit: trade.exit ? Number(trade.exit).toString() : "",
      exitTime: new Date().toISOString().slice(0, 16),
      regretScore: 5,
      wouldTakeAgain: true,
      emotionClose: "NEUTRAL",
      lessonsLearned: trade.lessonsLearned ?? "",
    },
  });

  const mutation = useMutation({
    mutationFn: async (values: CloseFormValues) => {
      const response = await fetch(`/api/trades/${trade.id}/close`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exit: values.exit,
          exitTime: values.exitTime ? new Date(values.exitTime) : undefined,
          regretScore: values.regretScore,
          wouldTakeAgain: values.wouldTakeAgain,
          emotionClose: values.emotionClose,
          lessonsLearned: values.lessonsLearned || null,
        }),
      });
      if (!response.ok) {
        const err = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(err?.error ?? "Could not close trade");
      }
      return response.json();
    },
    onSuccess: () => {
      toast.success("Trade closed");
      onSuccess();
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Close failed";
      toast.error(message);
    },
  });

  function onSubmit(values: CloseFormValues) {
    mutation.mutate(values);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                    placeholder="1.08765"
                    {...field}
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
                  <Input type="datetime-local" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="regretScore"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Regret: {field.value}/10</FormLabel>
              <FormControl>
                <Slider
                  min={0}
                  max={10}
                  step={1}
                  value={[field.value]}
                  onValueChange={(value) => field.onChange(value[0] ?? 0)}
                />
              </FormControl>
              <FormDescription>
                0 = no regret, 10 = wish I never took it
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="emotionClose"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Emotion at close</FormLabel>
              <FormControl>
                <Select onValueChange={field.onChange} value={field.value}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(
                      [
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
                      ] as const
                    ).map((emotion) => (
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
          name="wouldTakeAgain"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Would you take this trade again?</FormLabel>
              <FormControl>
                <Select
                  onValueChange={(value) => field.onChange(value === "true")}
                  value={field.value ? "true" : "false"}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">Yes, absolutely</SelectItem>
                    <SelectItem value="false">No, not in this form</SelectItem>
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
            <FormItem>
              <FormLabel>Lessons learned</FormLabel>
              <FormControl>
                <Textarea
                  rows={3}
                  placeholder="What did this trade teach you?"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <DialogFooter className="gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Closing…" : "Close trade"}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

export function TradeDetail({ trade, canEdit }: TradeDetailProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [closeOpen, setCloseOpen] = React.useState(false);

  const pnl = formatPnl(trade.pnl);
  const r = formatR(trade.pnlR);
  const isWinner = pnl > 0;
  const isLoser = pnl < 0;
  const grade = trade.grade ?? trade.processGrade ?? null;
  const isOpen = trade.status === "OPEN";

  const screenshots: ScreenshotItem[] = trade.tradeScreenshots.map((link) => ({
    id: link.screenshot.id,
    url: link.screenshot.originalKey ?? "",
    width: link.screenshot.width,
    height: link.screenshot.height,
    fileSize: link.screenshot.fileSize,
    mimeType: link.screenshot.mimeType,
    role: link.role,
  }));

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/trades/${trade.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const err = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(err?.error ?? "Could not delete trade");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trades"] });
      queryClient.invalidateQueries({ queryKey: ["trade-stats"] });
      toast.success("Trade deleted");
      router.push("/trades");
      router.refresh();
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Delete failed";
      toast.error(message);
    },
  });

  const pairLabel = PAIR_LABELS[trade.pair as (typeof pairEnum.options)[number]];
  const sessionLabel =
    SESSION_LABELS[trade.session as (typeof sessionEnum.options)[number]];
  const emotionEntry = EMOTION_LABELS[
    trade.emotionEntry as (typeof emotionEnum.options)[number]
  ];
  const emotionClose = trade.emotionClose
    ? EMOTION_LABELS[trade.emotionClose as (typeof emotionEnum.options)[number]]
    : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon-sm" asChild aria-label="Back to trades">
              <Link href="/trades">
                <ArrowLeft className="h-4 w-4" aria-hidden />
              </Link>
            </Button>
            <h1 className="font-numeric text-2xl font-semibold tracking-tight">
              {pairLabel}{" "}
              <span className="text-base text-muted-foreground">
                · {DIRECTION_LABELS[trade.direction]}
              </span>
            </h1>
            <Badge variant={directionVariant(trade.direction)}>
              {DIRECTION_LABELS[trade.direction]}
            </Badge>
            <Badge variant={statusVariant(trade.status)}>
              {TRADE_STATUS_LABELS[trade.status]}
            </Badge>
            <Badge variant={gradeVariant(grade)}>
              {grade ? LETTER_GRADE_LABELS[grade] : "Ungraded"}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Opened {formatDateTime(trade.entryTime)}
            {trade.exitTime ? ` · closed ${formatDateTime(trade.exitTime)}` : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isOpen ? (
            <Dialog open={closeOpen} onOpenChange={setCloseOpen}>
              <DialogTrigger asChild>
                <Button>
                  <CheckCircle2 className="h-4 w-4" aria-hidden />
                  Close trade
                </Button>
              </DialogTrigger>
              <DialogContent size="lg">
                <DialogHeader>
                  <DialogTitle>Close trade</DialogTitle>
                  <DialogDescription>
                    The close ceremony. Log the outcome honestly — future you
                    will thank you.
                  </DialogDescription>
                </DialogHeader>
                <CloseTradeForm
                  trade={trade}
                  onClose={() => setCloseOpen(false)}
                  onSuccess={() => {
                    setCloseOpen(false);
                    queryClient.invalidateQueries({ queryKey: ["trades"] });
                    queryClient.invalidateQueries({ queryKey: ["trade-stats"] });
                    router.refresh();
                  }}
                />
              </DialogContent>
            </Dialog>
          ) : null}
          {canEdit ? (
            <Button variant="outline" asChild>
              <Link href={`/trades/${trade.id}/edit`}>
                <Pencil className="h-4 w-4" aria-hidden />
                Edit
              </Link>
            </Button>
          ) : null}
          {canEdit ? (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive">
                  <Trash2 className="h-4 w-4" aria-hidden />
                  Delete
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this trade?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This permanently removes the trade, all edit history, and
                    any attached screenshots. There is no undo.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={(event) => {
                      event.preventDefault();
                      deleteMutation.mutate();
                    }}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    {deleteMutation.isPending ? "Deleting…" : "Delete"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : null}
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Net P&amp;L</CardTitle>
            <CardDescription>{trade.account.name} · {trade.account.currency}</CardDescription>
          </CardHeader>
          <CardContent>
            <p
              className={cn(
                "font-numeric text-3xl font-semibold tabular-nums",
                isWinner
                  ? "text-emerald-400"
                  : isLoser
                  ? "text-destructive"
                  : "text-foreground"
              )}
            >
              {isOpen
                ? "—"
                : formatCurrency(pnl, trade.account.currency)}
            </p>
            <p
              className={cn(
                "mt-1 font-numeric text-sm tabular-nums",
                r > 0
                  ? "text-emerald-400"
                  : r < 0
                  ? "text-destructive"
                  : "text-muted-foreground"
              )}
            >
              {r === 0 ? "0.00R" : `${r > 0 ? "+" : ""}${r.toFixed(2)}R`}
              <span className="ml-2 text-muted-foreground">R-multiple</span>
            </p>
            {trade.pips ? (
              <p className="mt-1 text-xs text-muted-foreground">
                {Number(trade.pips).toFixed(1)} pips
              </p>
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Risk &amp; Size</CardTitle>
            <CardDescription>
              {Number(trade.riskPct).toFixed(2)}% of account
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-numeric text-2xl font-semibold tabular-nums">
              {formatCurrency(
                Number(trade.riskAmount),
                trade.account.currency
              )}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {Number(trade.lotSize).toString()} lots · R:R planned{" "}
              {Number(trade.rrPlanned).toFixed(2)}
            </p>
            {trade.rrActual ? (
              <p className="mt-1 text-xs text-muted-foreground">
                R:R actual {Number(trade.rrActual).toFixed(2)}
              </p>
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Process grade</CardTitle>
            <CardDescription>Auto-evaluated at close</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-numeric text-3xl font-semibold">
              {grade ? LETTER_GRADE_LABELS[grade] : "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {trade.preFlightPassed
                ? "Pre-flight passed"
                : "Pre-flight skipped or partial"}
              {" · "}
              Confidence {trade.confidenceEntry}/10
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Zap className="h-4 w-4 text-primary" aria-hidden /> Levels
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Entry</span>
              <span className="font-numeric font-semibold tabular-nums">
                {formatPrice(trade.entry)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Stop loss</span>
              <span className="font-numeric font-semibold tabular-nums text-destructive">
                {formatPrice(trade.stopLoss)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Take profit</span>
              <span className="font-numeric font-semibold tabular-nums text-emerald-400">
                {formatPrice(trade.takeProfit)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Exit</span>
              <span className="font-numeric font-semibold tabular-nums">
                {formatPrice(trade.exit, isOpen ? "Open" : "—")}
              </span>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Lot size</span>
              <span className="font-numeric font-semibold tabular-nums">
                {Number(trade.lotSize).toString()}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Session</span>
              <span className="font-medium">{sessionLabel}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Bias</span>
              <Badge variant={biasVariant(trade.htfBias)}>
                {BIAS_LABELS[trade.htfBias as keyof typeof BIAS_LABELS]}
              </Badge>
            </div>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardEdit className="h-4 w-4 text-primary" aria-hidden /> Why I took this
            </CardTitle>
            <CardDescription>
              {trade.whyITookThis.length} characters · minimum is 50
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
              {trade.whyITookThis}
            </p>
            {trade.lessonsLearned ? (
              <>
                <Separator className="my-4" />
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Lessons learned
                </h4>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">
                  {trade.lessonsLearned}
                </p>
              </>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-primary" aria-hidden /> Setup
            </CardTitle>
            <CardDescription>
              {trade.setup?.name ?? "Ad-hoc trade"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                LTF setup
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {trade.ltfSetup.length > 0 ? (
                  trade.ltfSetup.map((tag) => (
                    <Badge key={tag} variant="outline" size="sm">
                      {tag}
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">Not specified</span>
                )}
              </div>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                Tags
              </p>
              {trade.tags.length > 0 ? (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {trade.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[11px]"
                    >
                      <Hash className="h-3 w-3" aria-hidden />
                      {tag}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">No tags</span>
              )}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="h-4 w-4 text-primary" aria-hidden /> Mind
            </CardTitle>
            <CardDescription>Emotions and confidence</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Confidence at entry</span>
              <span className="font-numeric font-semibold tabular-nums">
                {trade.confidenceEntry}/10
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Emotion at entry</span>
              <span className="font-medium">{emotionEntry}</span>
            </div>
            {trade.emotionMid ? (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Emotion mid</span>
                <span className="font-medium">
                  {EMOTION_LABELS[trade.emotionMid as keyof typeof EMOTION_LABELS]}
                </span>
              </div>
            ) : null}
            {emotionClose ? (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Emotion at close</span>
                <span className="font-medium">{emotionClose}</span>
              </div>
            ) : null}
            {trade.regretScore !== null ? (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Regret</span>
                <span className="font-numeric font-semibold tabular-nums">
                  {trade.regretScore}/10
                </span>
              </div>
            ) : null}
            {trade.wouldTakeAgain !== null ? (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Would take again</span>
                <span
                  className={cn(
                    "font-medium",
                    trade.wouldTakeAgain ? "text-emerald-400" : "text-destructive"
                  )}
                >
                  {trade.wouldTakeAgain ? "Yes" : "No"}
                </span>
              </div>
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarClock className="h-4 w-4 text-primary" aria-hidden /> Timeline
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Created</span>
              <span className="font-numeric tabular-nums">
                {formatDate(trade.createdAt)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Updated</span>
              <span className="font-numeric tabular-nums">
                {formatDate(trade.updatedAt)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Entry</span>
              <span className="font-numeric tabular-nums">
                {formatDateTime(trade.entryTime)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Exit</span>
              <span className="font-numeric tabular-nums">
                {formatDateTime(trade.exitTime)}
              </span>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Account</span>
              <span className="font-medium">{trade.account.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Setup</span>
              <span className="font-medium">
                {trade.setup?.name ?? "Ad-hoc"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Pre-flight</span>
              <span
                className={cn(
                  "font-medium",
                  trade.preFlightPassed ? "text-emerald-400" : "text-warning"
                )}
              >
                {trade.preFlightPassed ? (
                  <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" aria-hidden />
                ) : (
                  <XCircle className="mr-1 inline h-3.5 w-3.5" aria-hidden />
                )}
                {trade.preFlightPassed ? "Passed" : "Skipped / partial"}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {screenshots.length > 0 ? (
        <GlassCard className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Screenshots
            </h2>
            <span className="text-xs text-muted-foreground">
              {screenshots.length} attached
            </span>
          </div>
          <ScreenshotGallery screenshots={screenshots} />
        </GlassCard>
      ) : null}

      {trade.editLog && trade.editLog.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <History className="h-4 w-4 text-primary" aria-hidden /> Edit history
            </CardTitle>
            <CardDescription>
              Last {trade.editLog.length} changes
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {trade.editLog.map((entry) => {
                const diff = entry.diff as Record<string, { from: unknown; to: unknown }>;
                const keys = Object.keys(diff);
                return (
                  <li
                    key={entry.id}
                    className="rounded-md border border-white/[0.06] bg-zinc-950/40 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {formatDateTime(entry.createdAt)}
                        {entry.reason ? ` · ${entry.reason}` : ""}
                      </p>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {keys.length} field{keys.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {keys.slice(0, 6).map((key) => (
                        <span
                          key={key}
                          className="rounded border border-white/10 bg-white/[0.02] px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground"
                        >
                          {key}
                        </span>
                      ))}
                      {keys.length > 6 ? (
                        <span className="text-[10px] text-muted-foreground">
                          +{keys.length - 6}
                        </span>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
