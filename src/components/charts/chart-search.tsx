"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Sparkles, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ChartSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  semantic?: boolean;
  className?: string;
  autoFocus?: boolean;
}

const SUGGESTIONS = [
  "Winning XAUUSD London longs",
  "15m CHoCH setups",
  "A+ FVGs on EURUSD",
  "Order blocks NY session",
];

export function ChartSearch({
  value,
  onChange,
  placeholder = "Search charts, OCR, notes…",
  semantic = true,
  className,
  autoFocus,
}: ChartSearchProps) {
  const [focused, setFocused] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className={cn("relative", className)}>
      <div className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground"
          aria-hidden
        />
        <Input
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 120)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className="pl-9 pr-20"
        />
        <div className="absolute right-2 flex items-center gap-1">
          {value.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => onChange("")}
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </Button>
          ) : null}
          <kbd className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ⌘K
          </kbd>
        </div>
      </div>
      {focused && semantic && value.length === 0 ? (
        <div className="absolute left-0 right-0 top-full z-10 mt-1 rounded-lg border border-white/[0.08] bg-zinc-950/95 p-2 shadow-2xl backdrop-blur-2xl">
          <p className="flex items-center gap-1 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Sparkles className="h-3 w-3" aria-hidden /> Try natural language
          </p>
          <div className="flex flex-col">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(s);
                }}
                className="rounded-md px-2 py-1.5 text-left text-sm text-foreground transition-colors hover:bg-white/[0.04]"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

interface ChartSearchBarProps {
  value: string;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
}

function buildSearchUrl(
  current: URLSearchParams,
  next: string
): string {
  const params = new URLSearchParams(current.toString());
  const trimmed = next.trim();
  if (trimmed.length === 0) {
    params.delete("search");
  } else {
    params.set("search", trimmed);
  }
  params.delete("skip");
  const qs = params.toString();
  return qs.length > 0 ? `/charts?${qs}` : "/charts";
}

export function ChartSearchBar({
  value,
  placeholder = "Search charts, OCR, notes…",
  className,
  autoFocus,
}: ChartSearchBarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [local, setLocal] = React.useState(value);
  const lastPushedRef = React.useRef(value);

  React.useEffect(() => {
    setLocal(value);
    lastPushedRef.current = value;
  }, [value]);

  React.useEffect(() => {
    const handle = window.setTimeout(() => {
      if (local === lastPushedRef.current) return;
      const url = buildSearchUrl(
        new URLSearchParams(searchParams.toString()),
        local
      );
      lastPushedRef.current = local;
      router.push(url, { scroll: false });
    }, 220);
    return () => window.clearTimeout(handle);
  }, [local, router, searchParams]);

  return (
    <ChartSearch
      value={local}
      onChange={setLocal}
      placeholder={placeholder}
      className={className}
      autoFocus={autoFocus}
    />
  );
}

