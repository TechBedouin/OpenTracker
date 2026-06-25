import type { Metadata } from "next";

import { SlideUp } from "@/components/motion/slide-up";
import { FeatureGrid } from "@/components/landing/feature-grid";
import { SectionAnatomy } from "@/components/landing/section-anatomy";
import { TechStack } from "@/components/landing/tech-stack";
import { CtaSection } from "@/components/landing/cta-section";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Every feature in OpenTracker: tilt detector, behavior tax, devil's advocate AI, prop firm compliance, process score, and all twelve sections of the app.",
};

export default function FeaturesPage() {
  return (
    <>
      <section className="relative overflow-hidden pt-32 pb-8 sm:pt-40">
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
            <h1 className="text-balance text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
              Every feature, in the open
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
              No paywalled tabs. No &ldquo;pro&rdquo; feature hiding behind a
              paywall. If it is in the code, it is in your hands.
            </p>
          </SlideUp>
        </div>
      </section>

      <FeatureGrid />
      <SectionAnatomy />
      <TechStack />
      <CtaSection />
    </>
  );
}
