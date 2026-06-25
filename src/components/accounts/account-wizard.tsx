"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  CircleDot,
  FileText,
  FlaskConical,
  Loader2,
  Target,
  Upload,
  Wallet,
} from "lucide-react";
import type { AccountType } from "@prisma/client";

import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CsvFilePicker, CsvPreview } from "@/components/accounts/csv-preview";
import { cn } from "@/lib/utils";
import { parseBrokerCSV } from "@/lib/csv/parse-broker-csv";
import type {
  ColumnMapping,
  ParseResult,
  ParsedTrade,
} from "@/lib/csv/parse-broker-csv";
import { type CreateAccountValues } from "@/lib/validators/account";

const STEPS = [
  { id: "type", title: "Type" },
  { id: "source", title: "Source" },
  { id: "details", title: "Details" },
] as const;

type StepId = (typeof STEPS)[number]["id"];
type SourceMode = "MANUAL" | "CSV";

const TYPE_OPTIONS: Array<{
  value: AccountType;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
}> = [
  {
    value: "REAL",
    title: "Live",
    description: "Real money at a broker (Pepperstone, IC Markets, etc).",
    icon: Wallet,
    tone: "text-emerald-400 bg-emerald-500/10 ring-emerald-500/30",
  },
  {
    value: "DEMO",
    title: "Demo",
    description: "Test strategies with virtual funds.",
    icon: FlaskConical,
    tone: "text-zinc-300 bg-zinc-500/10 ring-zinc-500/30",
  },
  {
    value: "PROP_CHALLENGE",
    title: "Prop challenge",
    description: "Evaluation phase with strict DD rules.",
    icon: Target,
    tone: "text-amber-400 bg-amber-500/10 ring-amber-500/30",
  },
  {
    value: "PROP_FUNDED",
    title: "Prop funded",
    description: "Post-pass funded account with scaling.",
    icon: Briefcase,
    tone: "text-sky-400 bg-sky-500/10 ring-sky-500/30",
  },
  {
    value: "PAPER",
    title: "Paper",
    description: "Pure tracking, no broker sync.",
    icon: FileText,
    tone: "text-zinc-300 bg-zinc-500/10 ring-zinc-500/30",
  },
];

interface AccountWizardProps {
  brokers: Array<{ id: string; name: string; type: string }>;
}

const CURRENCIES = ["USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "SGD", "NZD"] as const;
const LEVERAGES = [10, 30, 50, 100, 200, 500, 1000] as const;

export function AccountWizard({ brokers }: AccountWizardProps) {
  const router = useRouter();
  const [step, setStep] = React.useState<StepId>("type");
  const [accountType, setAccountType] = React.useState<AccountType | null>(null);
  const [source, setSource] = React.useState<SourceMode | null>(null);

  return (
    <div className="space-y-6">
      <StepIndicator current={step} />

      {step === "type" ? (
        <TypeStep
          value={accountType}
          onChange={setAccountType}
          onNext={() => {
            if (accountType) setStep("source");
          }}
        />
      ) : null}

      {step === "source" ? (
        <SourceStep
          value={source}
          onChange={setSource}
          onBack={() => setStep("type")}
          onNext={() => {
            if (source) setStep("details");
          }}
        />
      ) : null}

      {step === "details" && accountType && source ? (
        <DetailsStep
          accountType={accountType}
          source={source}
          brokers={brokers}
          onBack={() => setStep("source")}
          onComplete={(createdId) => {
            toast.success("Account created");
            router.push(`/accounts/${createdId}`);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function StepIndicator({ current }: { current: StepId }) {
  const currentIndex = STEPS.findIndex((s) => s.id === current);
  return (
    <ol className="flex items-center gap-3" aria-label="Wizard progress">
      {STEPS.map((s, i) => {
        const isComplete = i < currentIndex;
        const isActive = i === currentIndex;
        return (
          <React.Fragment key={s.id}>
            <li className="flex items-center gap-2">
              <span
                aria-hidden
                className={cn(
                  "inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ring-1 transition-colors",
                  isActive && "bg-primary/20 text-primary ring-primary/50",
                  isComplete && "bg-success/15 text-success ring-success/40",
                  !isActive && !isComplete && "bg-muted/40 text-muted-foreground ring-border"
                )}
              >
                {isComplete ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span
                className={cn(
                  "text-sm font-medium",
                  isActive ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {s.title}
              </span>
            </li>
            {i < STEPS.length - 1 ? (
              <span aria-hidden className="h-px w-8 bg-border" />
            ) : null}
          </React.Fragment>
        );
      })}
    </ol>
  );
}

interface TypeStepProps {
  value: AccountType | null;
  onChange: (v: AccountType) => void;
  onNext: () => void;
}

function TypeStep({ value, onChange, onNext }: TypeStepProps) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">What kind of account?</h2>
        <p className="text-sm text-muted-foreground">
          Pick the account type. You can change this later in settings.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TYPE_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const selected = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              aria-pressed={selected}
              className={cn(
                "group relative flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all",
                "hover:border-white/15 hover:bg-white/[0.03]",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                selected
                  ? "border-primary/60 bg-primary/5 ring-1 ring-primary/30"
                  : "border-white/[0.06] bg-zinc-950/40"
              )}
            >
              <span
                className={cn(
                  "inline-flex h-9 w-9 items-center justify-center rounded-xl ring-1",
                  opt.tone
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold">{opt.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{opt.description}</p>
              </div>
              {selected ? (
                <span
                  className="absolute right-3 top-3 inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground"
                  aria-hidden
                >
                  <Check className="h-3 w-3" />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-end">
        <Button type="button" disabled={!value} onClick={onNext}>
          Continue
          <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
        </Button>
      </div>
    </div>
  );
}

interface SourceStepProps {
  value: SourceMode | null;
  onChange: (v: SourceMode) => void;
  onBack: () => void;
  onNext: () => void;
}

function SourceStep({ value, onChange, onBack, onNext }: SourceStepProps) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">How do you want to add this account?</h2>
        <p className="text-sm text-muted-foreground">
          Manual entry is fastest. CSV import pulls your trade history in one shot.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SourceOption
          selected={value === "MANUAL"}
          onClick={() => onChange("MANUAL")}
          title="Enter manually"
          description="Set balance, broker, and add trades one at a time."
          icon={<CircleDot className="h-4 w-4" aria-hidden />}
        />
        <SourceOption
          selected={value === "CSV"}
          onClick={() => onChange("CSV")}
          title="Import CSV"
          description="Upload a statement from MT5, MT4, cTrader, or another broker."
          icon={<Upload className="h-4 w-4" aria-hidden />}
        />
      </div>
      <div className="flex items-center justify-between">
        <Button type="button" variant="ghost" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" aria-hidden />
          Back
        </Button>
        <Button type="button" disabled={!value} onClick={onNext}>
          Continue
          <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
        </Button>
      </div>
    </div>
  );
}

function SourceOption({
  selected,
  onClick,
  title,
  description,
  icon,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "group relative flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all",
        "hover:border-white/15 hover:bg-white/[0.03]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        selected
          ? "border-primary/60 bg-primary/5 ring-1 ring-primary/30"
          : "border-white/[0.06] bg-zinc-950/40"
      )}
    >
      <span
        className={cn(
          "inline-flex h-9 w-9 items-center justify-center rounded-xl ring-1",
          selected
            ? "bg-primary/15 text-primary ring-primary/30"
            : "bg-white/[0.04] text-muted-foreground ring-white/10"
        )}
      >
        {icon}
      </span>
      <p className="text-sm font-semibold">{title}</p>
      <p className="text-xs text-muted-foreground">{description}</p>
    </button>
  );
}

interface DetailsStepProps {
  accountType: AccountType;
  source: SourceMode;
  brokers: Array<{ id: string; name: string; type: string }>;
  onBack: () => void;
  onComplete: (id: string) => void;
}

function DetailsStep({ accountType, source, brokers, onBack, onComplete }: DetailsStepProps) {
  if (source === "CSV") {
    return (
      <CsvDetailsStep
        accountType={accountType}
        brokers={brokers}
        onBack={onBack}
        onComplete={onComplete}
      />
    );
  }
  return (
    <ManualDetailsStep
      accountType={accountType}
      brokers={brokers}
      onBack={onBack}
      onComplete={onComplete}
    />
  );
}

function ManualDetailsStep({
  accountType,
  brokers,
  onBack,
  onComplete,
}: {
  accountType: AccountType;
  brokers: Array<{ id: string; name: string; type: string }>;
  onBack: () => void;
  onComplete: (id: string) => void;
}) {
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [name, setName] = React.useState("");
  const [brokerId, setBrokerId] = React.useState<string>("");
  const [currency, setCurrency] = React.useState("USD");
  const [startingBalance, setStartingBalance] = React.useState("");
  const [leverage, setLeverage] = React.useState<string>("");
  const [challengeStart, setChallengeStart] = React.useState("");
  const [challengeEnd, setChallengeEnd] = React.useState("");

  const isChallenge = accountType === "PROP_CHALLENGE";
  const isProp = accountType === "PROP_CHALLENGE" || accountType === "PROP_FUNDED";

  const isValid = React.useMemo(() => {
    if (!name.trim()) return false;
    if (!currency) return false;
    const bal = Number(startingBalance);
    if (!Number.isFinite(bal) || bal < 0) return false;
    if (isChallenge) {
      if (!challengeStart || !challengeEnd) return false;
      if (new Date(challengeEnd) <= new Date(challengeStart)) return false;
    }
    return true;
  }, [name, currency, startingBalance, isChallenge, challengeStart, challengeEnd]);

  const handleSubmit = async () => {
    if (!isValid) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          type: accountType,
          status: "ACTIVE",
          brokerId: brokerId || null,
          currency,
          startingBalance,
          currentBalance: startingBalance,
          currentEquity: startingBalance,
          leverage: leverage ? Number(leverage) : null,
          challengeStart: isChallenge && challengeStart ? new Date(challengeStart).toISOString() : null,
          challengeEnd: isChallenge && challengeEnd ? new Date(challengeEnd).toISOString() : null,
          tags: [],
          dailyDDLimit: isProp ? 3 : 3,
          weeklyDDLimit: isProp ? 5 : 5,
          maxDDLimit: isProp ? 10 : 10,
          dailyRiskCapR: null,
        } satisfies CreateAccountValues),
      });
      const data = (await response.json().catch(() => null)) as
        | { error?: string; id?: string }
        | null;
      if (!response.ok || !data?.id) {
        throw new Error(data?.error ?? "Could not create account");
      }
      onComplete(data.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Account details</h2>
        <p className="text-sm text-muted-foreground">
          You can edit any of this later from account settings.
        </p>
      </div>

      <GlassCard className="p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="wiz-name">Account name</Label>
            <Input
              id="wiz-name"
              placeholder="FTMO 100K Challenge"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Broker</Label>
            <Select value={brokerId || "__none__"} onValueChange={setBrokerId}>
              <SelectTrigger>
                <SelectValue placeholder="Select broker" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">No broker / manual</SelectItem>
                {brokers.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Currency</Label>
            <Select value={currency} onValueChange={setCurrency}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wiz-balance">Starting balance</Label>
            <Input
              id="wiz-balance"
              inputMode="decimal"
              placeholder="10000.00"
              value={startingBalance}
              onChange={(e) => setStartingBalance(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Leverage</Label>
            <Select value={leverage || "__none__"} onValueChange={setLeverage}>
              <SelectTrigger>
                <SelectValue placeholder="Select leverage" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">No leverage</SelectItem>
                {LEVERAGES.map((l) => (
                  <SelectItem key={l} value={String(l)}>
                    1:{l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {isChallenge ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="wiz-start">Challenge start</Label>
                <Input
                  id="wiz-start"
                  type="date"
                  value={challengeStart}
                  onChange={(e) => setChallengeStart(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wiz-end">Challenge end</Label>
                <Input
                  id="wiz-end"
                  type="date"
                  value={challengeEnd}
                  onChange={(e) => setChallengeEnd(e.target.value)}
                />
              </div>
            </>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </GlassCard>

      <div className="flex items-center justify-between">
        <Button type="button" variant="ghost" onClick={onBack} disabled={isSubmitting}>
          <ArrowLeft className="mr-2 h-4 w-4" aria-hidden />
          Back
        </Button>
        <Button type="button" onClick={handleSubmit} disabled={!isValid || isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
              Creating…
            </>
          ) : (
            "Create account"
          )}
        </Button>
      </div>
    </div>
  );
}

function CsvDetailsStep({
  accountType,
  brokers,
  onBack,
  onComplete,
}: {
  accountType: AccountType;
  brokers: Array<{ id: string; name: string; type: string }>;
  onBack: () => void;
  onComplete: (id: string) => void;
}) {
  const [name, setName] = React.useState("");
  const [brokerId, setBrokerId] = React.useState<string>("");
  const [currency, setCurrency] = React.useState("USD");
  const [startingBalance, setStartingBalance] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [result, setResult] = React.useState<ParseResult | null>(null);
  const [mapping, setMapping] = React.useState<ColumnMapping | null>(null);
  const [isParsing, setIsParsing] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const isProp = accountType === "PROP_CHALLENGE" || accountType === "PROP_FUNDED";

  const handleFile = async (f: File) => {
    setError(null);
    setIsParsing(true);
    setFile(f);
    try {
      const res = await parseBrokerCSV(f);
      setResult(res);
      if (res.ok) setMapping(res.columnMapping);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse file");
    } finally {
      setIsParsing(false);
    }
  };

  const handleConfirm = async () => {
    if (!file || !result?.ok || result.parsedTrades.length === 0) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const createRes = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || file.name.replace(/\.csv$/i, ""),
          type: accountType,
          status: "ACTIVE",
          brokerId: brokerId || null,
          currency,
          startingBalance: startingBalance || "0",
          currentBalance: startingBalance || "0",
          currentEquity: startingBalance || "0",
          leverage: null,
          tags: [],
          dailyDDLimit: isProp ? 3 : 3,
          weeklyDDLimit: isProp ? 5 : 5,
          maxDDLimit: isProp ? 10 : 10,
          dailyRiskCapR: null,
          challengeStart: null,
          challengeEnd: null,
        } satisfies CreateAccountValues),
      });
      const created = (await createRes.json().catch(() => null)) as
        | { error?: string; id?: string }
        | null;
      if (!createRes.ok || !created?.id) {
        throw new Error(created?.error ?? "Could not create account");
      }

      const importRes = await fetch(`/api/accounts/${created.id}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: result.parsedTrades.map((r: ParsedTrade) => r.raw),
          fileName: file.name,
          columnMapping: mapping,
        }),
      });
      const imported = (await importRes.json().catch(() => null)) as
        | { error?: string; imported?: number; skipped?: number }
        | null;
      if (!importRes.ok) {
        throw new Error(imported?.error ?? "Created account, but trade import failed");
      }
      toast.success(
        `Account created. Imported ${imported?.imported ?? 0} trades · ${imported?.skipped ?? 0} skipped.`
      );
      onComplete(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete import");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isReady = Boolean(
    file &&
      result?.ok &&
      result.parsedTrades.length > 0 &&
      currency &&
      (startingBalance === "" || Number(startingBalance) >= 0)
  );

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Import trades from CSV</h2>
        <p className="text-sm text-muted-foreground">
          Set up the account, then upload your statement. We&apos;ll create the account and import
          in one step.
        </p>
      </div>

      <GlassCard className="space-y-4 p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="wiz-csv-name">Account name</Label>
            <Input
              id="wiz-csv-name"
              placeholder="FTMO 100K · Imported"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Broker</Label>
            <Select value={brokerId || "__none__"} onValueChange={setBrokerId}>
              <SelectTrigger>
                <SelectValue placeholder="Select broker" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">No broker / manual</SelectItem>
                {brokers.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Currency</Label>
            <Select value={currency} onValueChange={setCurrency}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="wiz-csv-balance">Starting balance</Label>
            <Input
              id="wiz-csv-balance"
              inputMode="decimal"
              placeholder="10000.00 (optional — inferred from trades if blank)"
              value={startingBalance}
              onChange={(e) => setStartingBalance(e.target.value)}
            />
          </div>
        </div>

        {!file ? (
          <CsvFilePicker onFile={handleFile} />
        ) : isParsing ? (
          <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/20 p-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Parsing…
          </div>
        ) : result ? (
          <CsvPreview
            result={result}
            fileName={file.name}
            onMappingChange={setMapping}
            confirmLabel="Create account & import"
            onConfirm={handleConfirm}
            onCancel={() => {
              setFile(null);
              setResult(null);
            }}
            isCommitting={isSubmitting}
          />
        ) : null}

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </GlassCard>

      <div className="flex items-center justify-between">
        <Button type="button" variant="ghost" onClick={onBack} disabled={isSubmitting}>
          <ArrowLeft className="mr-2 h-4 w-4" aria-hidden />
          Back
        </Button>
        <Button
          type="button"
          onClick={handleConfirm}
          disabled={!isReady || isSubmitting || isParsing}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
              Creating…
            </>
          ) : (
            "Create & import"
          )}
        </Button>
      </div>
    </div>
  );
}

export function WizardTypeBadge({ type }: { type: AccountType }) {
  const opt = TYPE_OPTIONS.find((o) => o.value === type);
  if (!opt) return null;
  const Icon = opt.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ring-1",
        opt.tone
      )}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {opt.title}
    </span>
  );
}
