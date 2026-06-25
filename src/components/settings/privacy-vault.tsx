"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, KeyRound, Loader2, Lock, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  vaultPassphraseSchema,
  changeVaultPassphraseSchema,
  type VaultPassphraseValues,
  type ChangeVaultPassphraseValues,
} from "@/lib/validators/settings";

interface VaultResult {
  ok: boolean;
  error?: string;
}

interface PrivacyVaultProps {
  enabled: boolean;
  setVault: (passphrase: string) => Promise<VaultResult>;
  changeVault: (current: string, next: string) => Promise<VaultResult>;
  disableVault: (current: string) => Promise<VaultResult>;
}

export function PrivacyVault({ enabled, setVault, changeVault, disableVault }: PrivacyVaultProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [setupOpen, setSetupOpen] = useState(false);
  const [changeOpen, setChangeOpen] = useState(false);
  const [disableOpen, setDisableOpen] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const setupForm = useForm<VaultPassphraseValues>({
    resolver: zodResolver(vaultPassphraseSchema),
    defaultValues: { passphrase: "", confirmPassphrase: "" },
  });

  const changeForm = useForm<ChangeVaultPassphraseValues>({
    resolver: zodResolver(changeVaultPassphraseSchema),
    defaultValues: { current: "", passphrase: "", confirmPassphrase: "" },
  });

  const disableForm = useForm<{ current: string }>({
    defaultValues: { current: "" },
  });

  const refresh = () => router.refresh();

  const onSetup = setupForm.handleSubmit((values) => {
    startTransition(async () => {
      const result = await setVault(values.passphrase);
      if (!result.ok) {
        toast.error(result.error ?? "Could not enable vault.");
        return;
      }
      toast.success("Privacy vault enabled.");
      setSetupOpen(false);
      setupForm.reset();
      refresh();
    });
  });

  const onChange = changeForm.handleSubmit((values) => {
    startTransition(async () => {
      const result = await changeVault(values.current, values.passphrase);
      if (!result.ok) {
        toast.error(result.error ?? "Could not change passphrase.");
        return;
      }
      toast.success("Vault passphrase changed.");
      setChangeOpen(false);
      changeForm.reset();
      refresh();
    });
  });

  const onDisable = disableForm.handleSubmit((values) => {
    startTransition(async () => {
      const result = await disableVault(values.current);
      if (!result.ok) {
        toast.error(result.error ?? "Could not disable vault.");
        return;
      }
      toast.success("Privacy vault disabled.");
      setDisableOpen(false);
      disableForm.reset();
      refresh();
    });
  });

  const passphraseInput = (props: {
    value: string;
    onChange: (v: string) => void;
    label: string;
    autoComplete: string;
  }) => (
    <div className="space-y-1.5">
      <label className="text-sm font-medium">{props.label}</label>
      <div className="relative">
        <Input
          type={showPass ? "text" : "password"}
          autoComplete={props.autoComplete}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
        />
        <button
          type="button"
          onClick={() => setShowPass((v) => !v)}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          aria-label={showPass ? "Hide" : "Show"}
        >
          {showPass ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
        </button>
      </div>
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lock className="h-4 w-4" aria-hidden />
          Privacy vault
        </CardTitle>
        <CardDescription>
          A separate passphrase (or biometric on supported devices) gates sensitive journal entries. It is distinct from your account password.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {enabled ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-success/30 bg-success/10 p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 text-success" aria-hidden />
              <div className="flex-1 space-y-1">
                <p className="text-sm font-medium text-success">Vault is enabled</p>
                <p className="text-sm text-muted-foreground">
                  Sensitive entries require your vault passphrase to reveal, even after sign-in.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Dialog open={changeOpen} onOpenChange={setChangeOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm">
                    <KeyRound className="h-4 w-4" aria-hidden />
                    Change passphrase
                  </Button>
                </DialogTrigger>
                <DialogContent size="sm">
                  <DialogHeader>
                    <DialogTitle>Change vault passphrase</DialogTitle>
                    <DialogDescription>
                      Enter your current passphrase, then choose a new one.
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={onChange} className="space-y-3" noValidate>
                    {passphraseInput({
                      label: "Current passphrase",
                      autoComplete: "current-password",
                      value: changeForm.watch("current"),
                      onChange: (v) => changeForm.setValue("current", v),
                    })}
                    {passphraseInput({
                      label: "New passphrase",
                      autoComplete: "new-password",
                      value: changeForm.watch("passphrase"),
                      onChange: (v) => changeForm.setValue("passphrase", v),
                    })}
                    {passphraseInput({
                      label: "Confirm new passphrase",
                      autoComplete: "new-password",
                      value: changeForm.watch("confirmPassphrase"),
                      onChange: (v) => changeForm.setValue("confirmPassphrase", v),
                    })}
                    {changeForm.formState.errors.confirmPassphrase ? (
                      <p className="text-sm text-destructive">
                        {changeForm.formState.errors.confirmPassphrase.message}
                      </p>
                    ) : null}
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setChangeOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" disabled={isPending}>
                        {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                        Save
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
              <Dialog open={disableOpen} onOpenChange={setDisableOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Trash2 className="h-4 w-4" aria-hidden />
                    Disable vault
                  </Button>
                </DialogTrigger>
                <DialogContent size="sm">
                  <DialogHeader>
                    <DialogTitle>Disable privacy vault?</DialogTitle>
                    <DialogDescription>
                      Enter your current passphrase. Sensitive entries will no longer be gated.
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={onDisable} className="space-y-3" noValidate>
                    {passphraseInput({
                      label: "Current passphrase",
                      autoComplete: "current-password",
                      value: disableForm.watch("current"),
                      onChange: (v) => disableForm.setValue("current", v),
                    })}
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setDisableOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" variant="destructive" disabled={isPending}>
                        {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                        Disable
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-white/[0.06] bg-muted/20 p-4">
              <Lock className="mt-0.5 h-5 w-5 text-muted-foreground" aria-hidden />
              <div className="flex-1 space-y-1">
                <p className="text-sm font-medium text-foreground">Vault is off</p>
                <p className="text-sm text-muted-foreground">
                  Set a passphrase to lock sensitive journal entries behind an extra gate.
                </p>
              </div>
            </div>
            <Dialog open={setupOpen} onOpenChange={setSetupOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Lock className="h-4 w-4" aria-hidden />
                  Enable vault
                </Button>
              </DialogTrigger>
              <DialogContent size="sm">
                <DialogHeader>
                  <DialogTitle>Set a vault passphrase</DialogTitle>
                  <DialogDescription>
                    Choose a passphrase separate from your account password. You&apos;ll need it to reveal sensitive entries.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={onSetup} className="space-y-3" noValidate>
                  {passphraseInput({
                    label: "Passphrase",
                    autoComplete: "new-password",
                    value: setupForm.watch("passphrase"),
                    onChange: (v) => setupForm.setValue("passphrase", v),
                  })}
                  {passphraseInput({
                    label: "Confirm passphrase",
                    autoComplete: "new-password",
                    value: setupForm.watch("confirmPassphrase"),
                    onChange: (v) => setupForm.setValue("confirmPassphrase", v),
                  })}
                  {setupForm.formState.errors.confirmPassphrase ? (
                    <p className="text-sm text-destructive">
                      {setupForm.formState.errors.confirmPassphrase.message}
                    </p>
                  ) : null}
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setSetupOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={isPending}>
                      {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                      Enable
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
