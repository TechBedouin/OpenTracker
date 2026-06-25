import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Github, Server } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SlideUp } from "@/components/motion/slide-up";
import { CtaSection } from "@/components/landing/cta-section";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Free forever. Open source. MIT licensed. Self-host it for free or use the hosted version. No $29/month, no trial, no credit card.",
};

const SELF_HOST = [
  "Unlimited trades, accounts, and screenshots",
  "Every feature, nothing paywalled",
  "Your data never leaves your machine",
  "Bring your own AI key — or run local Ollama for free",
  "MIT licensed — fork it, modify it, own it",
];

const HOSTED = [
  "We run the servers, you do the trading",
  "Automatic backups and encryption at rest",
  "One-click CSV import from TradeZella",
  "No setup, no DevOps, no database to manage",
  "Always on the latest version",
];

export default function PricingPage() {
  return (
    <>
      <section className="relative overflow-hidden pt-32 pb-12 sm:pt-40">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(ellipse 70% 50% at 50% -10%, hsla(160, 84%, 45%, 0.14), transparent 60%)",
          }}
        />
        <div className="mx-auto w-full max-w-3xl px-4 text-center sm:px-6 lg:px-8">
          <SlideUp>
            <span className="inline-flex items-center gap-2 rounded-full border border-success/20 bg-success/10 px-3 py-1 text-xs font-medium text-success backdrop-blur-xl">
              <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden />
              Free forever
            </span>
            <h1 className="mt-6 text-balance text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
              Free. Open source. No{" "}
              <span className="gradient-text">$29/month</span> forever.
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
              There is no pricing table because there is no price. Self-host it
              for free, or use the hosted version when it launches. Either way,
              you are never paying a monthly fee for your own journal.
            </p>
          </SlideUp>
        </div>
      </section>

      <section className="relative py-12 sm:py-16">
        <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <SlideUp className="flex h-full flex-col gap-6 rounded-2xl border border-white/[0.08] bg-zinc-950/60 p-8 backdrop-blur-xl">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary" aria-hidden>
                  <Server className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-xl font-semibold tracking-tight text-foreground">
                    Self-host
                  </h2>
                  <p className="text-sm text-muted-foreground">Free, forever</p>
                </div>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="font-numeric text-4xl font-semibold tracking-tight text-foreground">
                  $0
                </span>
                <span className="text-sm text-muted-foreground">/ month</span>
              </div>
              <ul className="flex flex-1 flex-col gap-3">
                {SELF_HOST.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
              <Button asChild size="lg" variant="glass">
                <Link href="/self-host">
                  Self-host guide
                  <ArrowRight className="ml-1.5" aria-hidden />
                </Link>
              </Button>
            </SlideUp>

            <SlideUp
              delay={0.1}
              className="relative flex h-full flex-col gap-6 overflow-hidden rounded-2xl border border-primary/20 bg-zinc-950/60 p-8 backdrop-blur-xl"
            >
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 -z-10"
                style={{
                  background:
                    "radial-gradient(ellipse 60% 60% at 50% 0%, hsla(217, 91%, 60%, 0.12), transparent 70%)",
                }}
              />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary" aria-hidden>
                    <Github className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-xl font-semibold tracking-tight text-foreground">
                      Hosted
                    </h2>
                    <p className="text-sm text-muted-foreground">Coming soon</p>
                  </div>
                </div>
                <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                  Roadmap
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="font-numeric text-4xl font-semibold tracking-tight text-foreground">
                  $0
                </span>
                <span className="text-sm text-muted-foreground">/ month, always</span>
              </div>
              <ul className="flex flex-1 flex-col gap-3">
                {HOSTED.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
              <Button asChild size="lg">
                <Link href="/sign-up">
                  Get notified at launch
                  <ArrowRight className="ml-1.5" aria-hidden />
                </Link>
              </Button>
            </SlideUp>
          </div>

          <SlideUp className="mx-auto mt-10 max-w-2xl text-center text-sm text-muted-foreground" delay={0.15}>
            <p>
              OpenTracker is MIT licensed and funded by nothing but curiosity.
              If it saves your account once, that is the whole business model.
            </p>
          </SlideUp>
        </div>
      </section>

      <CtaSection />
    </>
  );
}
