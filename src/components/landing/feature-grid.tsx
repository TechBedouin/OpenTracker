import { SlideUp } from "@/components/motion/slide-up";
import { FeatureCard } from "@/components/landing/feature-card";
import { FEATURES } from "@/lib/landing/content";

export function FeatureGrid() {
  return (
    <section id="features" className="relative py-20 sm:py-28">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <SlideUp className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-medium uppercase tracking-wider text-primary">
            What makes it different
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Six things no other journal does
          </h2>
          <p className="mt-4 text-base text-muted-foreground">
            Most journals count your money. OpenTracker guards your process —
            because process is the only thing you can control.
          </p>
        </SlideUp>

        <div className="mt-14 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature, index) => (
            <SlideUp key={feature.title} delay={index * 0.06}>
              <FeatureCard
                icon={feature.icon}
                title={feature.title}
                description={feature.description}
                accent={feature.accent}
                tag={feature.tag}
              />
            </SlideUp>
          ))}
        </div>
      </div>
    </section>
  );
}
