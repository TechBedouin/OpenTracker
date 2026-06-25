import { SlideUp } from "@/components/motion/slide-up";
import { TECH_STACK } from "@/lib/landing/content";

export function TechStack() {
  return (
    <section id="stack" className="relative py-20 sm:py-24">
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8">
        <SlideUp className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-medium uppercase tracking-wider text-primary">
            Built on a stack you can trust
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Modern. Typed. Open.
          </h2>
          <p className="mt-4 text-base text-muted-foreground">
            No black boxes. No proprietary runtime. Just the same battle-tested
            tools used by the best product teams in the world.
          </p>
        </SlideUp>

        <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
          {TECH_STACK.map((tech, index) => (
            <SlideUp
              key={tech.name}
              delay={index * 0.05}
              className="group flex items-center gap-3 rounded-xl border border-white/[0.06] bg-zinc-950/50 px-4 py-3 backdrop-blur-xl transition-all duration-base ease-out-quart hover:-translate-y-0.5 hover:border-white/15"
            >
              <span
                aria-hidden
                className="h-2.5 w-2.5 rounded-full transition-transform group-hover:scale-125"
                style={{ backgroundColor: tech.color }}
              />
              <div className="flex flex-col leading-tight">
                <span className="text-sm font-semibold text-foreground">
                  {tech.name}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {tech.role}
                </span>
              </div>
            </SlideUp>
          ))}
        </div>
      </div>
    </section>
  );
}
