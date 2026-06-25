"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Database,
  KeyRound,
  Lock,
  Palette,
  Shield,
  User,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface SettingsNavItem {
  href: string;
  label: string;
  description: string;
  icon: typeof User;
}

const NAV_ITEMS: SettingsNavItem[] = [
  {
    href: "/settings/profile",
    label: "Profile",
    description: "Name, handle, bio, timezone",
    icon: User,
  },
  {
    href: "/settings/security",
    label: "Security",
    description: "Password, 2FA, sessions, devices",
    icon: Shield,
  },
  {
    href: "/settings/appearance",
    label: "Appearance",
    description: "Theme, accent, density, font",
    icon: Palette,
  },
  {
    href: "/settings/notifications",
    label: "Notifications",
    description: "Per-category delivery matrix",
    icon: Bell,
  },
  {
    href: "/settings/api-keys",
    label: "API Keys",
    description: "BYO AI provider keys",
    icon: KeyRound,
  },
  {
    href: "/settings/data",
    label: "Data",
    description: "Import, export, GDPR",
    icon: Database,
  },
  {
    href: "/settings/privacy",
    label: "Privacy",
    description: "Vault, audit log, deletion",
    icon: Lock,
  },
];

interface SettingsSidebarProps {
  user: {
    name: string;
    email: string;
    image: string | null;
  };
}

export function SettingsSidebar({ user }: SettingsSidebarProps) {
  const pathname = usePathname();
  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <nav className="space-y-1" aria-label="Settings sections">
      <div className="mb-4 flex items-center gap-3 rounded-lg border border-white/[0.06] bg-card/40 p-3">
        <Avatar size="default">
          {user.image ? <AvatarImage src={user.image} alt={user.name} /> : null}
          <AvatarFallback>{initials || "T"}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">
            {user.name || "Trader"}
          </p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
      </div>
      <ul className="space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "group flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                  isActive
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:bg-muted/40 hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                <span className="flex-1 truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
