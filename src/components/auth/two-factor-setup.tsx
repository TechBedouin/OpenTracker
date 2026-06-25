"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Copy, Download, Loader2, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { twoFactorCodeSchema, type TwoFactorCodeValues } from "@/lib/validators";

interface TwoFactorSetupProps {
  onComplete?: () => void;
}

type SetupStep = "init" | "verify" | "backup" | "done";

interface SetupPayload {
  secret: string;
  qrCodeDataUrl: string;
}

interface VerifyPayload {
  ok: boolean;
  backupCodes: string[];
}

export function TwoFactorSetup({ onComplete }: TwoFactorSetupProps) {
  const [step, setStep] = useState<SetupStep>("init");
  const [setup, setSetup] = useState<SetupPayload | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [copied, setCopied] = useState(false);

  const form = useForm<TwoFactorCodeValues>({
    resolver: zodResolver(twoFactorCodeSchema),
    defaultValues: { code: "" },
  });

  const beginSetup = () => {
    setError(null);
    startTransition(async () => {
      const response = await fetch("/api/2fa/setup", { method: "POST" });
      if (!response.ok) {
        setError("Could not start 2FA setup. Try again.");
        return;
      }
      const data = (await response.json()) as SetupPayload;
      setSetup(data);
      setStep("verify");
    });
  };

  const verifyCode = form.handleSubmit((values) => {
    setError(null);
    startTransition(async () => {
      const response = await fetch("/api/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: values.code }),
      });
      if (!response.ok) {
        form.setError("code", {
          type: "manual",
          message: "Code did not match. Try again.",
        });
        return;
      }
      const data = (await response.json()) as VerifyPayload;
      setBackupCodes(data.backupCodes);
      setStep("backup");
    });
  });

  const copyCodes = async () => {
    await navigator.clipboard.writeText(backupCodes.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadCodes = () => {
    const blob = new Blob(
      [`OpenTracker backup codes — keep these safe\n\n${backupCodes.join("\n")}\n`],
      { type: "text/plain" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "edge-backup-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (step === "init") {
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-primary" aria-hidden />
          <div className="space-y-1">
            <p className="text-sm font-medium">Add an extra layer of security</p>
            <p className="text-sm text-muted-foreground">
              Use an authenticator app (1Password, Authy, Google Authenticator) to
              generate a code at sign-in.
            </p>
          </div>
        </div>
        {error ? (
          <p
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}
        <Button onClick={beginSetup} disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
              Preparing…
            </>
          ) : (
            "Enable 2FA"
          )}
        </Button>
      </div>
    );
  }

  if (step === "verify" && setup) {
    return (
      <div className="space-y-4">
        <div className="space-y-1">
          <p className="text-sm font-medium">Scan this QR code</p>
          <p className="text-sm text-muted-foreground">
            Open your authenticator app and scan the image. Then enter the
            6-digit code below.
          </p>
        </div>
        <div className="flex justify-center rounded-lg border border-border/60 bg-white p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={setup.qrCodeDataUrl}
            alt="Two-factor authentication QR code"
            className="h-48 w-48"
          />
        </div>
        <details className="rounded-md border border-border/60 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          <summary className="cursor-pointer font-medium text-foreground">
            Can&apos;t scan? Enter code manually
          </summary>
          <p className="mt-2 break-all font-mono">{setup.secret}</p>
        </details>
        <Form {...form}>
          <form onSubmit={verifyCode} className="space-y-3" noValidate>
            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>6-digit code</FormLabel>
                  <FormControl>
                    <Input
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="123456"
                      disabled={isPending}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                  Verifying…
                </>
              ) : (
                "Verify and continue"
              )}
            </Button>
          </form>
        </Form>
      </div>
    );
  }

  if (step === "backup") {
    return (
      <div className="space-y-4">
        <div className="space-y-1">
          <p className="text-sm font-medium">Save your backup codes</p>
          <p className="text-sm text-muted-foreground">
            If you lose your authenticator, these one-time codes are the only way
            back in. Each code works once.
          </p>
        </div>
        <ul
          className="grid grid-cols-2 gap-2 rounded-lg border border-border/60 bg-muted/30 p-4 font-mono text-sm"
          aria-label="Backup codes"
        >
          {backupCodes.map((code) => (
            <li key={code} className="select-all">
              {code}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={copyCodes}>
            {copied ? (
              <>
                <Check className="mr-2 h-4 w-4" aria-hidden />
                Copied
              </>
            ) : (
              <>
                <Copy className="mr-2 h-4 w-4" aria-hidden />
                Copy codes
              </>
            )}
          </Button>
          <Button type="button" variant="outline" onClick={downloadCodes}>
            <Download className="mr-2 h-4 w-4" aria-hidden />
            Download .txt
          </Button>
        </div>
        <Button
          onClick={() => {
            setStep("done");
            onComplete?.();
          }}
        >
          I&apos;ve saved my codes
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3 rounded-lg border border-success/30 bg-success/10 p-4">
      <ShieldCheck className="mt-0.5 h-5 w-5 text-success" aria-hidden />
      <div className="space-y-1">
        <p className="text-sm font-medium text-success">2FA is enabled</p>
        <p className="text-sm text-muted-foreground">
          You&apos;ll be asked for a code from your authenticator app on every
          sign in.
        </p>
      </div>
    </div>
  );
}
