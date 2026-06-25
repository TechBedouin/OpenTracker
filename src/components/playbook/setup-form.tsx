"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import type { UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  ListChecks,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Tag,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";

import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  RULE_CATEGORY_LABELS,
  RULE_FIELD_LABELS,
  createSetupSchema,
  setupMarketEnum,
  setupSessionEnum,
  setupStatusEnum,
  type CreateSetupInput,
} from "@/lib/validators/playbook";
import {
  listTemplates,
  type SetupTemplate,
} from "@/lib/playbook/templates";

const STEPS = [
  { id: "metadata", label: "Metadata", icon: FileText },
  { id: "htf", label: "HTF", icon: TrendingUp },
  { id: "ltf", label: "LTF", icon: TrendingUp },
  { id: "entry", label: "Entry", icon: Target },
  { id: "sl", label: "Stop loss", icon: Target },
  { id: "tp", label: "Take profit", icon: Target },
  { id: "checklist", label: "Checklist", icon: ListChecks },
] as const;

type StepId = (typeof STEPS)[number]["id"];

const MARKET_OPTIONS = setupMarketEnum.options;
const SESSION_OPTIONS = setupSessionEnum.options;
const STATUS_OPTIONS = setupStatusEnum.options;

const OPERATOR_OPTIONS = [
  { value: "equals", label: "Equals" },
  { value: "not_equals", label: "Not equals" },
  { value: "in", label: "In" },
  { value: "not_in", label: "Not in" },
  { value: "gt", label: "Greater than" },
  { value: "lt", label: "Less than" },
  { value: "gte", label: "≥" },
  { value: "lte", label: "≤" },
  { value: "is_true", label: "Is true" },
  { value: "is_false", label: "Is false" },
] as const;

interface SetupFormProps {
  mode: "create" | "edit";
  initialValues?: Partial<CreateSetupInput>;
  setupId?: string;
}

function defaultValueFromTemplate(template: SetupTemplate): Partial<CreateSetupInput> {
  return {
    name: template.name,
    description: template.description,
    market: "XAUUSD",
    session: "ANY",
    htfTimeframe: "4H",
    ltfTimeframe: "15m",
    rrTarget: 2,
    status: "ACTIVE",
    rules: template.defaultRules.map((r) => ({
      category: r.category,
      order: r.order,
      field: r.field,
      operator: r.operator as z.infer<typeof createSetupSchema>["rules"][number]["operator"],
      value: r.value as z.infer<typeof createSetupSchema>["rules"][number]["value"],
      humanText: r.humanText,
      required: r.required,
      weight: r.weight,
    })),
    checklist: template.defaultChecklist.map((c) => ({
      order: c.order,
      text: c.text,
      type: c.type,
      weight: c.weight,
      required: c.required,
      groupLabel: c.groupLabel,
    })),
  };
}

const RULE_CATEGORIES = [
  "HTF",
  "LTF",
  "ENTRY",
  "SL",
  "TP",
  "CONTEXT",
] as const;

function isStepValid(
  form: UseFormReturn<CreateSetupInput>,
  step: StepId
): boolean {
  const values = form.getValues();
  switch (step) {
    case "metadata":
      return Boolean(values.name && values.market);
    case "htf":
      return values.rules.some((r) => r.category === "HTF");
    case "ltf":
      return values.rules.some((r) => r.category === "LTF");
    case "entry":
      return values.rules.some((r) => r.category === "ENTRY");
    case "sl":
      return values.rules.some((r) => r.category === "SL");
    case "tp":
      return values.rules.some((r) => r.category === "TP");
    case "checklist":
      return values.checklist.length >= 1;
    default:
      return false;
  }
}

export function SetupForm({ mode, initialValues, setupId }: SetupFormProps) {
  const router = useRouter();
  const [step, setStep] = React.useState<StepId>("metadata");
  const [submitting, setSubmitting] = React.useState(false);
  const [templateId, setTemplateId] = React.useState<string | null>(null);
  const templates = React.useMemo(() => listTemplates(), []);

  const form = useForm<CreateSetupInput>({
    resolver: zodResolver(createSetupSchema),
    defaultValues: {
      name: initialValues?.name ?? "",
      description: initialValues?.description ?? "",
      market: initialValues?.market ?? "XAUUSD",
      session: initialValues?.session ?? "ANY",
      htfTimeframe: initialValues?.htfTimeframe ?? "4H",
      ltfTimeframe: initialValues?.ltfTimeframe ?? "15m",
      rrTarget: initialValues?.rrTarget ?? 2,
      status: initialValues?.status ?? "ACTIVE",
      tagIds: initialValues?.tagIds ?? [],
      rules: initialValues?.rules ?? [],
      checklist: initialValues?.checklist ?? [],
    },
  });

  const rulesFieldArray = useFieldArray({
    control: form.control,
    name: "rules",
  });
  const checklistFieldArray = useFieldArray({
    control: form.control,
    name: "checklist",
  });

  const currentStepIndex = STEPS.findIndex((s) => s.id === step);
  const progressPct = ((currentStepIndex + 1) / STEPS.length) * 100;

  function applyTemplate(id: string) {
    const template = templates.find((t) => t.id === id);
    if (!template) return;
    setTemplateId(id);
    const defaults = defaultValueFromTemplate(template);
    form.reset({
      name: defaults.name ?? form.getValues("name"),
      description: defaults.description ?? "",
      market: defaults.market ?? form.getValues("market"),
      session: defaults.session ?? "ANY",
      htfTimeframe: defaults.htfTimeframe ?? "",
      ltfTimeframe: defaults.ltfTimeframe ?? "",
      rrTarget: defaults.rrTarget ?? 2,
      status: defaults.status ?? "ACTIVE",
      tagIds: [],
      rules: defaults.rules ?? [],
      checklist: defaults.checklist ?? [],
    });
    toast.success(`Template loaded: ${template.name}`);
  }

  function addRule(category: (typeof RULE_CATEGORIES)[number]) {
    const order = form
      .getValues("rules")
      .filter((r) => r.category === category).length;
    rulesFieldArray.append({
      category,
      order,
      field: "",
      operator: "is_true",
      value: true,
      humanText: "",
      required: true,
      weight: 1,
    });
  }

  function addChecklistItem() {
    const order = form.getValues("checklist").length;
    checklistFieldArray.append({
      order,
      text: "",
      type: "YES_NO",
      weight: 1,
      required: true,
      groupLabel: null,
    });
  }

  async function onSubmit(values: CreateSetupInput) {
    setSubmitting(true);
    try {
      const url = mode === "create" ? "/api/playbook" : `/api/playbook/${setupId}`;
      const method = mode === "create" ? "POST" : "PATCH";
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!response.ok) {
        const errorBody = await response.json().catch(() => null);
        const message =
          (errorBody && typeof errorBody === "object" && "error" in errorBody
            ? String((errorBody as { error: unknown }).error)
            : null) ?? "Failed to save setup";
        toast.error(message);
        return;
      }
      const body = (await response.json()) as { setup?: { id: string } };
      const id = body.setup?.id ?? setupId;
      toast.success(mode === "create" ? "Setup created" : "Setup updated");
      router.push(id ? `/playbook/${id}` : "/playbook");
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  function next() {
    const idx = STEPS.findIndex((s) => s.id === step);
    if (idx < STEPS.length - 1) {
      const nextStep = STEPS[idx + 1];
      if (nextStep) setStep(nextStep.id);
    }
  }
  function back() {
    const idx = STEPS.findIndex((s) => s.id === step);
    if (idx > 0) {
      const prevStep = STEPS[idx - 1];
      if (prevStep) setStep(prevStep.id);
    }
  }

  const watchedRules = form.watch("rules");
  const watchedChecklist = form.watch("checklist");

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        {mode === "create" ? (
          <Card variant="glass">
            <CardContent className="p-4">
              <div className="mb-3 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <p className="text-sm font-semibold text-foreground">
                  Start from a template
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {templates.map((template) => (
                  <button
                    key={template.id}
                    type="button"
                    onClick={() => applyTemplate(template.id)}
                    className={cn(
                      "rounded-md border px-3 py-1.5 text-xs font-medium transition-all",
                      templateId === template.id
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"
                    )}
                  >
                    {template.name}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        ) : null}

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {STEPS.map((s, idx) => {
                const Icon = s.icon;
                const active = s.id === step;
                const completed = idx < currentStepIndex;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStep(s.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-all",
                      active
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : completed
                          ? "border-success/30 bg-success/10 text-success"
                          : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"
                    )}
                  >
                    {completed ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Icon className="h-3 w-3" />
                    )}
                    {s.label}
                  </button>
                );
              })}
            </div>
            <div className="text-xs text-muted-foreground">
              Step {currentStepIndex + 1} of {STEPS.length}
            </div>
          </div>
          <Progress value={progressPct} size="sm" variant="gradient" />
        </div>

        <Card variant="glass">
          <CardContent className="p-5">
            {step === "metadata" ? (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">
                    Setup metadata
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Name, market, and the timeframes you'll trade on.
                  </p>
                </div>
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g. London XAUUSD FVG Retest"
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="What is this setup, in your own words?"
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormDescription>
                        Optional. Future-you will appreciate the context.
                      </FormDescription>
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="market"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Market</FormLabel>
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select market" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {MARKET_OPTIONS.map((market) => (
                              <SelectItem key={market} value={market}>
                                {market}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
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
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Any session" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {SESSION_OPTIONS.map((session) => (
                              <SelectItem key={session} value={session}>
                                {session}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <FormField
                    control={form.control}
                    name="htfTimeframe"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>HTF timeframe</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="4H, 1D"
                            {...field}
                            value={field.value ?? ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="ltfTimeframe"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>LTF timeframe</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="15m, 5m"
                            {...field}
                            value={field.value ?? ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="rrTarget"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>R:R target</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.5"
                            min={0}
                            max={20}
                            {...field}
                            value={field.value ?? ""}
                            onChange={(event) => {
                              const value = event.target.value;
                              if (value === "") {
                                field.onChange(null);
                                return;
                              }
                              const num = Number(value);
                              if (Number.isFinite(num)) field.onChange(num);
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {STATUS_OPTIONS.map((status) => (
                            <SelectItem key={status} value={status}>
                              {status}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            ) : null}

            {step !== "metadata" && step !== "checklist" ? (
              <RuleCategoryStep
                step={step}
                form={form}
                rulesFieldArray={rulesFieldArray}
                onAddRule={addRule}
              />
            ) : null}

            {step === "checklist" ? (
              <ChecklistStep
                form={form}
                checklistFieldArray={checklistFieldArray}
                onAddItem={addChecklistItem}
              />
            ) : null}
          </CardContent>
        </Card>

        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={back}
            disabled={currentStepIndex === 0}
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSubmitting(true);
                form.handleSubmit(onSubmit)();
              }}
              disabled={submitting}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {mode === "create" ? "Save setup" : "Save changes"}
            </Button>
            {currentStepIndex < STEPS.length - 1 ? (
              <Button type="button" onClick={next}>
                Next <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={submitting || !isStepValid(form, "checklist")}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Finish
              </Button>
            )}
          </div>
        </div>

        <div className="rounded-lg border border-white/[0.05] bg-zinc-950/30 p-3 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <FileText className="h-3 w-3" />
              {watchedRules.length} rule{watchedRules.length === 1 ? "" : "s"}
            </span>
            <span className="inline-flex items-center gap-1">
              <ListChecks className="h-3 w-3" />
              {watchedChecklist.length} item
              {watchedChecklist.length === 1 ? "" : "s"}
            </span>
            <span className="inline-flex items-center gap-1">
              <Tag className="h-3 w-3" />
              Weight total: {watchedChecklist.reduce((s, c) => s + c.weight, 0)}
            </span>
          </div>
        </div>
      </form>
    </Form>
  );
}

function RuleCategoryStep({
  step,
  form,
  rulesFieldArray,
  onAddRule,
}: {
  step: StepId;
  form: UseFormReturn<CreateSetupInput>;
  rulesFieldArray: ReturnType<typeof useFieldArray<CreateSetupInput, "rules">>;
  onAddRule: (category: (typeof RULE_CATEGORIES)[number]) => void;
}) {
  const category = step.toUpperCase() as (typeof RULE_CATEGORIES)[number];
  const fields = form.watch("rules").filter((r) => r.category === category);
  const stepDescription: Record<(typeof RULE_CATEGORIES)[number], string> = {
    HTF: "Higher-timeframe conditions that must be true before you even look at the LTF chart.",
    LTF: "Lower-timeframe micro-structure that confirms the setup is forming.",
    ENTRY: "The trigger that makes you click buy or sell.",
    SL: "Where the stop loss goes and why.",
    TP: "Where the take profit goes and the R:R target.",
    CONTEXT: "Optional context rules: news, time of day, day of week.",
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">
          {RULE_CATEGORY_LABELS[category]} rules
        </h2>
        <p className="text-sm text-muted-foreground">
          {stepDescription[category]}
        </p>
      </div>
      {fields.length === 0 ? (
        <Alert variant="default">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>No {category} rules yet</AlertTitle>
          <AlertDescription>
            Add at least one {category} rule to define this part of the setup.
          </AlertDescription>
        </Alert>
      ) : (
        <div className="space-y-3">
          {fields.map((rule, idx) => {
            const actualIndex = form
              .getValues("rules")
              .findIndex(
                (r) =>
                  r.category === rule.category &&
                  r.field === rule.field &&
                  r.order === rule.order
              );
            return (
              <RuleRow
                key={`${rule.category}-${idx}`}
                index={actualIndex >= 0 ? actualIndex : idx}
                form={form}
                onRemove={() => rulesFieldArray.remove(actualIndex)}
              />
            );
          })}
        </div>
      )}
      <Button
        type="button"
        variant="outline"
        onClick={() => onAddRule(category)}
      >
        <Plus className="h-4 w-4" /> Add {category} rule
      </Button>
    </div>
  );
}

function RuleRow({
  index,
  form,
  onRemove,
}: {
  index: number;
  form: UseFormReturn<CreateSetupInput>;
  onRemove: () => void;
}) {
  const fieldOptions = Object.keys(RULE_FIELD_LABELS);
  return (
    <div className="rounded-lg border border-white/[0.05] bg-zinc-950/40 p-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <FormField
          control={form.control}
          name={`rules.${index}.field`}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Field</FormLabel>
              <Select value={field.value ?? ""} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select field" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {fieldOptions.map((key) => (
                    <SelectItem key={key} value={key}>
                      {RULE_FIELD_LABELS[key] ?? key}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={`rules.${index}.operator`}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Operator</FormLabel>
              <Select value={field.value ?? ""} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {OPERATOR_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <FormField
        control={form.control}
        name={`rules.${index}.humanText`}
        render={({ field }) => (
          <FormItem className="mt-3">
            <FormLabel>Plain English</FormLabel>
            <FormControl>
              <Input
                placeholder="e.g. HTF bias must be bearish"
                {...field}
                value={field.value ?? ""}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <div className="mt-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FormField
            control={form.control}
            name={`rules.${index}.required`}
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                    Required
                  </label>
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name={`rules.${index}.weight`}
            render={({ field }) => (
              <FormItem>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Label>Weight</Label>
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    className="h-7 w-16"
                    {...field}
                    value={field.value ?? 1}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      if (Number.isFinite(value))
                        field.onChange(Math.max(1, Math.min(5, Math.round(value))));
                    }}
                  />
                </div>
              </FormItem>
            )}
          />
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onRemove}
        >
          <X className="h-3.5 w-3.5" /> Remove
        </Button>
      </div>
    </div>
  );
}

function ChecklistStep({
  form,
  checklistFieldArray,
  onAddItem,
}: {
  form: UseFormReturn<CreateSetupInput>;
  checklistFieldArray: ReturnType<
    typeof useFieldArray<CreateSetupInput, "checklist">
  >;
  onAddItem: () => void;
}) {
  const items = form.watch("checklist");
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">
          Pre-trade checklist
        </h2>
        <p className="text-sm text-muted-foreground">
          The items you will check before every trade. Higher weight = more
          important to adherence.
        </p>
      </div>
      {items.length === 0 ? (
        <Alert variant="default">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>No checklist items yet</AlertTitle>
          <AlertDescription>
            Add 3-7 items you will verify before every entry. Examples: HTF bias
            aligned, entry trigger visible, R:R at least 1:2.
          </AlertDescription>
        </Alert>
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => (
            <ChecklistRow
              key={idx}
              index={idx}
              form={form}
              onRemove={() => checklistFieldArray.remove(idx)}
            />
          ))}
        </div>
      )}
      <Button type="button" variant="outline" onClick={onAddItem}>
        <Plus className="h-4 w-4" /> Add checklist item
      </Button>
    </div>
  );
}

function ChecklistRow({
  index,
  form,
  onRemove,
}: {
  index: number;
  form: UseFormReturn<CreateSetupInput>;
  onRemove: () => void;
}) {
  return (
    <div className="rounded-lg border border-white/[0.05] bg-zinc-950/40 p-3">
      <FormField
        control={form.control}
        name={`checklist.${index}.text`}
        render={({ field }) => (
          <FormItem>
            <FormLabel>Item</FormLabel>
            <FormControl>
              <Input
                placeholder="e.g. HTF bias aligns with trade direction"
                {...field}
                value={field.value ?? ""}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <FormField
          control={form.control}
          name={`checklist.${index}.type`}
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs">Type</FormLabel>
              <RadioGroup
                value={field.value}
                onValueChange={field.onChange}
                className="flex flex-row gap-3"
              >
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <RadioGroupItem value="YES_NO" />
                  Yes/No
                </label>
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <RadioGroupItem value="SCALE_1_5" />
                  1-5
                </label>
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <RadioGroupItem value="NOTE" />
                  Note
                </label>
              </RadioGroup>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={`checklist.${index}.weight`}
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Label>Weight</Label>
                <Input
                  type="number"
                  min={1}
                  max={5}
                  className="h-7 w-16"
                  {...field}
                  value={field.value ?? 1}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    if (Number.isFinite(value))
                      field.onChange(Math.max(1, Math.min(5, Math.round(value))));
                  }}
                />
              </div>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={`checklist.${index}.required`}
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                  Required
                </label>
              </FormControl>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={`checklist.${index}.groupLabel`}
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <Input
                  placeholder="Group (Context, Trigger, Risk…)"
                  className="h-7 w-48"
                  {...field}
                  value={field.value ?? ""}
                  onChange={(event) => field.onChange(event.target.value || null)}
                />
              </FormControl>
            </FormItem>
          )}
        />
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onRemove}
          className="ml-auto"
        >
          <X className="h-3.5 w-3.5" /> Remove
        </Button>
      </div>
    </div>
  );
}
