import { ImageResponse } from "next/og";

export const alt = "OpenTracker — the trading journal that stops you from blowing your account.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const runtime = "edge";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#09090b",
          padding: 72,
          position: "relative",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 70% 60% at 50% -10%, rgba(59,130,246,0.28), transparent 60%), radial-gradient(ellipse 60% 60% at 90% 10%, rgba(16,185,129,0.14), transparent 60%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: 0.16,
            backgroundImage:
              "linear-gradient(rgba(39,39,42,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(39,39,42,0.6) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
            maskImage:
              "radial-gradient(ellipse 70% 70% at 50% 0%, black 0%, transparent 75%)",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 14,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "linear-gradient(135deg, #3b82f6 0%, #06b6d4 100%)",
            }}
          >
            <svg
              width="30"
              height="30"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 17l5-6 4 3 5-7 4 4" />
            </svg>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 30, fontWeight: 700, color: "#fafafa" }}>
              OpenTracker
            </span>
            <span style={{ fontSize: 18, color: "#a1a1aa" }}>
              Open source · MIT licensed
            </span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 24,
            maxWidth: 1000,
          }}
        >
          <div
            style={{
              fontSize: 64,
              fontWeight: 700,
              color: "#fafafa",
              lineHeight: 1.08,
              letterSpacing: "-0.02em",
            }}
          >
            The trading journal that{" "}
            <span style={{ color: "#34d399" }}>
              stops you from blowing your account.
            </span>
          </div>
          <div style={{ fontSize: 26, color: "#a1a1aa", lineHeight: 1.4 }}>
            Tilt detector · Behavior tax · AI coach that argues against your
            trades.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.08)",
            paddingTop: 28,
          }}
        >
          <span style={{ fontSize: 22, color: "#a1a1aa" }}>
            github.com/opentracker-ott/opentracker
          </span>
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontSize: 20,
              color: "#34d399",
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 999,
                background: "#34d399",
              }}
            />
            Free forever · Self-hostable
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
