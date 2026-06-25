import Link from "next/link";
import { ArrowRight, Check, Star } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SlideUp } from "@/components/motion/slide-up";
import { AnimatedEquityCurve } from "@/components/landing/animated-equity-curve";
import { HERO } from "@/lib/landing/content";

export function Hero() {
  return (
    <section className="relative overflow-hidden pt-32 pb-20 sm:pt-40 sm:pb-28">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 50% -10%, hsla(217, 91%, 60%, 0.20), transparent 60%), radial-gradient(ellipse 60% 50% at 80% 10%, hsla(160, 84%, 45%, 0.10), transparent 60%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.18]"
        style={{
          backgroundImage:
            "linear-gradient(hsla(240, 4%, 16%, 0.5) 1px, transparent 1px), linear-gradient(90deg, hsla(240, 4%, 16%, 0.5) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          maskImage:
            "radial-gradient(ellipse 70% 60% at 50% 0%, black 0%, transparent 70%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 70% 60% at 50% 0%, black 0%, transparent 70%)",
        }}
      />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <SlideUp>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs text-muted-foreground backdrop-blur-xl">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
              </span>
              {HERO.eyebrow}
            </span>
          </SlideUp>

          <SlideUp delay={0.05} className="mt-6">
            <h1 className="text-balance text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              The trading journal that{" "}
              <span className="gradient-text">
                stops you from blowing your account.
              </span>
            </h1>
          </SlideUp>

          <SlideUp delay={0.1} className="mt-6">
            <p className="mx-auto max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
              {HERO.subhead}
            </p>
          </SlideUp>

          <SlideUp delay={0.15} className="mt-9">
            <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild size="xl" className="w-full sm:w-auto">
                <Link href={HERO.primaryCta.href}>
                  {HERO.primaryCta.label}
                  <ArrowRight className="ml-1.5" aria-hidden />
                </Link>
              </Button>
              <Button asChild size="xl" variant="glass" className="w-full sm:w-auto">
                <Link href={HERO.secondaryCta.href} target="_blank" rel="noreferrer">
                  <Star className="mr-1.5" aria-hidden />
                  {HERO.secondaryCta.label}
                </Link>
              </Button>
            </div>
          </SlideUp>

          <SlideUp delay={0.2} className="mt-6">
            <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
              {HERO.proofPoints.map((point) => (
                <li key={point} className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-success" aria-hidden />
                  {point}
                </li>
              ))}
            </ul>
          </SlideUp>
        </div>

        <SlideUp delay={0.25} className="mt-16">
          <div className="relative mx-auto max-w-5xl overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-950/60 shadow-2xl shadow-black/40 backdrop-blur-xl">
            <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3">
              <span className="h-2.5 w-2.5 rounded-full bg-white/10" aria-hidden />
              <span className="h-2.5 w-2.5 rounded-full bg-white/10" aria-hidden />
              <span className="h-2.5 w-2.5 rounded-full bg-white/10" aria-hidden />
              <div className="ml-3 hidden flex-1 items-center justify-center sm:flex">
                <span className="rounded-md border border-white/[0.06] bg-white/[0.02] px-3 py-1 text-[11px] text-muted-foreground">
                  opentracker.app/analytics
                </span>
              </div>
            </div>

            <div className="relative h-[260px] w-full sm:h-[340px]">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "radial-gradient(ellipse 50% 60% at 50% 100%, hsla(160, 84%, 45%, 0.08), transparent 70%)",
                }}
              />
              <div className="flex items-center justify-between px-6 pt-5">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-success" aria-hidden />
                  <span className="text-xs font-medium text-foreground">
                    Equity curve
                  </span>
                  <span className="text-xs text-muted-foreground">
                    · All accounts
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md border border-success/20 bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
                  +128R
                </span>
              </div>
              <AnimatedEquityCurve className="absolute inset-x-0 bottom-0 h-[200px] w-full sm:h-[260px]" />
            </div>
          </div>
        </SlideUp>
      </div>
    </section>
  );
}
