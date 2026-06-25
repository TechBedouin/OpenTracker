"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";

interface OAuthButtonsProps {
  callbackUrl?: string;
  mode?: "signin" | "signup";
}

export function OAuthButtons({ callbackUrl = "/dashboard", mode = "signin" }: OAuthButtonsProps) {
  const [pending, setPending] = useState<"google" | "apple" | null>(null);

  const start = (provider: "google" | "apple") => {
    setPending(provider);
    void signIn(provider, { callbackUrl });
  };

  const label = mode === "signup" ? "Sign up" : "Continue";

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <Button
        type="button"
        variant="outline"
        disabled={pending !== null}
        onClick={() => start("google")}
      >
        {pending === "google" ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
        ) : (
          <GoogleIcon className="mr-2 h-4 w-4" />
        )}
        {label} with Google
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={pending !== null}
        onClick={() => start("apple")}
      >
        {pending === "apple" ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
        ) : (
          <AppleIcon className="mr-2 h-4 w-4" />
        )}
        {label} with Apple
      </Button>
    </div>
  );
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden
      focusable="false"
    >
      <path
        fill="currentColor"
        d="M21.35 11.1H12v3.2h5.34c-.23 1.46-1.66 4.28-5.34 4.28-3.22 0-5.84-2.66-5.84-5.95S8.78 6.68 12 6.68c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.78 4.18 14.6 3.28 12 3.28 6.92 3.28 2.8 7.4 2.8 12.48S6.92 21.68 12 21.68c6.93 0 9.5-4.86 9.5-9.35 0-.63-.07-1.1-.15-1.23Z"
      />
    </svg>
  );
}

function AppleIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden
      focusable="false"
    >
      <path
        fill="currentColor"
        d="M16.36 12.71c-.02-2.32 1.9-3.43 1.98-3.49-1.08-1.58-2.76-1.8-3.36-1.83-1.43-.14-2.78.84-3.51.84-.74 0-1.84-.82-3.03-.8-1.56.02-3 .91-3.8 2.31-1.62 2.81-.42 6.96 1.17 9.24.78 1.12 1.7 2.37 2.91 2.33 1.17-.05 1.61-.76 3.03-.76 1.4 0 1.81.76 3.05.74 1.26-.02 2.06-1.13 2.83-2.26.89-1.3 1.26-2.56 1.28-2.63-.03-.01-2.45-.94-2.55-3.69ZM14.04 5.7c.65-.78 1.08-1.87.96-2.95-.93.04-2.05.62-2.72 1.4-.6.69-1.12 1.79-.98 2.85 1.04.08 2.1-.53 2.74-1.3Z"
      />
    </svg>
  );
}
