import Link from "next/link";
import { cn } from "@/lib/utils";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative min-h-screen w-full overflow-hidden",
        "flex items-center justify-center",
        "bg-background text-foreground",
        "px-4 py-12"
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(ellipse at top, hsla(217, 91%, 30%, 0.18), transparent 55%), radial-gradient(ellipse at bottom, hsla(199, 89%, 28%, 0.12), transparent 55%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-40"
        style={{
          backgroundImage:
            "linear-gradient(hsla(240, 4%, 16%, 0.4) 1px, transparent 1px), linear-gradient(90deg, hsla(240, 4%, 16%, 0.4) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage:
            "radial-gradient(ellipse at center, black 0%, transparent 70%)",
        }}
      />

      <div className="w-full max-w-md">
        <Link
          href="/"
          className="mb-8 flex items-center justify-center gap-2 text-sm font-semibold tracking-wide"
          aria-label="OpenTracker home"
        >
          <span
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg"
            style={{
              background:
                "linear-gradient(135deg, hsl(217 91% 60%) 0%, hsl(199 89% 48%) 100%)",
            }}
            aria-hidden
          >
            <span className="text-sm font-bold text-white">E</span>
          </span>
          <span className="text-base font-semibold text-foreground">OpenTracker</span>
        </Link>
        {children}
      </div>
    </div>
  );
}
