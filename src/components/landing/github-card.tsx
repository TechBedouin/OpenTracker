import Link from "next/link";
import { GitFork, Star } from "lucide-react";

import { SlideUp } from "@/components/motion/slide-up";
import { SITE } from "@/lib/landing/content";

export function GithubCard() {
  return (
    <section id="github" className="relative py-20 sm:py-24">
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
        <SlideUp>
          <Link
            href={SITE.repoUrl}
            target="_blank"
            rel="noreferrer"
            className="group relative flex flex-col gap-6 overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-950/60 p-8 backdrop-blur-xl transition-all duration-base ease-out-quart hover:-translate-y-0.5 hover:border-white/15 hover:shadow-glow-blue sm:p-10"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 -z-10 opacity-60 transition-opacity duration-base group-hover:opacity-100"
              style={{
                background:
                  "radial-gradient(420px circle at 80% 0%, hsla(217, 91%, 60%, 0.10), transparent 60%)",
              }}
            />
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-foreground"
                  aria-hidden
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-5 w-5"
                    fill="currentColor"
                    aria-hidden
                  >
                    <path d="M12 .5C5.73.5.5 5.73.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 2.9-.39c.98 0 1.97.13 2.9.39 2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56C20.21 21.38 23.5 17.08 23.5 12 23.5 5.73 18.27.5 12 .5z" />
                  </svg>
                </span>
                <div>
                  <p className="text-sm text-muted-foreground">
                    {SITE.repoName.split("/")[0]}
                    <span className="text-muted-foreground/50"> / </span>
                    <span className="font-semibold text-foreground">
                      {SITE.repoName.split("/")[1]}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Public · MIT License
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-foreground transition-colors group-hover:bg-white/[0.08]">
                <Star className="h-3.5 w-3.5" aria-hidden />
                Star
              </span>
            </div>

            <p className="max-w-xl text-base text-muted-foreground">
              The open-source trader&apos;s journal with a tilt detector,
              behavior tax, and an AI coach that argues against your trades.
            </p>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full bg-primary"
                  aria-hidden
                />
                TypeScript
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Star className="h-3.5 w-3.5" aria-hidden />
                Open source
              </span>
              <span className="inline-flex items-center gap-1.5">
                <GitFork className="h-3.5 w-3.5" aria-hidden />
                Fork it, own it
              </span>
            </div>
          </Link>
        </SlideUp>
      </div>
    </section>
  );
}
