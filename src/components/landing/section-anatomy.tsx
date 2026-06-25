import { SlideUp } from "@/components/motion/slide-up";
import { APP_SECTIONS } from "@/lib/landing/content";
import { cn } from "@/lib/utils";

export function SectionAnatomy() {
  return (
    <section id="anatomy" className="relative py-20 sm:py-28">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <SlideUp className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-medium uppercase tracking-wider text-primary">
            The whole picture
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            One app. Twelve sections.
          </h2>
          <p className="mt-4 text-base text-muted-foreground">
            OpenTracker is not a single spreadsheet. It is a full operating
            system for a trader&apos;s career — from the first pre-trade check
            to the yearly retrospective.
          </p>
        </SlideUp>

        <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {APP_SECTIONS.map((section, index) => (
            <SlideUp
              key={section.name}
              delay={index * 0.04}
              className={cn(
                "group relative flex flex-col gap-3 rounded-xl border border-white/[0.06]",
                "bg-zinc-950/50 p-4 backdrop-blur-xl transition-all duration-base ease-out-quart",
                "hover:-translate-y-0.5 hover:border-white/15"
              )}
            >
              <div className="flex items-center justify-between">
                <span
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary/15"
                  aria-hidden
                >
                  <section.icon className="h-4 w-4" />
                </span>
                <span
                  className={cn(
                    "text-[10px] font-medium uppercase tracking-wider",
                    section.status === "shipped"
                      ? "text-success"
                      : "text-warning"
                  )}
                >
                  {section.status === "shipped" ? "Shipped" : "Soon"}
                </span>
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-foreground">
                  {section.name}
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {section.description}
                </p>
              </div>
            </SlideUp>
          ))}
        </div>
      </div>
    </section>
  );
}
