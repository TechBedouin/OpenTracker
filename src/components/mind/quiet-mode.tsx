"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { rotatingPrompt } from "@/lib/mind/prompts";

const STORAGE_KEY = "edge.quiet-mode";

export function useQuietMode() {
  const [enabled, setEnabled] = React.useState(false);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = window.localStorage.getItem(STORAGE_KEY);
    setEnabled(stored === "1");
    setHydrated(true);
  }, []);

  React.useEffect(() => {
    if (typeof document === "undefined") return;
    if (enabled) {
      document.documentElement.dataset["quietMode"] = "true";
    } else {
      delete document.documentElement.dataset["quietMode"];
    }
    return () => {
      delete document.documentElement.dataset["quietMode"];
    };
  }, [enabled]);

  const toggle = React.useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        if (next) {
          window.localStorage.setItem(STORAGE_KEY, "1");
          toast.success("Quiet mode engaged", {
            description: "Numbers desaturated. Trade ticket hidden.",
          });
        } else {
          window.localStorage.removeItem(STORAGE_KEY);
          toast.success("Quiet mode disengaged");
        }
      }
      return next;
    });
  }, []);

  return { enabled, toggle, hydrated };
}

interface QuietModeProps {
  enabled: boolean;
  onToggle: () => void;
  className?: string;
}

export function QuietModeToggle({ enabled, onToggle, className }: QuietModeProps) {
  const prompt = React.useMemo(() => rotatingPrompt("evening"), []);
  return (
    <div
      className={cn(
        "flex flex-col items-stretch gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4",
        className
      )}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Quiet mode
          </p>
          <p className="text-sm font-semibold text-foreground">
            {enabled ? "Reflective" : "Trading view"}
          </p>
        </div>
        <Button
          type="button"
          variant={enabled ? "default" : "outline"}
          size="sm"
          onClick={onToggle}
          aria-pressed={enabled}
        >
          {enabled ? (
            <>
              <Sun className="h-4 w-4" aria-hidden /> Resume
            </>
          ) : (
            <>
              <Moon className="h-4 w-4" aria-hidden /> Engage
            </>
          )}
        </Button>
      </div>
      <p className="rounded-md border border-white/[0.06] bg-white/[0.02] p-3 text-xs text-foreground/80">
        {prompt.text}
      </p>
    </div>
  );
}
