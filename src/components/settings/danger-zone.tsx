"use client";

import { useState, useTransition, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface DangerZoneProps {
  hasPassword: boolean;
  twoFactorEnabled: boolean;
}

const COUNTDOWN_SECONDS = 5;

const deleteFormSchema = z
  .object({
    confirm: z.string(),
    password: z.string().min(1, "Enter your password to confirm"),
  })
  .refine((data) => data.confirm === "DELETE", {
    message: "Type DELETE to confirm",
    path: ["confirm"],
  });

type DeleteFormValues = z.infer<typeof deleteFormSchema>;

export function DangerZone({ hasPassword, twoFactorEnabled }: DangerZoneProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS);
  const [code, setCode] = useState("");

  const form = useForm<DeleteFormValues>({
    resolver: zodResolver(deleteFormSchema),
    defaultValues: { confirm: "", password: "" },
  });

  const confirmValue = form.watch("confirm");
  const passwordValue = form.watch("password");

  useEffect(() => {
    if (!open) {
      setCountdown(COUNTDOWN_SECONDS);
      setCode("");
      return;
    }
    setCountdown(COUNTDOWN_SECONDS);
    const id = setInterval(() => {
      setCountdown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [open]);

  const codeReady = !twoFactorEnabled || code.trim().length >= 6;
  const canSubmit =
    countdown === 0 &&
    confirmValue === "DELETE" &&
    passwordValue.length > 0 &&
    codeReady &&
    hasPassword;

  const onSubmit = form.handleSubmit((values) => {
    if (!canSubmit) return;
    startTransition(async () => {
      const response = await fetch("/api/settings/delete-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirm: values.confirm,
          password: values.password,
          code: twoFactorEnabled ? code.trim() : undefined,
        }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        toast.error(data?.error ?? "Could not delete account.");
        return;
      }
      toast.success(
        "Account scheduled for deletion. Sign in within 30 days to recover it.",
      );
      setOpen(false);
      await signOut({ redirect: false });
      router.push("/sign-in");
    });
  });

  return (
    <Card className="border-destructive/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-destructive">
          <AlertTriangle className="h-4 w-4" aria-hidden />
          Delete account
        </CardTitle>
        <CardDescription>
          Permanently remove your account and all associated data. This starts a
          30-day soft-delete window — sign in during that time to recover
          everything. After 30 days, it&apos;s gone for good.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4 rounded-lg border border-destructive/20 bg-destructive/5 p-4">
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive/70" aria-hidden />
              All trades, journal entries, screenshots, and accounts are erased.
            </li>
            <li className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive/70" aria-hidden />
              Your anonymized audit log is retained for compliance.
            </li>
            <li className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive/70" aria-hidden />
              Recovery is only possible by signing in within 30 days.
            </li>
          </ul>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="destructive" disabled={!hasPassword}>
                <Trash2 className="h-4 w-4" aria-hidden />
                Delete my account
              </Button>
            </DialogTrigger>
            <DialogContent size="sm">
              <DialogHeader>
                <DialogTitle className="text-destructive">
                  Delete your account
                </DialogTitle>
                <DialogDescription>
                  This is irreversible after 30 days. To confirm, type DELETE and
                  enter your password
                  {twoFactorEnabled ? " and a 2FA code" : ""}.
                </DialogDescription>
              </DialogHeader>
              {!hasPassword ? (
                <p className="rounded-md border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
                  This account uses social sign-in and can&apos;t be deleted from
                  here. Contact support to request deletion.
                </p>
              ) : (
                <Form {...form}>
                  <form onSubmit={onSubmit} className="space-y-4" noValidate>
                    <FormField
                      control={form.control}
                      name="confirm"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Type DELETE to confirm</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="DELETE"
                              autoComplete="off"
                              autoCapitalize="characters"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Password</FormLabel>
                          <FormControl>
                            <Input
                              type="password"
                              autoComplete="current-password"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    {twoFactorEnabled ? (
                      <FormItem>
                        <FormLabel>2FA code</FormLabel>
                        <FormControl>
                          <Input
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            placeholder="123456"
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    ) : null}
                    {countdown > 0 ? (
                      <p className="text-xs text-muted-foreground">
                        The delete button activates in {countdown} second
                        {countdown === 1 ? "" : "s"}.
                      </p>
                    ) : null}
                    <DialogFooter>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        variant="destructive"
                        disabled={!canSubmit || isPending}
                      >
                        {isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                            Deleting…
                          </>
                        ) : countdown > 0 ? (
                          `Delete (${countdown})`
                        ) : (
                          <>
                            <Trash2 className="h-4 w-4" aria-hidden />
                            Delete account
                          </>
                        )}
                      </Button>
                    </DialogFooter>
                  </form>
                </Form>
              )}
            </DialogContent>
          </Dialog>
        </div>
      </CardContent>
    </Card>
  );
}
