import type { Metadata } from "next";

import { Hero } from "@/components/landing/hero";
import { StatsBar } from "@/components/landing/stats-bar";
import { FeatureGrid } from "@/components/landing/feature-grid";
import { SectionAnatomy } from "@/components/landing/section-anatomy";
import { ComparisonTable } from "@/components/landing/comparison-table";
import { TechStack } from "@/components/landing/tech-stack";
import { Faq } from "@/components/landing/faq";
import { GithubCard } from "@/components/landing/github-card";
import { CtaSection } from "@/components/landing/cta-section";
import { SlideUp } from "@/components/motion/slide-up";

export const metadata: Metadata = {
  title: "The trading journal that stops you from blowing your account.",
  description:
    "Open source. Tilt detector. Behavior tax. AI coach that argues against your trades. MIT licensed, self-hostable, free forever.",
};

export default function LandingPage() {
  return (
    <>
      <Hero />

      <SlideUp className="mx-auto -mt-6 w-full max-w-5xl px-4 sm:px-6 lg:px-8">
        <StatsBar />
      </SlideUp>

      <FeatureGrid />
      <SectionAnatomy />
      <ComparisonTable />
      <TechStack />
      <GithubCard />
      <Faq />
      <CtaSection />
    </>
  );
}
