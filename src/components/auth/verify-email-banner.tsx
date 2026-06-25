"use client";

import { useState, useTransition } from "react";
import { Mail, Loader2 } from "lucide-react";

interface VerifyEmailBannerProps {
  email: string;
}

export function VerifyEmailBanner({ email }: VerifyEmailBannerProps) {
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<"idle" | "sent">("idle");

  const resend = () => {
    setStatus("idle");
    startTransition(async () => {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (response.ok) {
        setStatus("sent");
      }
    });
  };

  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-foreground"
    >
      <Mail className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
      <div className="flex-1 space-y-1">
        <p className="font-medium">Verify your email</p>
        <p className="text-muted-foreground">
          We sent a verification link to{" "}
          <span className="font-medium text-foreground">{email}</span>. Confirm it
          to unlock every OpenTracker feature.
        </p>
        <button
          type="button"
          onClick={resend}
          disabled={isPending}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground underline-offset-4 hover:underline disabled:opacity-60"
        >
          {isPending ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
              Sending…
            </>
          ) : status === "sent" ? (
            "Sent! Check your inbox."
          ) : (
            "Resend verification email →"
          )}
        </button>
      </div>
    </div>
  );
}
