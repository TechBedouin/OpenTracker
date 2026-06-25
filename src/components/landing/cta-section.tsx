import Link from "next/link";
import { ArrowRight, Github, Star } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SlideUp } from "@/components/motion/slide-up";
import { SITE } from "@/lib/landing/content";

export function CtaSection() {
  return (
    <section className="relative py-24 sm:py-32">
      <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8">
        <SlideUp className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-zinc-950/60 px-6 py-16 text-center backdrop-blur-xl sm:px-16">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10"
            style={{
              background:
                "radial-gradient(ellipse 60% 80% at 50% 0%, hsla(217, 91%, 60%, 0.18), transparent 70%), radial-gradient(ellipse 50% 70% at 50% 100%, hsla(160, 84%, 45%, 0.12), transparent 70%)",
            }}
          />
          <p className="text-xs font-medium uppercase tracking-wider text-primary">
            Free forever
          </p>
          <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Start tracking today. Not after the next bill.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground">
            Spin up the hosted version in two minutes, or clone the repo and own
            every byte. Either way, it&apos;s free.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild size="xl">
              <Link href="/sign-up">
                Get started free
                <ArrowRight className="ml-1.5" aria-hidden />
              </Link>
            </Button>
            <Button asChild size="xl" variant="glass">
              <Link href={SITE.repoUrl} target="_blank" rel="noreferrer">
                <Star className="mr-1.5" aria-hidden />
                Star on GitHub
              </Link>
            </Button>
          </div>
          <p className="mt-6 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Github className="h-3.5 w-3.5" aria-hidden />
            {SITE.repoName} · MIT licensed
          </p>
        </SlideUp>
      </div>
    </section>
  );
}
