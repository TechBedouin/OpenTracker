import type { Metadata } from "next";

import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TwoFactorSetup } from "@/components/auth/two-factor-setup";

export const metadata: Metadata = {
  title: "Account — OpenTracker",
  description: "Account settings.",
};

export default async function AccountPage() {
  const session = await auth();
  const twoFactorEnabled = session?.user?.twoFactorEnabled === true;
  const email = session?.user?.email ?? "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Account</h1>
        <p className="text-sm text-muted-foreground">
          Subscription, security, and recovery options. Full settings arrive in
          a later phase — for now you can enable 2FA.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Subscription</CardTitle>
          <CardDescription>
            You&apos;re on the Free tier. Stripe Checkout lands in Week 4.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button disabled variant="outline">
            Manage subscription (soon)
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Two-factor authentication</CardTitle>
          <CardDescription>
            Add an extra layer of security with a TOTP authenticator app. We
            strongly recommend this for any account that holds real money data.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {twoFactorEnabled ? (
            <div className="flex items-start gap-3 rounded-lg border border-success/30 bg-success/10 p-4">
              <div className="flex-1 space-y-1">
                <p className="text-sm font-medium text-success">2FA is enabled</p>
                <p className="text-sm text-muted-foreground">
                  You&apos;ll be asked for a code from your authenticator app on every
                  sign in for <span className="font-medium text-foreground">{email}</span>.
                </p>
              </div>
            </div>
          ) : (
            <TwoFactorSetup />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
