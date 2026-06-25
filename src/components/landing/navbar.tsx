"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Github, Menu, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { NAV_LINKS, SITE } from "@/lib/landing/content";

function Logo() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 text-sm font-semibold tracking-wide"
      aria-label={`${SITE.name} home`}
    >
      <span
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg"
        style={{
          background:
            "linear-gradient(135deg, hsl(217 91% 60%) 0%, hsl(199 89% 48%) 100%)",
        }}
        aria-hidden
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4 text-white"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M3 17l5-6 4 3 5-7 4 4" />
        </svg>
      </span>
      <span className="text-base font-semibold text-foreground">OpenTracker</span>
    </Link>
  );
}

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-base ease-out-quart",
        scrolled
          ? "border-b border-white/[0.06] bg-zinc-950/70 backdrop-blur-xl"
          : "border-b border-transparent bg-transparent"
      )}
    >
      <nav className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Logo />

        <div className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <Button asChild variant="ghost" size="sm">
            <Link href={SITE.repoUrl} target="_blank" rel="noreferrer">
              <Github className="mr-1.5" aria-hidden />
              GitHub
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/sign-up">
              Get started
              <ArrowRight className="ml-1.5" aria-hidden />
            </Link>
          </Button>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-md text-foreground transition-colors hover:bg-white/5 md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>

      {open ? (
        <div className="border-t border-white/[0.06] bg-zinc-950/95 backdrop-blur-xl md:hidden">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-1 px-4 py-4 sm:px-6">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-md px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-white/[0.06] pt-4">
              <Button asChild variant="glass">
                <Link href={SITE.repoUrl} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>
                  <Github className="mr-1.5" aria-hidden />
                  Star on GitHub
                </Link>
              </Button>
              <Button asChild>
                <Link href="/sign-up" onClick={() => setOpen(false)}>
                  Get started free
                  <ArrowRight className="ml-1.5" aria-hidden />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
