"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  Archive,
  Loader2,
  Pause,
  Play,
  Save,
  Trash2,
} from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AccountForm, type AccountBrokerOption } from "@/components/accounts/account-form";
import {
  type CreateAccountValues,
  type UpdateAccountValues,
} from "@/lib/validators/account";
import type { AccountWithRelations } from "@/lib/queries/accounts";
import { formatCurrency } from "@/lib/utils";

interface AccountSettingsProps {
  account: AccountWithRelations;
  brokers: AccountBrokerOption[];
  isPaused: boolean;
  isArchived: boolean;
}

export function AccountSettingsForm({ account, brokers, isPaused, isArchived }: AccountSettingsProps) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = React.useState(false);
  const [manualBalance, setManualBalance] = React.useState(
    account.currentBalance ? account.currentBalance.toString() : "0"
  );
  const [isUpdatingBalance, setIsUpdatingBalance] = React.useState(false);
  const [balanceNote, setBalanceNote] = React.useState("");

  const handleSave = async (values: CreateAccountValues) => {
    const payload: UpdateAccountValues = {
      ...values,
      name: values.name,
      type: values.type,
      status: values.status,
      startingBalance: values.startingBalance,
      currentBalance: values.currentBalance,
      currentEquity: values.currentEquity,
      currency: values.currency,
      leverage: values.leverage,
      tags: values.tags,
      brokerId: values.brokerId,
      challengeStart: values.challengeStart,
      challengeEnd: values.challengeEnd,
      dailyDDLimit: values.dailyDDLimit,
      weeklyDDLimit: values.weeklyDDLimit,
      maxDDLimit: values.maxDDLimit,
      dailyRiskCapR: values.dailyRiskCapR,
    };
    const response = await fetch(`/api/accounts/${account.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(data?.error ?? "Could not save account");
    }
    toast.success("Account updated");
    router.refresh();
  };

  const updateStatus = async (next: "ACTIVE" | "PAUSED" | "ARCHIVED") => {
    setIsUpdatingStatus(true);
    try {
      const response = await fetch(`/api/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Could not update status");
      }
      toast.success(
        next === "ARCHIVED" ? "Account archived" : next === "PAUSED" ? "Account paused" : "Account resumed"
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const updateBalance = async () => {
    setIsUpdatingBalance(true);
    try {
      const response = await fetch(`/api/accounts/${account.id}/balance`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentBalance: manualBalance,
          currentEquity: manualBalance,
          note: balanceNote.trim() || "Manual balance update",
        }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Could not update balance");
      }
      toast.success("Balance updated");
      setBalanceNote("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setIsUpdatingBalance(false);
    }
  };

  const deleteAccount = async () => {
    setIsDeleting(true);
    try {
      const response = await fetch(`/api/accounts/${account.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Could not delete account");
      }
      toast.success("Account deleted");
      router.push("/accounts");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Account details</CardTitle>
          <CardDescription>
            Update name, broker, currency, leverage, and prop firm limits.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AccountForm
            defaultValues={{
              name: account.name,
              type: account.type,
              status: account.status,
              brokerId: account.brokerId,
              startingBalance: account.startingBalance.toString(),
              currentBalance: account.currentBalance?.toString() ?? null,
              currentEquity: account.currentEquity?.toString() ?? null,
              currency: account.currency,
              leverage: account.leverage,
              tags: account.tags,
              challengeStart: account.challengeStart
                ? new Date(account.challengeStart).toISOString()
                : null,
              challengeEnd: account.challengeEnd
                ? new Date(account.challengeEnd).toISOString()
                : null,
              dailyDDLimit: Number(account.dailyDDLimit.toString()),
              weeklyDDLimit: Number(account.weeklyDDLimit.toString()),
              maxDDLimit: Number(account.maxDDLimit.toString()),
              dailyRiskCapR: account.dailyRiskCapR,
            }}
            brokers={brokers}
            onSubmit={handleSave}
            submitLabel="Save changes"
            showStatus
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Status</CardTitle>
          <CardDescription>
            Pause to stop syncing, archive to hide from default views, or delete permanently.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {isArchived ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => updateStatus("ACTIVE")}
              disabled={isUpdatingStatus}
            >
              <Play className="h-4 w-4" aria-hidden />
              Restore from archive
            </Button>
          ) : isPaused ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => updateStatus("ACTIVE")}
              disabled={isUpdatingStatus}
            >
              <Play className="h-4 w-4" aria-hidden />
              Resume
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => updateStatus("PAUSED")}
              disabled={isUpdatingStatus}
            >
              <Pause className="h-4 w-4" aria-hidden />
              Pause
            </Button>
          )}
          {!isArchived ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => updateStatus("ARCHIVED")}
              disabled={isUpdatingStatus}
            >
              <Archive className="h-4 w-4" aria-hidden />
              Archive
            </Button>
          ) : null}

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="destructive" className="ml-auto" disabled={isDeleting}>
                <Trash2 className="h-4 w-4" aria-hidden />
                Delete account
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this account?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently removes the account and all related sync logs. Trade history
                  on this account will be cascaded. This cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={deleteAccount}
                  disabled={isDeleting}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      Deleting…
                    </>
                  ) : (
                    "Delete account"
                  )}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Manual balance update</CardTitle>
          <CardDescription>
            Use this when your broker isn&apos;t connected. Every change is logged and auditable.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bal">Current balance ({account.currency})</Label>
              <Input
                id="bal"
                inputMode="decimal"
                value={manualBalance}
                onChange={(e) => setManualBalance(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Currently recorded as{" "}
                {formatCurrency(
                  Number(account.currentBalance?.toString() ?? account.startingBalance.toString()),
                  account.currency
                )}
                .
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="note">Note (optional)</Label>
              <Input
                id="note"
                placeholder="e.g. weekly update, manual reconciliation"
                value={balanceNote}
                onChange={(e) => setBalanceNote(e.target.value)}
                maxLength={240}
              />
            </div>
          </div>
          <Button
            type="button"
            onClick={updateBalance}
            disabled={isUpdatingBalance || !manualBalance || Number.isNaN(Number(manualBalance))}
          >
            {isUpdatingBalance ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Updating…
              </>
            ) : (
              <>
                <Save className="h-4 w-4" aria-hidden />
                Update balance
              </>
            )}
          </Button>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <AlertTriangle className="h-3 w-3" aria-hidden />
            Drawdown is recomputed from the starting balance on every update.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
