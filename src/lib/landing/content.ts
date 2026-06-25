import {
  BarChart3,
  BookOpen,
  Brain,
  CheckCircle,
  DollarSign,
  FileText,
  Github,
  Image as ImageIcon,
  LayoutDashboard,
  ListChecks,
  MessageCircle,
  Shield,
  Target,
  Wallet,
  Settings,
  ShieldHalf,
  type LucideIcon,
} from "lucide-react";

export const SITE = {
  name: "OpenTracker",
  tagline: "The trading journal that stops you from blowing your account.",
  repoUrl: "https://github.com/opentracker-ott/opentracker",
  repoName: "opentracker-ott/opentracker",
  license: "MIT",
} as const;

export const NAV_LINKS = [
  { href: "/#features", label: "Features" },
  { href: "/#compare", label: "Compare" },
  { href: "/about", label: "About" },
  { href: "/self-host", label: "Self-host" },
] as const;

export const HERO = {
  eyebrow: "Open source · MIT licensed · Self-hostable",
  headline: "The trading journal that stops you from blowing your account.",
  subhead:
    "Open source. Tilt detector. Behavior tax. An AI coach that argues against your trades before you take them.",
  primaryCta: { label: "Get started free", href: "/sign-up" },
  secondaryCta: { label: "Star on GitHub", href: SITE.repoUrl },
  proofPoints: [
    "No credit card",
    "No $29/month forever",
    "Your data, your machine",
  ],
} as const;

export interface StatItem {
  value?: number;
  text?: string;
  suffix?: string;
  prefix?: string;
  compact?: boolean;
  label: string;
}

export const STATS: StatItem[] = [
  { value: 81, label: "database models" },
  { value: 280, suffix: "+", label: "files" },
  { value: 50000, compact: true, label: "lines of code" },
  { text: "MIT", label: "licensed" },
  { text: "Self-hostable", label: "own your data" },
];

export type FeatureAccent = "blue" | "emerald" | "crimson" | "amber" | "violet";

export interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
  accent: FeatureAccent;
  tag?: string;
}

export const FEATURES: Feature[] = [
  {
    icon: Shield,
    title: "Tilt Detector",
    description:
      "Locks you out of trading when you're tilted. A 60-second breathing exercise. No other journal does this.",
    accent: "crimson",
    tag: "Exclusive",
  },
  {
    icon: DollarSign,
    title: "Behavior Tax",
    description:
      "Shows the exact dollar amount your bad habits cost you this month. Revenge trading has a price tag now.",
    accent: "amber",
  },
  {
    icon: MessageCircle,
    title: "Devil's Advocate AI",
    description:
      "Before you take a trade, the AI argues AGAINST it using your own past losses as evidence.",
    accent: "violet",
  },
  {
    icon: CheckCircle,
    title: "Prop Firm Compliance",
    description:
      "Pre-loaded rules for FTMO, The5ers, Topstep, and FundedNext. Real-time violation alerts.",
    accent: "emerald",
  },
  {
    icon: Target,
    title: "Process Score",
    description:
      "Tracks whether you followed your rules — not whether you made money. A losing trade that followed rules is celebrated.",
    accent: "blue",
  },
  {
    icon: Github,
    title: "Open Source",
    description:
      "MIT licensed. Self-host it. Own your data. Fork it, modify it, and never pay $29/month forever.",
    accent: "emerald",
  },
];

export interface AppSection {
  icon: LucideIcon;
  name: string;
  description: string;
  status: "shipped" | "planned";
}

export const APP_SECTIONS: AppSection[] = [
  {
    icon: LayoutDashboard,
    name: "Dashboard",
    description: "Your trading cockpit. Greeting, command center, daily focus.",
    status: "shipped",
  },
  {
    icon: ListChecks,
    name: "Trades",
    description:
      "Full CRUD, screenshots, filters, pre-flight checklist, edit audit log.",
    status: "shipped",
  },
  {
    icon: Wallet,
    name: "Accounts",
    description:
      "Multi-account, 3-step wizard, CSV import, combined equity, health score.",
    status: "shipped",
  },
  {
    icon: BarChart3,
    name: "Analytics",
    description:
      "Equity curve, 12 KPIs, behavior tax, regime detection, what-if simulator.",
    status: "shipped",
  },
  {
    icon: ShieldHalf,
    name: "Risk Engine",
    description:
      "Position size calculator, day capital meter, drawdown tracker, Kelly, Monte Carlo.",
    status: "shipped",
  },
  {
    icon: Brain,
    name: "Mind State",
    description:
      "Non-dismissible pre-trade modal, tilt detector, voice journaling, mood timeline.",
    status: "shipped",
  },
  {
    icon: ImageIcon,
    name: "Chart Vault",
    description:
      "Screenshot manager, Konva annotation, AI pattern detection, semantic search.",
    status: "shipped",
  },
  {
    icon: BookOpen,
    name: "Playbook",
    description:
      "Setup library, 7-step wizard, adherence score, drift detector, retirement.",
    status: "shipped",
  },
  {
    icon: MessageCircle,
    name: "AI Coach",
    description:
      "Streaming chat, trade grading, devil's advocate, weekly reviews, pattern detection.",
    status: "shipped",
  },
  {
    icon: Target,
    name: "Goals & Habits",
    description: "Process score, milestones, streaks, daily rituals.",
    status: "planned",
  },
  {
    icon: FileText,
    name: "Reports",
    description: "Daily, weekly, yearly reports. Year Wrapped cinematic recap.",
    status: "planned",
  },
  {
    icon: Settings,
    name: "Settings",
    description: "Profile, themes, preferences, security, 2FA TOTP.",
    status: "shipped",
  },
];

export const COMPARISON_COMPETITORS = [
  "OpenTracker",
  "TradeZella",
  "Tradervue",
  "FXBlue",
] as const;

export type ComparisonCell =
  | { type: "check" }
  | { type: "cross" }
  | { type: "partial"; label?: string }
  | { type: "soon"; label?: string }
  | { type: "text"; value: string };

export interface ComparisonRow {
  feature: string;
  cells: ComparisonCell[];
}

export const COMPARISON_ROWS: ComparisonRow[] = [
  {
    feature: "Tilt Detection",
    cells: [
      { type: "check" },
      { type: "cross" },
      { type: "cross" },
      { type: "cross" },
    ],
  },
  {
    feature: "Behavior Tax",
    cells: [
      { type: "check" },
      { type: "cross" },
      { type: "cross" },
      { type: "cross" },
    ],
  },
  {
    feature: "AI Coach",
    cells: [
      { type: "check" },
      { type: "partial", label: "Limited" },
      { type: "cross" },
      { type: "cross" },
    ],
  },
  {
    feature: "Devil's Advocate",
    cells: [
      { type: "check" },
      { type: "cross" },
      { type: "cross" },
      { type: "cross" },
    ],
  },
  {
    feature: "Prop Firm Compliance",
    cells: [
      { type: "check" },
      { type: "partial", label: "Limited" },
      { type: "cross" },
      { type: "cross" },
    ],
  },
  {
    feature: "Process Score",
    cells: [
      { type: "check" },
      { type: "cross" },
      { type: "cross" },
      { type: "cross" },
    ],
  },
  {
    feature: "Year Wrapped",
    cells: [
      { type: "soon", label: "Soon" },
      { type: "cross" },
      { type: "cross" },
      { type: "cross" },
    ],
  },
  {
    feature: "Open Source",
    cells: [
      { type: "check" },
      { type: "cross" },
      { type: "cross" },
      { type: "cross" },
    ],
  },
  {
    feature: "Self-Host",
    cells: [
      { type: "check" },
      { type: "cross" },
      { type: "cross" },
      { type: "cross" },
    ],
  },
  {
    feature: "Price",
    cells: [
      { type: "text", value: "Free / MIT" },
      { type: "text", value: "$29+/mo" },
      { type: "text", value: "$29+/mo" },
      { type: "text", value: "Free (limited)" },
    ],
  },
];

export interface TechItem {
  name: string;
  role: string;
  color: string;
}

export const TECH_STACK: TechItem[] = [
  { name: "Next.js 14", role: "App Router", color: "#ffffff" },
  { name: "TypeScript", role: "Strict mode", color: "#3178c6" },
  { name: "Prisma", role: "ORM", color: "#5a67d8" },
  { name: "Supabase", role: "Postgres + pgvector", color: "#3ecf8e" },
  { name: "Shadcn/ui", role: "Components", color: "#e4e4e7" },
  { name: "Recharts", role: "Charts", color: "#82ca9d" },
  { name: "Framer Motion", role: "Animation", color: "#ff0080" },
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQS: FaqItem[] = [
  {
    question: "Is it really free?",
    answer:
      "Yes. MIT licensed. Self-host it for free, or use the hosted version. No credit card, no trial, no $29/month forever.",
  },
  {
    question: "Can I import from TradeZella?",
    answer:
      "Yes. One-click CSV migration. Bring your entire trade history, screenshots, and notes with you.",
  },
  {
    question: "Does the AI need my API key?",
    answer:
      "Yes — bring your own key. OpenAI, Anthropic, OpenRouter, or Gemini. Or run local Ollama for free. No vendor lock-in.",
  },
  {
    question: "Is my data safe?",
    answer:
      "Self-host and it's 100% yours — nothing leaves your machine. The hosted version is encrypted at rest and in transit.",
  },
  {
    question: "Can I run it without any AI?",
    answer:
      "Yes. Set AI_PROVIDER=mock and the full app works without an API key. AI features return placeholder responses until you're ready.",
  },
  {
    question: "Do you support prop firms?",
    answer:
      "Pre-loaded compliance rules for FTMO, The5ers, Topstep, and FundedNext with real-time violation alerts.",
  },
];

export interface FooterColumn {
  title: string;
  links: { href: string; label: string; external?: boolean }[];
}

export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: "Product",
    links: [
      { href: "/#features", label: "Features" },
      { href: "/#compare", label: "Compare" },
      { href: "/pricing", label: "Pricing" },
      { href: "/self-host", label: "Self-host" },
      { href: "/sign-up", label: "Get started" },
    ],
  },
  {
    title: "Project",
    links: [
      { href: "/about", label: "About" },
      { href: "/about#roadmap", label: "Roadmap" },
      { href: SITE.repoUrl, label: "GitHub", external: true },
      { href: `${SITE.repoUrl}/blob/main/CONTRIBUTING.md`, label: "Contributing", external: true },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: `${SITE.repoUrl}#readme`, label: "Docs", external: true },
      { href: "/self-host", label: "Setup guide" },
      { href: `${SITE.repoUrl}/blob/main/CODE_OF_CONDUCT.md`, label: "Code of conduct", external: true },
      { href: `${SITE.repoUrl}/blob/main/SECURITY.md`, label: "Security", external: true },
    ],
  },
];

export interface Testimonial {
  quote: string;
  name: string;
  role: string;
  initials: string;
  rating: number;
}
