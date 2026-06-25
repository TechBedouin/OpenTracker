import { Check, Minus } from "lucide-react";

import { SlideUp } from "@/components/motion/slide-up";
import {
  COMPARISON_COMPETITORS,
  COMPARISON_ROWS,
  type ComparisonCell,
} from "@/lib/landing/content";
import { cn } from "@/lib/utils";

function Cell({ cell, highlight }: { cell: ComparisonCell; highlight: boolean }) {
  if (cell.type === "text") {
    return (
      <span
        className={cn(
          "font-numeric text-sm font-medium tabular-nums",
          highlight ? "text-foreground" : "text-muted-foreground"
        )}
      >
        {cell.value}
      </span>
    );
  }

  if (cell.type === "check") {
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-success/15 text-success">
        <Check className="h-3.5 w-3.5" aria-hidden />
      </span>
    );
  }

  if (cell.type === "cross") {
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.04] text-muted-foreground/60">
        <Minus className="h-3.5 w-3.5" aria-hidden />
      </span>
    );
  }

  if (cell.type === "partial") {
    return (
      <span
        className={cn(
          "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium",
          highlight
            ? "bg-info/15 text-info"
            : "bg-white/[0.04] text-muted-foreground"
        )}
      >
        {cell.label ?? "Partial"}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium",
        highlight ? "bg-warning/15 text-warning" : "bg-white/[0.04] text-muted-foreground"
      )}
    >
      {cell.label ?? "Soon"}
    </span>
  );
}

export function ComparisonTable() {
  return (
    <section id="compare" className="relative py-20 sm:py-28">
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8">
        <SlideUp className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-medium uppercase tracking-wider text-primary">
            The honest comparison
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            OpenTracker vs. the rest
          </h2>
          <p className="mt-4 text-base text-muted-foreground">
            We are not trying to win on feature count. We are trying to win on
            features that actually change trader behavior.
          </p>
        </SlideUp>

        <SlideUp className="mt-12 overflow-x-auto" delay={0.1}>
          <table className="w-full border-separate border-spacing-0">
            <thead>
              <tr>
                <th className="w-1/3 px-4 py-4 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Capability
                </th>
                {COMPARISON_COMPETITORS.map((name, index) => (
                  <th
                    key={name}
                    className={cn(
                      "px-4 py-4 text-center text-sm font-semibold",
                      index === 0
                        ? "text-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    {index === 0 ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-primary">
                        {name}
                      </span>
                    ) : (
                      name
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARISON_ROWS.map((row, rowIndex) => (
                <tr key={row.feature} className="group">
                  <td
                    className={cn(
                      "px-4 py-4 text-sm font-medium text-foreground",
                      rowIndex === COMPARISON_ROWS.length - 1 &&
                        "border-b-0"
                    )}
                  >
                    {row.feature}
                  </td>
                  {row.cells.map((cell, index) => (
                    <td
                      key={index}
                      className={cn(
                        "px-4 py-4 text-center",
                        index === 0 &&
                          "bg-primary/[0.04]",
                        rowIndex < COMPARISON_ROWS.length - 1 &&
                          "border-b border-white/[0.04]"
                      )}
                    >
                      <div className="flex items-center justify-center">
                        <Cell cell={cell} highlight={index === 0} />
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </SlideUp>
      </div>
    </section>
  );
}
