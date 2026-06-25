import { Bell, Search, ShieldCheck } from "lucide-react";

import { auth } from "@/lib/auth";
import { UserMenu } from "@/components/app/user-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export async function TopBar() {
  const session = await auth();
  const name = session?.user?.name?.split(" ")[0] ?? "Trader";
  const isVerified = !!session?.user?.email;
  const twoFactorEnabled = session?.user?.twoFactorEnabled === true;

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border/60 bg-background/80 px-4 backdrop-blur-xl sm:px-6">
      <div className="hidden flex-1 md:block">
        <div className="relative max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            placeholder="Search trades, setups, symbols…"
            className="pl-9"
            aria-label="Search"
          />
        </div>
      </div>
      <div className="ml-auto flex items-center gap-2">
        {twoFactorEnabled ? (
          <span
            className="hidden items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-xs font-medium text-success sm:inline-flex"
            aria-label="Two-factor enabled"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            2FA
          </span>
        ) : (
          <span
            className="hidden items-center gap-1.5 rounded-full border border-warning/30 bg-warning/10 px-2.5 py-1 text-xs font-medium text-warning sm:inline-flex"
            aria-label="Two-factor not enabled"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            No 2FA
          </span>
        )}
        <span className="hidden text-sm text-muted-foreground sm:inline">
          {name}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" aria-hidden />
        </Button>
        <UserMenu />
      </div>
      {isVerified ? null : null}
    </header>
  );
}
