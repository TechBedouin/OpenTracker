# Contributing to OpenTracker

First off, thank you for considering contributing to OpenTracker. This project exists because trading journals should be open, honest, and owned by the traders who use them — not locked behind paywalls.

## Code of Conduct

Be kind. Be direct. No fluff. We're building tools for traders who need clarity, not noise.

## How to Contribute

### Bug Reports

1. Check existing issues first
2. Open a new issue with:
   - Clear title
   - Steps to reproduce
   - Expected vs actual behavior
   - Screenshots if relevant
   - Browser/OS

### Feature Requests

1. Check the PRD files in `prds/` — your feature might already be spec'd
2. Open an issue with `Feature:` prefix
3. Describe the user story, not just the feature

### Pull Requests

1. Fork the repo
2. Create a branch: `git checkout -b feature/your-feature`
3. Make your changes
4. Run: `npm run typecheck && npm run lint`
5. Both must pass with zero errors
6. Commit with clear messages
7. Open a PR with:
   - What changed
   - Why
   - Screenshots if UI

### Code Style

- **TypeScript strict mode** — no `any`, no `@ts-ignore`
- **No comments in code** — code should be self-explanatory
- **Decimal.js for money** — never `Number` for currency
- **Shadcn components** — use existing UI primitives, don't reinvent
- **Server Components by default** — Client Components only when needed
- **No TODOs or placeholders** — every PR must be complete

### Project Structure

```
app/
├── prisma/           # Database schema (locked — changes need discussion)
├── src/
│   ├── app/          # Next.js routes (pages + API routes)
│   ├── components/   # React components (ui/, auth/, app/, trades/, etc.)
│   ├── lib/          # Business logic (queries, validators, analytics, etc.)
│   └── styles/       # Design tokens
└── prds/             # Product Requirements Documents
```

### Sections

The app has 12 sections. Each has a PRD in `prds/`. When working on a section, read its PRD first.

### Testing

Currently no automated tests. Manual testing:
1. `npm run dev`
2. Sign up
3. Test the feature you built
4. Test that you didn't break other features

### Database Changes

The Prisma schema is large (81 models). If you need to add a field:
1. Open an issue first
2. Discuss the change
3. Only then modify `prisma/schema.prisma`
4. Run `npx prisma validate`
5. Run `npm run db:push`

### AI Provider

The app supports 6 AI providers (OpenAI, Anthropic, OpenRouter, Gemini, Ollama, Mock). When building AI features, use the abstraction in `src/lib/ai/`. Never hardcode a provider.

### Design System

- Dark-mode first
- Glassmorphism surfaces
- Electric blue + emerald + crimson palette
- Inter (sans) + IBM Plex Mono (numbers)
- Framer Motion for animation
- Respect `prefers-reduced-motion`

## Development Setup

```bash
git clone https://github.com/YOUR_USERNAME/opentracker.git
cd opentracker/app
npm install
cp .env.local.example .env.local
# Fill in DATABASE_URL from Supabase
npm run db:push
npm run dev
```

See `SETUP.md` for detailed steps.

## Questions?

Open an issue. We'll answer.
