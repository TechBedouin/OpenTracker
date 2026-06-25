"use client";

import * as React from "react";
import { useRouter, usePathname } from "next/navigation";
import { Check, ChevronsUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { AccountTypeIcon, accountTypeLabel } from "@/components/accounts/account-type-icon";
import { ConnectionHealth } from "@/components/accounts/connection-health";
import { cn, formatCurrency } from "@/lib/utils";
import type { AccountWithRelations } from "@/lib/queries/accounts";

interface AccountSelectorProps {
  accounts: AccountWithRelations[];
  activeId?: string | null;
  onChange?: (accountId: string) => void;
  size?: "sm" | "default";
  className?: string;
  placeholder?: string;
}

function toNumber(value: { toString(): string } | null | undefined, fallback = 0): number {
  if (!value) return fallback;
  const n = Number(value.toString());
  return Number.isFinite(n) ? n : fallback;
}

export function AccountSelector({
  accounts,
  activeId,
  onChange,
  size = "default",
  className,
  placeholder = "Select account",
}: AccountSelectorProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  const active = React.useMemo(
    () => accounts.find((a) => a.id === activeId) ?? null,
    [accounts, activeId]
  );

  const handleSelect = (id: string) => {
    setOpen(false);
    if (onChange) {
      onChange(id);
      return;
    }
    if (pathname?.startsWith("/accounts/") && pathname !== "/accounts/new") {
      router.replace(`/accounts/${id}`);
    }
  };

  const triggerSize = size === "sm" ? "h-8 text-xs" : "h-10 text-sm";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn("w-full justify-between gap-2 px-3", triggerSize, className)}
        >
          {active ? (
            <span className="flex min-w-0 items-center gap-2">
              <AccountTypeIcon type={active.type} size="sm" />
              <span className="truncate text-left">
                <span className="block truncate font-medium">{active.name}</span>
                <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  {accountTypeLabel[active.type]} · {active.currency}
                </span>
              </span>
            </span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[320px] p-1" align="start">
        {accounts.length === 0 ? (
          <p className="p-3 text-sm text-muted-foreground">No accounts yet.</p>
        ) : (
          <ul className="max-h-72 overflow-y-auto" role="listbox">
            {accounts.map((account) => {
              const isActive = account.id === activeId;
              const balance = toNumber(account.currentBalance, toNumber(account.startingBalance));
              return (
                <li key={account.id} role="option" aria-selected={isActive}>
                  <button
                    type="button"
                    onClick={() => handleSelect(account.id)}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-sm transition-colors",
                      "hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                      isActive && "bg-white/[0.04]"
                    )}
                  >
                    <AccountTypeIcon type={account.type} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-medium">{account.name}</p>
                        {isActive ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                        ) : null}
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span className="uppercase tracking-wider">
                          {accountTypeLabel[account.type]} · {account.currency}
                        </span>
                        <span className="font-numeric tabular-nums">
                          {formatCurrency(balance, account.currency, { maximumFractionDigits: 0 })}
                        </span>
                      </div>
                      <div className="mt-1">
                        <ConnectionHealth
                          status={account.syncStatus}
                          lastSyncAt={account.lastSyncAt}
                          showLabel={false}
                        />
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

export function AccountSelectorSkeleton() {
  return (
    <div className="flex items-center gap-2">
      <Skeleton className="h-7 w-7 rounded-md" />
      <div className="flex-1 space-y-1">
        <Skeleton className="h-3 w-3/5" />
        <Skeleton className="h-2.5 w-2/5" />
      </div>
    </div>
  );
}
