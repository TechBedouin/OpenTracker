"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  createAccountSchema,
  type CreateAccountValues,
} from "@/lib/validators/account";

export interface AccountBrokerOption {
  id: string;
  name: string;
  type: string;
}

interface AccountFormProps {
  defaultValues: Partial<CreateAccountValues>;
  brokers: AccountBrokerOption[];
  onSubmit: (values: CreateAccountValues) => Promise<void> | void;
  submitLabel?: string;
  showStatus?: boolean;
  showChallengeFields?: boolean;
  className?: string;
  onCancel?: () => void;
}

const CURRENCIES = ["USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "SGD", "NZD"] as const;
const LEVERAGES = [10, 30, 50, 100, 200, 500, 1000] as const;

function toDateInputValue(value: string | null | undefined): string {
  if (!value) return "";
  try {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  } catch {
    return "";
  }
}

function fromDateInputValue(value: string): string | null {
  if (!value) return null;
  const d = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function tagsToString(tags: string[] | undefined): string {
  return (tags ?? []).join(", ");
}

function stringToTags(value: string): string[] {
  return value
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function AccountForm({
  defaultValues,
  brokers,
  onSubmit,
  submitLabel = "Save account",
  showStatus = false,
  showChallengeFields,
  className,
  onCancel,
}: AccountFormProps) {
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [tagDraft, setTagDraft] = React.useState<string>(tagsToString(defaultValues.tags));

  const form = useForm<CreateAccountValues>({
    resolver: zodResolver(createAccountSchema),
    defaultValues: {
      name: defaultValues.name ?? "",
      type: defaultValues.type ?? "REAL",
      status: defaultValues.status ?? "ACTIVE",
      brokerId: defaultValues.brokerId ?? null,
      startingBalance: defaultValues.startingBalance ?? "0",
      currentBalance: defaultValues.currentBalance ?? null,
      currentEquity: defaultValues.currentEquity ?? null,
      currency: defaultValues.currency ?? "USD",
      leverage: defaultValues.leverage ?? null,
      tags: defaultValues.tags ?? [],
      challengeStart: defaultValues.challengeStart ?? null,
      challengeEnd: defaultValues.challengeEnd ?? null,
      dailyDDLimit: defaultValues.dailyDDLimit ?? 3,
      weeklyDDLimit: defaultValues.weeklyDDLimit ?? 5,
      maxDDLimit: defaultValues.maxDDLimit ?? 10,
      dailyRiskCapR: defaultValues.dailyRiskCapR ?? null,
    },
  });

  const accountType = form.watch("type");
  const isPropChallenge = accountType === "PROP_CHALLENGE";
  const isProp = accountType === "PROP_CHALLENGE" || accountType === "PROP_FUNDED";
  const shouldShowChallenge = showChallengeFields ?? isPropChallenge;

  const handleSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    try {
      await onSubmit({
        ...values,
        tags: stringToTags(tagDraft),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save account";
      setServerError(message);
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit} className={cn("space-y-6", className)} noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Account name</FormLabel>
                <FormControl>
                  <Input placeholder="FTMO 100K Challenge" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Type</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="REAL">Live</SelectItem>
                    <SelectItem value="DEMO">Demo</SelectItem>
                    <SelectItem value="PROP_CHALLENGE">Prop Challenge</SelectItem>
                    <SelectItem value="PROP_FUNDED">Prop Funded</SelectItem>
                    <SelectItem value="PAPER">Paper</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="brokerId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Broker</FormLabel>
                <Select
                  onValueChange={(v) => field.onChange(v === "__none__" ? null : v)}
                  value={field.value ?? "__none__"}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select broker" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="__none__">No broker / manual</SelectItem>
                    {brokers.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormDescription>
                  Connects sync. Leave blank for manual entry.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="currency"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Currency</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select currency" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {CURRENCIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField
            control={form.control}
            name="startingBalance"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Starting balance</FormLabel>
                <FormControl>
                  <Input
                    inputMode="decimal"
                    placeholder="10000.00"
                    startIcon={<span className="text-xs">{form.watch("currency")}</span>}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="currentBalance"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Current balance</FormLabel>
                <FormControl>
                  <Input
                    inputMode="decimal"
                    placeholder="Same as starting"
                    startIcon={<span className="text-xs">{form.watch("currency")}</span>}
                    value={field.value ?? ""}
                    onChange={(e) => field.onChange(e.target.value === "" ? null : e.target.value)}
                  />
                </FormControl>
                <FormDescription>Defaults to starting balance.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="leverage"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Leverage</FormLabel>
                <Select
                  onValueChange={(v) => field.onChange(v === "__none__" ? null : Number(v))}
                  value={field.value ? String(field.value) : "__none__"}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select leverage" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="__none__">No leverage</SelectItem>
                    {LEVERAGES.map((l) => (
                      <SelectItem key={l} value={String(l)}>
                        1:{l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {isProp ? (
          <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
            <div className="mb-3 flex items-center gap-2">
              <Badge variant="warning" className="uppercase">
                Prop firm
              </Badge>
              <p className="text-xs text-muted-foreground">
                Configure your evaluation or funded limits.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="dailyDDLimit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Daily DD limit (%)</FormLabel>
                    <FormControl>
                      <Input
                        inputMode="decimal"
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        value={field.value ?? ""}
                        onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="maxDDLimit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Max DD limit (%)</FormLabel>
                    <FormControl>
                      <Input
                        inputMode="decimal"
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        value={field.value ?? ""}
                        onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="weeklyDDLimit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Weekly DD limit (%)</FormLabel>
                    <FormControl>
                      <Input
                        inputMode="decimal"
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        value={field.value ?? ""}
                        onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="dailyRiskCapR"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Daily risk cap (R)</FormLabel>
                    <FormControl>
                      <Input
                        inputMode="decimal"
                        type="number"
                        min={0}
                        step="0.1"
                        placeholder="e.g. 2"
                        value={field.value ?? ""}
                        onChange={(e) => field.onChange(e.target.value === "" ? null : Number(e.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>
        ) : null}

        {shouldShowChallenge ? (
          <div className="rounded-xl border border-border/60 bg-muted/20 p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Challenge window
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Controller
                control={form.control}
                name="challengeStart"
                render={({ field, fieldState }) => (
                  <FormItem>
                    <FormLabel>Challenge start</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        value={toDateInputValue(field.value ?? null)}
                        onChange={(e) => field.onChange(fromDateInputValue(e.target.value))}
                      />
                    </FormControl>
                    <FormMessage>{fieldState.error?.message}</FormMessage>
                  </FormItem>
                )}
              />
              <Controller
                control={form.control}
                name="challengeEnd"
                render={({ field, fieldState }) => (
                  <FormItem>
                    <FormLabel>Challenge end</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        value={toDateInputValue(field.value ?? null)}
                        onChange={(e) => field.onChange(fromDateInputValue(e.target.value))}
                      />
                    </FormControl>
                    <FormMessage>{fieldState.error?.message}</FormMessage>
                  </FormItem>
                )}
              />
            </div>
          </div>
        ) : null}

        <FormItem>
          <FormLabel>Tags</FormLabel>
          <FormControl>
            <Input
              placeholder="e.g. eur, swing, day-trading"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
            />
          </FormControl>
          <FormDescription>
            Comma-separated. Used for filtering and reports.
          </FormDescription>
        </FormItem>

        {showStatus ? (
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Status</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="ACTIVE">Active</SelectItem>
                    <SelectItem value="PAUSED">Paused</SelectItem>
                    <SelectItem value="ARCHIVED">Archived</SelectItem>
                  </SelectContent>
                </Select>
                <FormDescription>
                  Archived accounts are hidden from default views but keep all history.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        ) : null}

        {serverError ? (
          <p
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {serverError}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-2">
          {onCancel ? (
            <Button type="button" variant="ghost" onClick={onCancel} disabled={form.formState.isSubmitting}>
              Cancel
            </Button>
          ) : null}
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                Saving…
              </>
            ) : (
              submitLabel
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
