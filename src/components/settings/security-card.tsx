"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, ShieldCheck, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { TwoFactorSetup } from "@/components/auth/two-factor-setup";
import {
  passwordChangeSchema,
  type PasswordChangeValues,
} from "@/lib/validators/settings";
import {
  twoFactorCodeSchema,
  type TwoFactorCodeValues,
} from "@/lib/validators";

interface SecurityCardProps {
  hasPassword: boolean;
  twoFactorEnabled: boolean;
  email: string;
  onTwoFactorChanged?: () => void;
}

export function SecurityCard({
  hasPassword,
  twoFactorEnabled,
  email,
  onTwoFactorChanged,
}: SecurityCardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [disableOpen, setDisableOpen] = useState(false);

  const handleTwoFactorChanged = () => {
    if (onTwoFactorChanged) onTwoFactorChanged();
    else router.refresh();
  };

  const passwordForm = useForm<PasswordChangeValues>({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmNewPassword: "" },
  });

  const codeForm = useForm<TwoFactorCodeValues>({
    resolver: zodResolver(twoFactorCodeSchema),
    defaultValues: { code: "" },
  });

  const onPasswordSubmit = passwordForm.handleSubmit((values) => {
    startTransition(async () => {
      const response = await fetch("/api/settings/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? "Could not update your password.");
        return;
      }
      toast.success("Password updated. Other sessions were signed out.");
      passwordForm.reset();
    });
  });

  const onDisable2FA = codeForm.handleSubmit((values) => {
    startTransition(async () => {
      const response = await fetch("/api/2fa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: values.code }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? "Could not disable 2FA.");
        return;
      }
      toast.success("Two-factor authentication disabled.");
      setDisableOpen(false);
      codeForm.reset();
      handleTwoFactorChanged();
    });
  });

  return (
    <div className="space-y-6">
      {hasPassword ? (
        <Card>
          <CardHeader>
            <CardTitle>Password</CardTitle>
            <CardDescription>
              Changing your password signs out every other session immediately.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...passwordForm}>
              <form onSubmit={onPasswordSubmit} className="space-y-4" noValidate>
                <FormField
                  control={passwordForm.control}
                  name="currentPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Current password</FormLabel>
                      <FormControl>
                        <Input type="password" autoComplete="current-password" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField
                    control={passwordForm.control}
                    name="newPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>New password</FormLabel>
                        <FormControl>
                          <Input type="password" autoComplete="new-password" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={passwordForm.control}
                    name="confirmNewPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Confirm new password</FormLabel>
                        <FormControl>
                          <Input type="password" autoComplete="new-password" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <Button type="submit" disabled={isPending}>
                  {isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                      Updating…
                    </>
                  ) : (
                    "Update password"
                  )}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Password</CardTitle>
            <CardDescription>
              This account uses social sign-in. Manage your password through your provider.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Two-factor authentication</CardTitle>
          <CardDescription>
            Add a TOTP authenticator app code at sign-in. Strongly recommended for accounts holding real money data.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {twoFactorEnabled ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-success/30 bg-success/10 p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 text-success" aria-hidden />
                <div className="flex-1 space-y-1">
                  <p className="text-sm font-medium text-success">2FA is enabled</p>
                  <p className="text-sm text-muted-foreground">
                    You&apos;ll need a code from your authenticator app for{" "}
                    <span className="font-medium text-foreground">{email}</span>.
                  </p>
                </div>
              </div>
              <Dialog open={disableOpen} onOpenChange={setDisableOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm">
                    <ShieldAlert className="mr-2 h-4 w-4" aria-hidden />
                    Disable 2FA
                  </Button>
                </DialogTrigger>
                <DialogContent size="sm">
                  <DialogHeader>
                    <DialogTitle>Disable two-factor authentication?</DialogTitle>
                    <DialogDescription>
                      Enter a code from your authenticator app or a backup code to confirm.
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...codeForm}>
                    <form onSubmit={onDisable2FA} className="space-y-4" noValidate>
                      <FormField
                        control={codeForm.control}
                        name="code"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Authentication code</FormLabel>
                            <FormControl>
                              <Input
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                placeholder="123456"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <DialogFooter>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setDisableOpen(false)}
                        >
                          Cancel
                        </Button>
                        <Button type="submit" variant="destructive" disabled={isPending}>
                          {isPending ? "Disabling…" : "Disable 2FA"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </div>
          ) : (
            <TwoFactorSetup onComplete={handleTwoFactorChanged} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
