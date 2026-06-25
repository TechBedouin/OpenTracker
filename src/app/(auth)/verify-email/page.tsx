import type { Metadata } from "next";
import Link from "next/link";
import { Mail } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Check your email — OpenTracker",
  description: "Verify your OpenTracker account email.",
};

export default function VerifyEmailPage() {
  return (
    <Card className="border-border/60 bg-card/80 backdrop-blur-xl">
      <CardHeader className="space-y-1 text-center">
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Mail className="h-6 w-6" aria-hidden />
        </div>
        <CardTitle className="text-2xl font-semibold tracking-tight">
          Check your inbox
        </CardTitle>
        <CardDescription>
          We sent you a verification link. Click it to activate your account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-center text-sm text-muted-foreground">
        <p>
          The link expires in 24 hours. If you don&apos;t see the email, check
          your spam folder or request a new link.
        </p>
        <p>
          <Link
            href="/sign-in"
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
