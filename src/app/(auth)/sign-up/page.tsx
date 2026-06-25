import type { Metadata } from "next";
import Link from "next/link";

import { SignUpForm } from "@/components/auth/sign-up-form";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export const metadata: Metadata = {
  title: "Create account — OpenTracker",
  description: "Create your OpenTracker trading journal account.",
};

export default function SignUpPage() {
  return (
    <Card className="border-border/60 bg-card/80 backdrop-blur-xl">
      <CardHeader className="space-y-1 text-center">
        <CardTitle className="text-2xl font-semibold tracking-tight">
          Create your OpenTracker account
        </CardTitle>
        <CardDescription>
          Free forever. Upgrade only when you&apos;re ready for AI coaching.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <OAuthButtons callbackUrl="/dashboard" mode="signup" />
        <div className="relative">
          <Separator />
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-card px-2 text-xs uppercase tracking-wider text-muted-foreground">
            or
          </span>
        </div>
        <SignUpForm />
        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href="/sign-in"
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
