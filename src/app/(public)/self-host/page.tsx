import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Terminal } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SlideUp } from "@/components/motion/slide-up";
import { CtaSection } from "@/components/landing/cta-section";
import { SITE } from "@/lib/landing/content";

export const metadata: Metadata = {
  title: "Self-host",
  description:
    "Run OpenTracker on your own machine in under 10 minutes. Clone, install, connect Supabase, push the schema, and start trading.",
};

interface Step {
  number: number;
  title: string;
  body: string;
  code?: string;
  lang?: string;
}

const STEPS: Step[] = [
  {
    number: 1,
    title: "Clone the repo",
    body: "Grab the source and drop into the app directory.",
    code: `git clone ${SITE.repoUrl}.git
cd opentracker/app`,
  },
  {
    number: 2,
    title: "Install dependencies",
    body: "Node 20 or newer. The install takes about a minute.",
    code: `npm install`,
  },
  {
    number: 3,
    title: "Set up Supabase (free)",
    body: "Create a project at supabase.com, then open the SQL Editor and run the three extensions OpenTracker needs for crypto, trigram search, and vector embeddings.",
    code: `CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS vector;`,
  },
  {
    number: 4,
    title: "Configure your environment",
    body: "Copy the example env file and fill in your Supabase connection strings and a freshly generated NextAuth secret.",
    code: `cp .env.local.example .env.local

# Fill in:
# DATABASE_URL   -> Supabase pooler URL (port 6543)
# DIRECT_URL     -> Supabase direct URL (port 5432)
# NEXTAUTH_SECRET-> openssl rand -base64 32`,
  },
  {
    number: 5,
    title: "Push the schema",
    body: "This creates all 81 tables. If you see extension errors, double-check step 3.",
    code: `npm run db:push`,
  },
  {
    number: 6,
    title: "Start the app",
    body: "Open http://localhost:3000 and sign up. You will land on the dashboard.",
    code: `npm run dev`,
  },
];

const DEPLOY = [
  "Push your fork to GitHub",
  "Import the repo at vercel.com",
  "Add the same env vars from .env.local",
  "Deploy and set NEXTAUTH_URL to your Vercel URL",
  "Add the Vercel URL to Supabase allowed redirect URLs",
];

function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-zinc-950/80">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Terminal className="h-3.5 w-3.5" aria-hidden />
          {lang ?? "bash"}
        </span>
        <span className="h-2 w-2 rounded-full bg-success/60" aria-hidden />
      </div>
      <pre className="overflow-x-auto p-4 text-sm leading-relaxed">
        <code className="font-numeric text-foreground/90">{code}</code>
      </pre>
    </div>
  );
}

export default function SelfHostPage() {
  return (
    <>
      <section className="relative overflow-hidden pt-32 pb-12 sm:pt-40">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(ellipse 70% 50% at 50% -10%, hsla(217, 91%, 60%, 0.18), transparent 60%)",
          }}
        />
        <div className="mx-auto w-full max-w-3xl px-4 text-center sm:px-6 lg:px-8">
          <SlideUp>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs text-muted-foreground backdrop-blur-xl">
              <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden />
              Under 10 minutes
            </span>
            <h1 className="mt-6 text-balance text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
              Self-host OpenTracker
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
              Run the whole thing on your own machine. All you need is Node 20,
              a free Supabase project, and the repo.
            </p>
          </SlideUp>
        </div>
      </section>

      <section className="relative py-12 sm:py-16">
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
          <ol className="space-y-6">
            {STEPS.map((step, index) => (
              <li key={step.number}>
                <SlideUp delay={index * 0.05}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:gap-6">
                    <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:gap-1">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 font-numeric text-sm font-semibold text-primary"
                      >
                        {step.number}
                      </span>
                      <span
                        aria-hidden
                        className="hidden h-full w-px flex-1 bg-white/[0.06] sm:block"
                      />
                    </div>
                    <div className="flex flex-1 flex-col gap-3 pb-2">
                      <div>
                        <h2 className="text-lg font-semibold tracking-tight text-foreground">
                          {step.title}
                        </h2>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                          {step.body}
                        </p>
                      </div>
                      {step.code ? <CodeBlock code={step.code} lang={step.lang} /> : null}
                    </div>
                  </div>
                </SlideUp>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="relative py-12 sm:py-16">
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
          <SlideUp className="rounded-2xl border border-white/[0.06] bg-zinc-950/50 p-8 backdrop-blur-xl">
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                Optional
              </span>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Deploy to Vercel
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Want your own hosted instance on the free Vercel tier? Five steps.
            </p>
            <ul className="mt-5 space-y-2.5">
              {DEPLOY.map((item, index) => (
                <li key={item} className="flex items-start gap-3 text-sm text-muted-foreground">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/[0.04] font-numeric text-[11px] font-semibold text-foreground">
                    {index + 1}
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <Button asChild variant="glass" className="mt-6">
              <Link href={SITE.repoUrl} target="_blank" rel="noreferrer">
                Fork on GitHub
                <ArrowRight className="ml-1.5" aria-hidden />
              </Link>
            </Button>
          </SlideUp>
        </div>
      </section>

      <CtaSection />
    </>
  );
}
