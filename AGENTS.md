# Dharma Sanctuary - Pura Ngesti Dharma

Digital sanctuary for Pura Ngesti Dharma featuring a React frontend deployed on Cloudflare Workers with Hono backend, Tailwind CSS styling, shadcn/ui components, and Zustand state management.

## ⚠️ CRITICAL RULES - MUST FOLLOW

### 🔴 NO DOCUMENTATION FILES - NEVER!
**I will NEVER read documentation files. Do NOT waste tokens creating:**
- `*_SUMMARY.md`, `*_DOCS.md`, `IMPLEMENTATION_NOTES.md`
- Documentation in `docs/` folder (unless updating existing)
- Long-form guides, tutorials, API docs
- Separate explanation files

**Instead:**
- ✅ Explain changes briefly in chat (1-4 sentences)
- ✅ Show file diffs for review
- ✅ Keep explanations in commit messages
- ✅ Update README.md ONLY if adding new features/setup changes
- ❌ DON'T create separate doc files

### ⚠️ IMPORTANT: PROACTIVELY Use Firecrawl

Before writing ANY code for this project:
- Search official docs with Firecrawl for latest syntax/patterns (React, Tailwind, Hono, etc.)
- Verify API changes and best practices before implementation
- Example: Always check Tailwind V3 syntax before styling components

## Core Commands

- **Dev server:** `bun dev` (starts Vite frontend + Hono worker on `http://localhost:3000`)
- **Build:** `bun build` (builds frontend + worker)
- **Lint:** `bun lint` (ESLint check)
- **Deploy:** `bun deploy` (builds and deploys to Cloudflare)
- **Preview:** `bun preview` (preview production build locally)

## Project Layout

```
├─ src/               → React frontend (pages, components, hooks)
├─ worker/           → Hono backend (runs on Cloudflare Workers)
├─ shared/           → Shared TypeScript types & mock data
├─ public/           → Static assets
├─ prompts/          → AI prompt templates
└─ tailwind.config.js → Tailwind V3 configuration
```

## Development Patterns & Constraints

**TypeScript & Code Style**
- TypeScript strict mode required
- Use interfaces over types for public APIs
- Naming: PascalCase for components/types, camelCase for variables
- Minimal comments—write self-documenting code
- Max 600 lines per file, split into modules if larger

**Frontend**
- React 18.3.1 with hooks
- React Router v6.30 for navigation
- TanStack Query v5 for server state
- Zustand v5 for client state
- shadcn/ui components (Radix UI based)
- Framer Motion v12 for animations
- Tailwind CSS v3.4 (V3 only - no V4 syntax)
- Tiptap v3 for rich text editing
- React Hook Form v7 + Zod for form validation
- Uploadthing for file storage

**Backend**
- Hono v4.8+ on Cloudflare Workers
- API routes in `worker/src`
- Durable Objects for persistence
- Pino for logging

## Git Workflow Essentials

1. Branch from `main`: `feature/<slug>` or `fix/<slug>`
2. Run `bun lint` before committing
3. Force pushes allowed only on feature branches with `git push --force-with-lease`
4. Keep commits atomic: `feat:`, `fix:`, `refactor:` prefixes

## External Services & Setup

- **Cloudflare Account:** Required for Workers deployment
- **Wrangler CLI:** Must be installed and authenticated
- **Environment Variables:** Configure in `wrangler.jsonc`
- **Bun:** Package manager (install from https://bun.sh/)

## Evidence Required for Every PR

- All linting passes (`bun lint`)
- Build succeeds (`bun build`)
- For UI changes: visual diff or screenshot proving the feature works
- For logic: failing test added first, now passes
- One-paragraph PR description covering intent

## Known Gotchas

- Tailwind CSS V3 only—V4 syntax not compatible
- Wrangler deployment requires proper `wrangler.jsonc` setup
- Bun package manager required (not npm/yarn)
- Frontend and worker rebuild separately on changes during dev
