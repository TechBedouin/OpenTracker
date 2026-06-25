# Edge — Premium Trader's Journal & AI Coach

The operating system for a trader's career. Built for solo retail forex traders (XAUUSD, EURUSD, major pairs) with accounts $300-$10K. Combines a Bloomberg-grade analytics terminal, Apple-grade emotional wellness, and an AI co-founder that knows your entire trading history.

> **Status:** Week 1 / Phase 1 complete. Foundation, design system, auth, and database schema shipped. Vertical slice #1 (Trade Log + Risk + Mind State) is the next milestone.

## Tech Stack

- **Framework:** Next.js 14 (App Router) + TypeScript strict
- **UI:** React 18 + Shadcn/ui + TailwindCSS + Framer Motion
- **DB:** Prisma + Supabase Postgres (with pgvector for future semantic search)
- **Auth:** NextAuth.js v5 (email/password + OAuth + 2FA TOTP)
- **AI:** Pluggable provider (OpenAI / Anthropic / OpenRouter / Gemini / Ollama / Mock)
- **Charts:** Recharts + D3.js
- **Storage:** Cloudflare R2 (S3-compatible, zero egress)
- **Email:** Resend
- **Deploy:** Vercel

## Quick Start

### 1. Install dependencies

```powershell
cd C:\Users\insar\trading\app
npm install
```

### 2. Set up the database

1. Create a free project at [supabase.com](https://supabase.com)
2. Go to **Project Settings → Database**
3. Copy **Connection string (pooler)** → `DATABASE_URL`
4. Copy **Direct connection string** → `DIRECT_URL`
5. In Supabase SQL Editor, run: `CREATE EXTENSION IF NOT EXISTS vector;` (and `pgcrypto`, `pg_trgm` — these are usually pre-enabled)

### 3. Configure environment

```powershell
Copy-Item .env.local.example .env.local
notepad .env.local
```

Fill in:
- `DATABASE_URL` and `DIRECT_URL` from step 2
- `NEXTAUTH_SECRET` (generate with: `[System.Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))`)
- Optionally: an AI provider key, OAuth keys, Resend key

### 4. Push the schema to Supabase

```powershell
npm run db:push
```

This creates all 81 tables, 61 enums, and the necessary extensions.

### 5. Run the dev server

```powershell
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000). You should be redirected to `/sign-in`. Create an account, then you land on the dashboard.

## Available Scripts

```powershell
npm run dev          # Start dev server (http://localhost:3000)
npm run build        # Production build
npm run start        # Start production server
npm run lint         # Run ESLint
npm run typecheck    # Run TypeScript type checking
npm run format       # Auto-format with Prettier
npm run db:generate  # Regenerate Prisma client
npm run db:push      # Push schema changes to DB (no migration files)
npm run db:studio    # Open Prisma Studio (DB GUI)
npm run db:seed      # Seed the database with sample data
```

## Project Structure

```
app/
├── prisma/
│   ├── schema.prisma      # 81 models, 61 enums, all sections
│   └── seed.ts            # Dev seed data
├── src/
│   ├── app/               # Next.js App Router
│   │   ├── (auth)/        # Public auth pages (sign-in, sign-up, etc.)
│   │   ├── (app)/         # Protected app pages (dashboard, etc.)
│   │   └── api/           # API routes
│   ├── components/
│   │   ├── ui/            # Shadcn primitives (35 components)
│   │   ├── motion/        # AnimatedNumber, FadeIn, SlideUp
│   │   ├── auth/          # Auth forms
│   │   └── app/           # Sidebar, top bar, nav
│   ├── lib/
│   │   ├── ai/            # Pluggable AI provider (6 providers)
│   │   ├── auth.ts        # NextAuth v5 config
│   │   ├── auth-config.ts # Edge-safe config
│   │   ├── auth-edge.ts   # Edge auth() for middleware
│   │   ├── db.ts          # Prisma singleton
│   │   ├── env.ts         # Type-safe env access
│   │   ├── motion.ts      # Framer Motion presets
│   │   ├── two-factor.ts  # TOTP + backup codes
│   │   ├── email.ts       # Resend + dev fallback
│   │   ├── rate-limit.ts  # In-memory token bucket
│   │   ├── validators.ts  # Shared zod schemas
│   │   └── utils.ts       # cn() + formatters
│   ├── styles/
│   │   └── tokens.css     # 124 design tokens
│   ├── types/
│   │   └── next-auth.d.ts # Session/User type augmentation
│   └── middleware.ts      # Route protection
├── prds/                  # 12 section PRDs + master PRD
└── README.md              # This file
```

## What's Built (Week 1 / Phase 1)

- Next.js 14 project with strict TypeScript, Tailwind 3, Shadcn/ui
- 35+ UI components (button, card, dialog, command palette, etc.)
- 3 motion components (AnimatedNumber, FadeIn, SlideUp)
- Glassmorphism design system (GlassPanel, GlassCard, StatCard)
- 124 design tokens (color, typography, motion, shadows, glass)
- Dark-mode-first with light-mode override
- 81-model Prisma schema (all 12 sections)
- 6-provider AI abstraction (OpenAI, Anthropic, OpenRouter, Gemini, Ollama, Mock)
- NextAuth v5 with email/password, Google OAuth, Apple OAuth
- 2FA TOTP with QR codes and backup codes
- Email verification, password reset
- Rate limiting on auth endpoints
- Protected dashboard with sidebar + top bar
- Sign-in, sign-up, forgot-password, reset-password, verify-email pages
- Profile + account pages with 2FA management
- Edge-safe middleware for route protection
- Form validation with zod + react-hook-form

## What's Next (Week 2 / Phase 2 — Vertical Slice #1)

Trader can log a trade end-to-end:
- Trade Log (full CRUD, screenshots, linked journal)
- Account Sync (add account wizard, CSV import)
- Risk Engine (position size calculator + Day Capital meter + DD tracker)
- Mind State (pre-trade modal, mandatory check-in)

## AI Provider Notes

The AI provider abstraction supports 6 backends out of the box. Set `AI_PROVIDER` in `.env.local`:

| Provider | Required Env | Default Model |
|---|---|---|
| `openai` | `OPENAI_API_KEY` | gpt-4o |
| `anthropic` | `ANTHROPIC_API_KEY` | claude-3-5-sonnet |
| `openrouter` | `OPENROUTER_API_KEY` | anthropic/claude-3.5-sonnet |
| `gemini` | `GEMINI_API_KEY` | gemini-1.5-pro |
| `ollama` | (local) | llama3.1 |
| `mock` | (none) | echo (for dev) |

The factory pattern means adding a 7th provider is a single file in `src/lib/ai/providers/`.

## Design System Philosophy

- **Dark-mode first.** Default. Light mode available via `.light` class.
- **Glassmorphism surfaces.** `backdrop-blur-xl bg-zinc-950/60 border border-white/5` is the default elevation.
- **Type-safe variants.** Every component uses class-variance-authority.
- **Accessible.** WCAG 2.2 AA, focus-visible rings, screen-reader labels, reduced-motion respect.
- **Performant.** CSS-only animations where possible, Framer Motion only where needed.

## 12-Section Architecture

The 12 product sections (see `prds/PRD-MASTER.md`):

1. **Command Center** — Dashboard, decision card, equity ECG
2. **Trade Log** — Trade entry, adherence, audit log
3. **Chart Vault** — Screenshot manager + AI vision
4. **Mind State** — Emotions, tilt detection, voice journaling
5. **Risk Engine** — Position sizing, Monte Carlo, drawdown
6. **Performance Lab** — Analytics, behavior tax, regime detection
7. **Playbook** — Setup library, adherence score
8. **AI Coach** — Chat, voice, devil's advocate
9. **Goals & Habits** — Process score, milestones
10. **Reports** — Daily/weekly/yearly, Year Wrapped
11. **Account Sync** — Multi-broker, prop firm compliance
12. **Settings & Infrastructure** — Profile, billing, GDPR

## License

Private. All rights reserved.
