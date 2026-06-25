import type { Metadata } from "next";
import { prisma } from "@/lib/db";

import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Set new password — OpenTracker",
  description: "Set a new password for your OpenTracker account.",
};

interface PageProps {
  params: Promise<{ token: string }>;
}

export default async function ResetPasswordPage({ params }: PageProps) {
  const { token } = await params;
  const record = await prisma.verificationToken.findUnique({
    where: { token },
  });
  const valid = !!record && record.expires > new Date();

  return (
    <Card className="border-border/60 bg-card/80 backdrop-blur-xl">
      <CardHeader className="space-y-1 text-center">
        <CardTitle className="text-2xl font-semibold tracking-tight">
          Set a new password
        </CardTitle>
        <CardDescription>
          {valid
            ? "Choose a strong password you don't reuse anywhere else."
            : "This reset link is invalid or has expired. Request a new one."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {valid ? (
          <ResetPasswordForm token={token} />
        ) : (
          <p className="text-center text-sm text-muted-foreground">
            Please request a fresh reset link from the sign-in page.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
