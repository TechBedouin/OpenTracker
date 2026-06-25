import * as React from "react";
import { Briefcase, FlaskConical, FileText, Target, Wallet } from "lucide-react";
import type { AccountType } from "@prisma/client";

import { cn } from "@/lib/utils";

interface AccountTypeIconProps {
  type: AccountType;
  size?: "sm" | "default" | "lg";
  withBackground?: boolean;
  className?: string;
}

const typeConfig: Record<
  AccountType,
  { icon: React.ComponentType<{ className?: string }>; tone: string; ring: string; label: string }
> = {
  REAL: {
    icon: Wallet,
    tone: "text-emerald-400",
    ring: "bg-emerald-500/15 ring-emerald-500/30",
    label: "Live",
  },
  DEMO: {
    icon: FlaskConical,
    tone: "text-zinc-300",
    ring: "bg-zinc-500/15 ring-zinc-500/30",
    label: "Demo",
  },
  PROP_CHALLENGE: {
    icon: Target,
    tone: "text-amber-400",
    ring: "bg-amber-500/15 ring-amber-500/30",
    label: "Challenge",
  },
  PROP_FUNDED: {
    icon: Briefcase,
    tone: "text-sky-400",
    ring: "bg-sky-500/15 ring-sky-500/30",
    label: "Funded",
  },
  PAPER: {
    icon: FileText,
    tone: "text-zinc-300",
    ring: "bg-zinc-500/15 ring-zinc-500/30",
    label: "Paper",
  },
};

const sizeMap = {
  sm: { box: "h-7 w-7", icon: "h-3.5 w-3.5" },
  default: { box: "h-9 w-9", icon: "h-4.5 w-4.5" },
  lg: { box: "h-12 w-12", icon: "h-6 w-6" },
};

export function AccountTypeIcon({
  type,
  size = "default",
  withBackground = true,
  className,
}: AccountTypeIconProps) {
  const config = typeConfig[type];
  const Icon = config.icon;
  const dim = sizeMap[size];

  if (!withBackground) {
    return <Icon className={cn(config.tone, dim.icon, className)} aria-hidden />;
  }

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-xl ring-1",
        dim.box,
        config.ring,
        className
      )}
      aria-label={config.label}
    >
      <Icon className={cn(dim.icon, config.tone)} aria-hidden />
    </span>
  );
}

export const accountTypeLabel: Record<AccountType, string> = {
  REAL: "Live",
  DEMO: "Demo",
  PROP_CHALLENGE: "Prop Challenge",
  PROP_FUNDED: "Prop Funded",
  PAPER: "Paper",
};
