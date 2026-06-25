import type { Metadata } from "next";
import { CheckCircle2, XCircle } from "lucide-react";
import Link from "next/link";

import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Verifying email — OpenTracker",
  description: "Verifying your OpenTracker account email.",
};

interface PageProps {
  params: Promise<{ token: string }>;
}

type VerificationOutcome = "success" | "expired" | "invalid";

async function consumeToken(token: string): Promise<VerificationOutcome> {
  const record = await prisma.verificationToken.findUnique({
    where: { token },
  });
  if (!record) return "invalid";
  if (record.expires < new Date()) {
    await prisma.verificationToken.delete({ where: { token } }).catch(() => null);
    return "expired";
  }
  const userId = record.identifier;
  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { emailVerified: new Date() },
    }),
    prisma.verificationToken.delete({ where: { token } }),
  ]);
  return "success";
}

export default async function VerifyEmailTokenPage({ params }: PageProps) {
  const { token } = await params;
  const outcome = await consumeToken(token);
  const isSuccess = outcome === "success";
  const Icon = isSuccess ? CheckCircle2 : XCircle;
  const iconClass = isSuccess ? "text-success" : "text-destructive";

  return (
    <Card className="border-border/60 bg-card/80 backdrop-blur-xl">
      <CardHeader className="space-y-1 text-center">
        <div className={`mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full ${isSuccess ? "bg-success/10" : "bg-destructive/10"}`}>
          <Icon className={`h-6 w-6 ${iconClass}`} aria-hidden />
        </div>
        <CardTitle className="text-2xl font-semibold tracking-tight">
          {isSuccess ? "Email verified" : "Verification failed"}
        </CardTitle>
        <CardDescription>
          {isSuccess
            ? "Your email is confirmed. You can now use every OpenTracker feature."
            : outcome === "expired"
              ? "This verification link has expired. Request a new one below."
              : "This verification link is invalid. Request a new one below."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex justify-center pt-2">
        <Button asChild>
          <Link href={isSuccess ? "/dashboard" : "/sign-in"}>
            {isSuccess ? "Open dashboard" : "Back to sign in"}
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
