import Link from "next/link";
import {
  BarChart3,
  BookOpen,
  Brain,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  ListChecks,
  MessageCircle,
  ShieldHalf,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { NavItem } from "@/components/app/nav-item";
import { UserMenu } from "@/components/app/user-menu";
import { auth } from "@/lib/auth";
import { cn } from "@/lib/utils";

export async function Sidebar() {
  const session = await auth();
  const user = session?.user;
  const displayName = user?.name ?? "Trader";
  const email = user?.email ?? "";
  const initials = displayName
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <aside
      className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border/60 bg-card/40 backdrop-blur-xl md:flex"
      aria-label="Primary"
    >
      <div className="flex h-14 items-center gap-2 border-b border-border/60 px-4">
        <span
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-sm font-bold text-white"
          style={{
            background:
              "linear-gradient(135deg, hsl(217 91% 60%) 0%, hsl(199 89% 48%) 100%)",
          }}
          aria-hidden
        >
          E
        </span>
        <span className="text-sm font-semibold tracking-wide">OpenTracker</span>
      </div>

      <div className="border-b border-border/60 p-3">
        <button
          type="button"
          className="group flex w-full items-center justify-between rounded-md border border-border/60 bg-muted/30 px-3 py-2 text-left text-sm transition-colors hover:bg-muted/40"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary">
              <TrendingUp className="h-3.5 w-3.5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-foreground">FTMO 100K</p>
              <p className="truncate text-[11px] text-muted-foreground">$100,000</p>
            </div>
          </div>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Switch
          </span>
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-2">
        <ul className="space-y-0.5">
          <li>
            <NavItem href="/dashboard" label="Dashboard" icon={LayoutDashboard} />
          </li>
          <li>
            <NavItem href="/trades" label="Trades" icon={ListChecks} />
          </li>
          <li>
            <NavItem href="/accounts" label="Accounts" icon={Wallet} />
          </li>
          <li>
            <NavItem href="/analytics" label="Analytics" icon={BarChart3} />
          </li>
          <li>
            <NavItem href="/risk" label="Risk" icon={ShieldHalf} />
          </li>
          <li>
            <NavItem href="/analytics" label="Analytics" icon={BarChart3} />
          </li>
          <li>
            <NavItem href="/charts" label="Chart Vault" icon={ImageIcon} />
          </li>
          <li>
            <NavItem href="/playbook" label="Playbook" icon={BookOpen} />
          </li>
          <li>
            <NavItem href="/mind" label="Mind State" icon={Brain} />
          </li>
          <li>
            <NavItem href="/charts" label="Chart Vault" icon={ImageIcon} />
          </li>
          <li>
            <NavItem href="/playbook" label="Playbook" icon={BookOpen} />
          </li>
          <li>
            <NavItem href="/coach" label="AI Coach" icon={MessageCircle} badge="PRO" />
          </li>
          <li>
            <NavItem href="/goals" label="Goals" icon={Target} />
          </li>
          <li>
            <NavItem href="/reports" label="Reports" icon={FileText} />
          </li>
        </ul>
      </nav>

      <div className="border-t border-border/60 p-3">
        <Link
          href="/settings"
          className={cn(
            "flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground",
            "transition-colors hover:bg-muted/40 hover:text-foreground"
          )}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          Settings
        </Link>
        <div className="mt-2 flex items-center gap-3 rounded-md px-2 py-2">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary"
            aria-hidden
          >
            {initials || "T"}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">
              {displayName}
            </p>
            <p className="truncate text-xs text-muted-foreground">{email}</p>
          </div>
          <UserMenu />
        </div>
      </div>
    </aside>
  );
}
