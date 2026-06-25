import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Brain,
  Github,
  Heart,
  Layers,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { SlideUp } from "@/components/motion/slide-up";
import { CtaSection } from "@/components/landing/cta-section";
import { SITE } from "@/lib/landing/content";

export const metadata: Metadata = {
  title: "About",
  description:
    "Why OpenTracker exists: trading journals shouldn't cost $29/month forever. The thesis is process over P&L, and emotion is the primary signal.",
};

const ROADMAP = [
  {
    week: "Week 4",
    title: "Goals & Habits",
    detail: "Process Score, milestones, streaks, and daily rituals.",
  },
  {
    week: "Week 5",
    title: "Reports",
    detail: "Daily, weekly, and yearly reports. The cinematic Year Wrapped.",
  },
  {
    week: "Week 6",
    title: "Settings",
    detail: "Profile, themes, preferences, security, and 2FA TOTP.",
  },
  {
    week: "Week 7",
    title: "Prop Firm Compliance Engine",
    detail: "FTMO, The5ers, Topstep, FundedNext with real-time violation alerts.",
  },
  {
    week: "Week 8",
    title: "Broker OAuth",
    detail: "cTrader, Tradovate, and TradeLocker auto-import.",
  },
  {
    week: "Week 9",
    title: "Public profiles",
    detail: "Share a verified track record on your own terms.",
  },
  {
    week: "Week 10",
    title: "PWA + mobile",
    detail: "Installable, offline-capable, thumb-friendly.",
  },
  {
    week: "Weeks 11–12",
    title: "Polish & ship",
    detail: "Marketing site, docs, and a 1.0 release.",
  },
];

const PRINCIPLES = [
  {
    icon: Target,
    title: "Process over P&L",
    body: "A losing trade that followed your rules is celebrated more than a winning trade that broke them. The only thing you control is process — so that is what we measure.",
  },
  {
    icon: Brain,
    title: "Emotion is the primary signal",
    body: "Tilt, fear, and FOMO are not noise to filter out. They are the data. OpenTracker treats your mind state as a first-class metric, right next to your equity curve.",
  },
  {
    icon: Layers,
    title: "Own the stack",
    body: "MIT licensed. Self-host it on a $5 VPS or run it on localhost. Your trades, your habits, your mistakes — they never leave a machine you control.",
  },
];

export default function AboutPage() {
  return (
    <>
      <section className="relative overflow-hidden pt-32 pb-16 sm:pt-40 sm:pb-20">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(ellipse 70% 50% at 50% -10%, hsla(217, 91%, 60%, 0.18), transparent 60%)",
          }}
        />
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
          <SlideUp className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs text-muted-foreground backdrop-blur-xl">
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden />
              Our story
            </span>
            <h1 className="mt-6 text-balance text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
              Why OpenTracker exists
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
              Because trading journals shouldn&apos;t cost $29 a month forever.
              Because your data shouldn&apos;t live in someone else&apos;s
              database. And because no journal on the market will actually stop
              you from revenge trading.
            </p>
          </SlideUp>
        </div>
      </section>

      <section className="relative py-16 sm:py-20">
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
          <SlideUp className="space-y-6 text-base leading-relaxed text-muted-foreground">
            <p>
              OpenTracker started as a frustration. Every journal wants a
              monthly fee to show you numbers you already have. They lock your
              screenshots, your notes, and your history behind a paywall. And
              when you stop paying, you lose the tools you built your routine
              around.
            </p>
            <p>
              Worse, none of them address the real reason traders blow
              accounts: <span className="text-foreground"> emotion</span>. The
              best analytics dashboard in the world will not save you in the 90
              seconds after a stopped-out trade when you click
              &ldquo;buy&rdquo; again out of spite.
            </p>
            <p>
              So we built the journal we wanted. One that treats your
              psychology as the primary metric. One that is open source, so it
              can never be taken from you. One that is honest about what
              trading actually is — a long game of discipline, not a sprint of
              P&amp;L.
            </p>
          </SlideUp>
        </div>
      </section>

      <section className="relative py-16 sm:py-20">
        <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8">
          <SlideUp className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Three principles
            </h2>
            <p className="mt-4 text-base text-muted-foreground">
              Every feature in OpenTracker traces back to one of these.
            </p>
          </SlideUp>

          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
            {PRINCIPLES.map((principle, index) => (
              <SlideUp
                key={principle.title}
                delay={index * 0.08}
                className="flex h-full flex-col gap-4 rounded-2xl border border-white/[0.06] bg-zinc-950/50 p-6 backdrop-blur-xl"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary" aria-hidden>
                  <principle.icon className="h-5 w-5" />
                </span>
                <h3 className="text-lg font-semibold tracking-tight text-foreground">
                  {principle.title}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {principle.body}
                </p>
              </SlideUp>
            ))}
          </div>
        </div>
      </section>

      <section className="relative py-16 sm:py-20">
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
          <SlideUp>
            <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              The founder
            </h2>
            <div className="mt-6 space-y-5 text-base leading-relaxed text-muted-foreground">
              <p>
                OpenTracker is built by a trader who got tired of journaling in
                spreadsheets and paying for tools that measured the wrong
                things. The first version was a Notion database. Then a Python
                script. Then a full app — because the problem deserved a full
                app.
              </p>
              <p>
                It is open source because the best version of this tool is the
                one a thousand traders improve together. Your edge case is
                someone else&apos;s edge case. Fork it, ship the feature you
                need, and open a PR.
              </p>
              <p className="inline-flex items-center gap-2 text-sm text-foreground">
                <Heart className="h-4 w-4 text-destructive" aria-hidden />
                Built by traders, for traders.
              </p>
            </div>
          </SlideUp>
        </div>
      </section>

      <section className="relative py-16 sm:py-20">
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
          <SlideUp>
            <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              The tech
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              No black boxes. No proprietary runtime. Next.js 14 with the App
              Router, TypeScript strict, Prisma, Supabase Postgres with
              pgvector, Shadcn/ui, Recharts, and Framer Motion. Six pluggable
              AI providers so you are never locked into one.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild variant="glass">
                <Link href="/self-host">
                  <TrendingUp className="mr-1.5" aria-hidden />
                  Self-host guide
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href={SITE.repoUrl} target="_blank" rel="noreferrer">
                  <Github className="mr-1.5" aria-hidden />
                  Read the source
                </Link>
              </Button>
            </div>
          </SlideUp>
        </div>
      </section>

      <section id="roadmap" className="relative py-16 sm:py-24">
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
          <SlideUp className="text-center">
            <p className="text-xs font-medium uppercase tracking-wider text-primary">
              Where we are going
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              The 12-week roadmap
            </h2>
            <p className="mt-4 text-base text-muted-foreground">
              Weeks 1–3 are shipped. Here is the rest of the plan.
            </p>
          </SlideUp>

          <ul className="mt-12 space-y-3">
            {ROADMAP.map((item, index) => (
              <li key={item.week}>
                <SlideUp
                  delay={index * 0.04}
                  className="flex flex-col gap-2 rounded-xl border border-white/[0.06] bg-zinc-950/50 p-5 backdrop-blur-xl sm:flex-row sm:items-center sm:gap-6"
                >
                  <span className="inline-flex w-24 shrink-0 items-center gap-1.5 font-numeric text-xs font-semibold uppercase tracking-wider text-primary">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />
                    {item.week}
                  </span>
                  <div className="flex flex-1 flex-col gap-0.5">
                    <span className="text-sm font-semibold text-foreground">
                      {item.title}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {item.detail}
                    </span>
                  </div>
                  <ArrowRight className="hidden h-4 w-4 text-muted-foreground/50 sm:block" aria-hidden />
                </SlideUp>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <CtaSection />
    </>
  );
}
