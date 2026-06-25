import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "1.5rem",
      screens: {
        "2xl": "1440px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
        },
        info: {
          DEFAULT: "hsl(var(--info))",
          foreground: "hsl(var(--info-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        chart: {
          "1": "hsl(var(--chart-1))",
          "2": "hsl(var(--chart-2))",
          "3": "hsl(var(--chart-3))",
          "4": "hsl(var(--chart-4))",
          "5": "hsl(var(--chart-5))",
          "6": "hsl(var(--chart-6))",
          grid: "hsl(var(--chart-grid))",
        },
      },
      fontFamily: {
        sans: [
          "var(--font-sans)",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
        mono: [
          "var(--font-mono)",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
        display: ["var(--font-display)", "ui-sans-serif", "system-ui"],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        xl: "var(--radius-card)",
        "2xl": "var(--radius-modal)",
        "3xl": "calc(var(--radius-modal) + 0.5rem)",
        card: "var(--radius-card)",
        modal: "var(--radius-modal)",
      },
      boxShadow: {
        sm: "var(--shadow-sm)",
        DEFAULT: "var(--shadow)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
        xl: "var(--shadow-xl)",
        "2xl": "var(--shadow-2xl)",
        "glow-blue": "var(--shadow-glow-blue)",
        "glow-emerald": "var(--shadow-glow-emerald)",
        "glow-crimson": "var(--shadow-glow-crimson)",
        "inner-glow": "inset 0 1px 0 0 rgb(255 255 255 / 0.05)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        shimmer: {
          "0%": { backgroundPosition: "200% 0" },
          "100%": { backgroundPosition: "-200% 0" },
        },
        breathe: {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.6", transform: "scale(1.08)" },
        },
        "pulse-ring": {
          "0%": { transform: "scale(0.95)", opacity: "0.8" },
          "100%": { transform: "scale(1.6)", opacity: "0" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "fade-out": {
          from: { opacity: "1" },
          to: { opacity: "0" },
        },
        "slide-up": {
          from: { transform: "translateY(8px)", opacity: "0" },
          to: { transform: "translateY(0)", opacity: "1" },
        },
        "slide-down": {
          from: { transform: "translateY(-8px)", opacity: "0" },
          to: { transform: "translateY(0)", opacity: "1" },
        },
        "slide-in-right": {
          from: { transform: "translateX(100%)" },
          to: { transform: "translateX(0)" },
        },
        "slide-in-left": {
          from: { transform: "translateX(-100%)" },
          to: { transform: "translateX(0)" },
        },
        "scale-in": {
          from: { transform: "scale(0.96)", opacity: "0" },
          to: { transform: "scale(1)", opacity: "1" },
        },
        "spin-slow": {
          to: { transform: "rotate(360deg)" },
        },
        ticker: {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(-50%)" },
        },
        heartbeat: {
          "0%, 100%": { transform: "scale(1)", opacity: "1" },
          "20%": { transform: "scale(1.15)", opacity: "0.85" },
          "40%": { transform: "scale(1)", opacity: "1" },
        },
        "number-flip": {
          from: { transform: "translateY(-100%)", opacity: "0" },
          to: { transform: "translateY(0)", opacity: "1" },
        },
        "glow-pulse": {
          "0%, 100%": { boxShadow: "0 0 0 0 hsl(var(--primary) / 0.4)" },
          "50%": { boxShadow: "0 0 0 8px hsl(var(--primary) / 0)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        shimmer: "shimmer 1.8s linear infinite",
        breathe: "breathe 3.2s cubic-bezier(0.76, 0, 0.24, 1) infinite",
        "pulse-ring": "pulse-ring 1.6s cubic-bezier(0.4, 0, 0.2, 1) infinite",
        "fade-in": "fade-in var(--duration-base) var(--ease-out-quart)",
        "fade-out": "fade-out var(--duration-fast) var(--ease-in-quart)",
        "slide-up": "slide-up var(--duration-slow) var(--ease-out-quart)",
        "slide-down": "slide-down var(--duration-slow) var(--ease-out-quart)",
        "slide-in-right": "slide-in-right var(--duration-slow) var(--ease-out-quart)",
        "slide-in-left": "slide-in-left var(--duration-slow) var(--ease-out-quart)",
        "scale-in": "scale-in var(--duration-base) var(--ease-out-quart)",
        "spin-slow": "spin-slow 8s linear infinite",
        ticker: "ticker 40s linear infinite",
        heartbeat: "heartbeat 1.2s ease-in-out infinite",
        "number-flip": "number-flip 600ms var(--ease-out-quart)",
        "glow-pulse": "glow-pulse 2s ease-in-out infinite",
      },
      transitionTimingFunction: {
        "out-quart": "var(--ease-out-quart)",
        "in-quart": "var(--ease-in-quart)",
        "in-out-quart": "var(--ease-in-out-quart)",
        "out-expo": "var(--ease-out-expo)",
        spring: "var(--ease-spring)",
        apple: "var(--ease-apple)",
      },
      transitionDuration: {
        fast: "var(--duration-fast)",
        base: "var(--duration-base)",
        slow: "var(--duration-slow)",
        slower: "var(--duration-slower)",
      },
      backgroundImage: {
        "gradient-blue": "var(--gradient-blue)",
        "gradient-emerald": "var(--gradient-emerald)",
        "gradient-crimson": "var(--gradient-crimson)",
        "gradient-amber": "var(--gradient-amber)",
        "gradient-violet": "var(--gradient-violet)",
        "gradient-hero": "var(--gradient-hero)",
        "gradient-text-primary": "var(--gradient-text-primary)",
        "gradient-text-success": "var(--gradient-text-success)",
        "gradient-text-danger": "var(--gradient-text-danger)",
        "gradient-equity-positive": "var(--gradient-equity-positive)",
        "gradient-equity-negative": "var(--gradient-equity-negative)",
      },
      zIndex: {
        dropdown: "var(--z-dropdown)",
        sticky: "var(--z-sticky)",
        fixed: "var(--z-fixed)",
        popover: "var(--z-popover)",
        tooltip: "var(--z-tooltip)",
        modal: "var(--z-modal)",
        "modal-backdrop": "var(--z-modal-backdrop)",
        toast: "var(--z-toast)",
        command: "var(--z-command)",
      },
      backdropBlur: {
        glass: "var(--glass-blur)",
      },
    },
  },
  plugins: [],
};

export default config;
