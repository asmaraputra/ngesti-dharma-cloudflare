# Dharma Sanctuary — Pura Ngesti Dharma

React frontend on Cloudflare Workers (Hono) + Tailwind CSS v3 + shadcn/ui + Zustand.

**Before architecture, schema, or design questions:** read `ARCHITECTURE.md`, `SCHEMA.md`, and `DESIGN.md` first — do not duplicate their content here.

## ⚠️ CRITICAL RULES — MUST FOLLOW

### 🔴 NO DOCUMENTATION FILES — NEVER!
**Do NOT create:**
- `*_SUMMARY.md`, `*_DOCS.md`, `IMPLEMENTATION_NOTES.md`
- New files in `docs/` (updating existing is fine)
- Long-form guides, tutorials, separate explanation files

**Instead:**
- ✅ Explain changes briefly in chat (1–4 sentences)
- ✅ Show file diffs for review
- ✅ Put explanations in commit messages
- ✅ Update `README.md` ONLY for new features or setup changes

### ✅ Exceptions — root-level reference docs (approved)

Four root-level files are maintained as the single source of truth for project context. They are **not** covered by the "no documentation files" rule above and must be kept in sync as the project evolves:

| File | Purpose | When to update |
|------|---------|----------------|
| `ARCHITECTURE.md` | Stack, folder structure, data flow (FE↔BE), auth flow, book reader engine, PWA/offline, security layers, deployment | On new major module, new API route group, new binding/service, auth flow change, or new state store |
| `SCHEMA.md` | All D1 tables (columns, types, constraints, indexes), R2 storage layout, migration history | On every new migration (`migrations/schema/*.sql`) or R2 key-prefix change |
| `DESIGN.md` | Brand tokens (colors, typography, radii), information architecture, patterns to preserve/retire, motion language, SEO baseline, dial readings, known design issues | On brand token change, new route/nav label, new design pattern, motion language change, or SEO structural change |
| `CHANGELOG.md` | Versioned changelog following Keep a Changelog format | On every shipped change — one entry per change under `[Unreleased]`, then moved under a new versioned section on release |
| `Agents.md` | Agent rules, commands, security gotchas, operational traps | On new agent-facing convention, deploy/verify workflow change, or recurring gotcha worth documenting here |

**Rules for these files:**
- Do **not** rename, move, or split them further (no `*_SUMMARY.md` / `*_partN.md` derivatives).
- Other agents and humans rely on them as the entry point — read them first before answering questions about the project.
- Keep entries terse, factual, and reference file paths/line numbers where useful.

### 🔴 DO NOT RUN DEV SERVER
**Never execute these:**
```
bun dev
bun run dev
npm run dev
vite
```
- Manual testing only by the developer
- **Allowed verification commands:** `bun lint`, `bun build`, `bun run test`

### 🔴 NO EM DASH (`—`)
**Do not use Unicode em dash `—` (U+2014).** It reads as AI-generated prose.

Applies to:
- Public and admin UI copy, SEO meta, toasts, dialogs, API error strings
- New comments, commit messages, and new docs agents write
- Chat explanations of work on this repo

Prefer: `.` / `,` / `:` / parentheses. Ranges may use en dash `–` (`1–3`, `2026–2027`). Lone empty-cell placeholder `—` is OK (not inside a sentence).

When you touch a user-facing string that already has `—`, replace it. Do not mass-rewrite historical docs unless asked. Detail: `DESIGN.md` § Copy Voice; global Grok: `~/.grok/rules/no-em-dash.md`.

---

## Core Commands

| Purpose | Command |
|---------|---------|
| Build | `bun run build` |
| Lint | `bun lint` |
| Test | `bun run test -- --run` |
| Dev (Vite + CF plugin) | `bun run dev` (biasanya cukup) |
| Dev worker + Vite terpisah | `bun run dev:all` (Windows) / `bun run dev:all:sh` (Mac/Linux) |
| Deploy (code only) | `bun run deploy:code` (Windows) / `bun run deploy:code:sh` (Mac/Linux) |
| Deploy (code + data) | `bun run deploy:full:win` (Windows) / `bun run deploy:full` (Mac/Linux) |
| DB export | `bun run db:export` |
| DB import | `bun run db:import` |
| DB pull (prod → local) | `bun run db:pull` (lihat [Sinkronisasi data](#sinkronisasi-data-production--lokal)) |

Deploy workflow detail → `ARCHITECTURE.md` § Deployment Flow. Never use `wrangler deploy` directly.

## Sinkronisasi Data (Production → Lokal)

`bun run db:pull` menarik konten production ke environment lokal (arah **kebalikan** dari `db:export`/`db:import`). Berguna saat dev lokal ketinggalan dari production, mis. admin menambah buku baru di production dan Anda ingin melihatnya secara lokal.

Yang disinkronkan:
- **D1 (metadata)** — baris tabel D1 dari production → lokal via `INSERT OR REPLACE` (idempoten).
- **R2 (file fisik)** — objek cover & PDF production → R2 lokal dengan `content-type` benar.
- **Page-images (opsional)** — pakai `--with-pages` untuk ikut salin manifest + tile (key/thumbKey/hqKey). Tidak wajib karena reader publik selalu render PDF langsung via pdf.js.

Pemakaian:
```bash
bun run db:pull                   # default: tabel books + cover/PDF
bun run db:pull -- --dry-run      # tampilkan rencana tanpa menulis
bun run db:pull -- --with-pages   # ikut salin page-images
bun run db:pull -- --table=books  # ganti tabel D1 target
```

Skrip (`scripts/db-pull.mjs`) lintas-platform (Windows/Mac/Linux), menggunakan npm-global `wrangler.cmd` untuk menghindari shim Bun lama di PATH, dan auto-quote command string per platform (cmd.exe vs POSIX sh).

## Pre-Code Checklist

Before writing any code for this project:
- [ ] Verify Tailwind v3 syntax (NOT v4) — use skills or web search if unsure
- [ ] Check current imports in the file you're about to modify
- [ ] Run `bun lint` and `bun build` before committing

## Verify Before Merging

Every change requires **objective proof** before committing:

```bash
bun lint              # → must exit 0, no errors
bun build             # → must succeed (frontend + worker)
bun run test -- --run # → all tests pass
```

- Diff must be confined to agreed paths — no surprise file changes
- For UI changes: manual QA on device or DevTools (dev server is forbidden)
- For logic changes: failing test first, then fix makes it pass

## Git Workflow

```bash
git checkout main
git pull
git checkout -b feature/<slug>   # or fix/<slug>
```

1. Run `bun lint` before every commit
2. Force pushes only on feature branches: `git push --force-with-lease`
3. Atomic commits with prefixes: `feat:`, `fix:`, `refactor:`, `docs:`, `chore:`

---

## Deep Reference (read on demand)

| Topic | Source |
|-------|--------|
| Folder structure, stack versions | `ARCHITECTURE.md` § Stack Overview, § Folder Structure |
| FE/BE data flow, auth, images | `ARCHITECTURE.md` § Frontend Data Flow … § Image URL Flow |
| Book reader engine, PWA/offline | `ARCHITECTURE.md` § Book Reader … § Offline Reading & PWA |
| D1 tables, R2 keys, migrations | `SCHEMA.md` |
| State management rules | `ARCHITECTURE.md` § State Management Rules |

**Book reader agent work:** read `ARCHITECTURE.md` § Book Reader first; operational traps live in [Known Gotchas](#known-gotchas) below (react-pageflip, FlipbookZoomView, Offline & PWA).

## codebase-memory-mcp (token-efficient analysis)

Knowledge graph MCP (`codebase-memory-mcp` v0.9+, binary at `~/.local/bin/codebase-memory-mcp`). Prefer its tools **before** reading large files or launching broad explore subagents.

**Prefer when:**
- Tracing callers/callees, paths, or module architecture
- Finding where a symbol is defined or used
- Scoping impact before a refactor or bugfix (`detect_changes`)
- Architecture overview in one call (`get_architecture`)

**Primary tools** (server: `codebase-memory-mcp`):

| Tool | Use for |
|------|---------|
| `index_repository` | First-time / full reindex of the project |
| `search_graph` / `search_code` | Symbol or code search over the graph |
| `query_graph` | Cypher-like structural queries |
| `trace_path` | Call / dependency paths between symbols |
| `get_architecture` | Languages, entry points, routes, hotspots |
| `detect_changes` | Map uncommitted diffs to affected symbols |
| `get_code_snippet` | Jump to implementation without full-file read |

**Token-saving workflow:**
1. Graph query first → get file path + symbol.
2. `Read` only the matched file/line range — not whole directories.
3. Full-file read only when editing or graph result is ambiguous.

**Keep index fresh:** say "Index this project" or call `index_repository`. Optional: `codebase-memory-mcp config set auto_index true`. Graph cache lives under `~/.cache/codebase-memory-mcp/`.

---

## Development Patterns

### TypeScript & Code Style
- Strict mode required
- Use `interface` over `type` for public APIs
- PascalCase for components/types, camelCase for variables
- Max 600 lines per file — split into modules if larger
- Max 2–3 function parameters; use object destructuring for more
- No `any` types
- No commented-out code

### State Management
- **TanStack Query**: all server state (articles, gallery, API data)
- **Zustand**: client-only state (UI toggles, admin session)
- Never duplicate server state in Zustand

### Hono API Routes
- Keep handlers inline in route files — don't separate into controllers (breaks type inference)
- Use `app.route()` for modular routing
- Use `D1BindValue[]` type for dynamic SQL bind values (not `any[]`)
- Always return proper HTTP status codes with error responses

### Error Handling
- Wrap async operations in try-catch
- Log with context prefix: `[ARTICLE SAVE ERROR]`
- Return user-friendly messages; never expose internal errors

### Comments
- Comment the "why", never the "what"
- Delete commented-out code (use git history)

### UI Consistency
- Section titles: use `SectionHeading` (`src/components/SectionHeading.tsx`)
- Decorative transitions: use `OrnamentalDivider` (`src/components/OrnamentalDivider.tsx`)
- Responsive padding: use `<Container>` (`src/components/Container.tsx`) — never re-type `px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48` per section
- Body text on light backgrounds: `text-brand-text` / `text-brand-text-muted` (not raw `gray-*` or `stone-*`)
- Admin pages: `min-h-screen bg-brand-background` + `<Container className="py-4 sm:py-6 lg:py-8">`; copy in Indonesian

## External Services

| Service | Config Location | Notes |
|---------|----------------|-------|
| Cloudflare Workers | `wrangler.jsonc` (gitignored) | Binding: `DB`, `R2_IMAGES`, `AI`, `ASSETS`. **Must** set `assets.run_worker_first: true` so `/` gets SEO inject + security headers (raw Assets bypass otherwise). |
| Cloudflare R2 | Bucket: `ngestidharma-images` | Images + PDFs + book covers |
| Cloudflare D1 | DB name: `ngesti-dharma` (CLI), binding: `DB` (code) | SQLite database |
| Google reCAPTCHA v2 | Site key in `.env.local`, secret in `.dev.vars` | Test keys in dev, production keys in Cloudflare dashboard |
| Disqus | `VITE_DISQUS_SHORTNAME` in `.env.local` | [disqus.com/admin](https://disqus.com/admin) |
| Workers AI | Model: `@cf/meta/llama-3.1-8b-instruct` | Endpoint: `POST /api/v1/ai/summary` |

### Environment Variables
- Development secrets: `.dev.vars` (gitignored)
- Frontend config: `.env.local` (gitignored)
- Production: Cloudflare dashboard → Workers → Environment Variables
- **Never prefix secrets with `VITE_`** — Vite bundles `VITE_*` into browser JS

## Security Patterns (Worker)

Established during the v0.8.1 security audit. Deviating from these re-introduces audited bug classes. Summary table → `ARCHITECTURE.md` § Security Layers.

### Auth on mutating routes
All `POST/PUT/PATCH/DELETE` under `/api/v1/*` must use `requireAuthCompat` from `worker/middleware/auth.ts`. Enforces session validation + CSRF Origin/Referer check (mutating method + wrong Origin → 403).

### Rate-limit IP key
Use **only** `c.req.header('CF-Connecting-IP')` — never fall back to `X-Forwarded-For` (user-controllable).
```ts
const ip = c.req.header('CF-Connecting-IP') || 'unknown';
```
Pick `failMode`: `'closed'` for auth/security paths, `'open'` for non-security flows.

### URL validation
`isValidUrl(url, host?)` — always pass `c.req.header('Host')`. Hostname matching is exact equality on `URL.hostname`, never `String.includes()`.

### File uploads
Validate **magic bytes** via `verifyImageMagicBytes(file, allowedTypes)` from `worker/core-utils.ts` — not just `file.type` (browser-supplied, trivially spoofable). The helper consumes the buffer once and returns it for re-use. Accepts: JPEG/PNG/GIF/WebP/AVIF/PDF. Rejects: HEIC/HEIF.

### CORS allow-origin
Return `undefined` (not `null`) when denying — returning `null` emits `Access-Control-Allow-Origin: null`, which sandboxed iframes can match.

### Cookie Secure flag
Check localhost via `new URL(c.req.url).hostname === 'localhost'` — never `Host?.includes('localhost')` (substring match).

### SQL parameterization
All D1 queries use `prepare(...).bind(...)` — never template-literal interpolation.

### HTML sanitization
Worker `sanitizeHtml()` is regex-based (tripwire only). Real defense is **DOMPurify on the frontend** at render time.

### Inline CSP hashes
If you change `index.html` inline scripts, recompute the hash:
```bash
node -e "const h=require('crypto').createHash('sha256').update(require('fs').readFileSync('index.html','utf8').match(/<script>([^]+?)<\/script>/)[1]).digest('base64');console.log('sha256-'+h)"
```
Then update the constant in `worker/index.ts` (`SPA_CSP`).

## Known Gotchas

### Build & Dev

- **Tailwind v3 only** — v4 syntax is not compatible
- **`react-pageflip` must NOT be split into its own vendor chunk** in `vite.config.ts → manualChunks` — triggers Rollup TDZ error. Safe to chunk: `vendor-react`, `vendor-radix`, `vendor-query`, `vendor-motion`, `vendor-pdf`, `vendor-image-compression`
- **`bun run dev:all` port 9229 conflict**: fixed via `cloudflare({ inspectorPort: false })` in `vite.config.ts`
- **PWA dev mode disabled**: `vite-plugin-pwa` has `devOptions.enabled: false` — SW only in production/preview builds
- **Three.js removed** — do not re-add `three` / `@react-three/fiber` / `@react-three/drei`; dead code was deleted

### Database

- **D1 name vs binding**: CLI uses `ngesti-dharma` (kebab), code uses `DB` (uppercase binding). Common mistake: `ngesti_dharma` (underscore) → "Couldn't find a D1 DB"
- **`ALTER TABLE ADD COLUMN` is not idempotent**: re-running same migration → "duplicate column name" (expected)
- **Migration `0010` columns exist but unused**: `pageImage*` kept for DB compat; reader is PDF-only (no page-image pipeline)
- **Migration `0011`**: adds `gallery_images.title` (lightbox caption)

### react-pageflip

- **`pageImages` state churn → mid-flip jitter**: use subscription pattern (`PageImageRegistry`), keep `pageElements` deps stable (`[numPages, registry]`). Always set `renderOnlyPageLengthChange={true}`
- **`maxShadowOpacity`**: use `0.18` (default `1.0` causes visible black blink at `0.5`)
- **`showCover={true}` + dark background = flash**: avoid `showCover` when reader background is dark
- **Force-remount on resize**: always use `key={`${pageWidth}x${pageHeight}`}` on `<HTMLFlipBook>` + `startPage={currentPage}` (not `initialPage`)

### FlipbookZoomView

- **Mouse drag = pan, NOT flip**: `useMouseEvents={false}` + `showPageCorners={false}`. Navigate via toolbar chevrons, keyboard, or touch swipe
- **`flipPrev()`/`flipNext()` break in landscape single-page mode** — always use `turnToPage(currentPage ± step)` instead. `flipPrev/flipNext` are corner-drag animations that rely on page-flip's internal state and fail when the book renders in single-page mode (landscape PDFs). `turnToPage()` is the reliable imperative API
- **GPU-composited pan/zoom**: `translate3d(tx,ty,0) scale(s)` on a single wrapper element — no scroll containers, no margin hacks, no timing mismatch between CSS transition and layout

### Wrangler CLI

- Use version-based deploy only: `wrangler versions upload` → `wrangler versions deploy`
- **Dashboard-deployed worker prompts in PowerShell**: when the Worker was last published via the Dashboard, `wrangler versions upload` warns and calls `confirm()`. In non-TTY PowerShell the `prompts` UI fails and exits 1. Deploy scripts set `CI=true` at the top so `isNonInteractiveOrCI()` returns true and the `confirm()` fallback (yes) is used automatically.
- **`versions deploy` tree UI is not interactive** when scripts pass `--yes` + `CI=true` (percentage/version already selected). Scripts also pass `--message` / upload `--tag` from `git rev-parse --short HEAD` + subject so Cloudflare history is not "skipped".
- **PowerShell native stderr**: keep `Invoke-Wrangler` at `ErrorActionPreference=Continue` and decide failure from `LASTEXITCODE`; Wrangler warnings otherwise become terminating `NativeCommandError` records before the exit code check.
- **Windows PATH gotcha**: `bun run ...` can pick older `~/.bun/bin/wrangler.exe`. Deploy scripts force npm-global Wrangler (`%APPDATA%\npm\wrangler.cmd`)
- **`wrangler cache purge` does not exist** — use Cloudflare Dashboard → Caching → Purge Everything
- Use `--env=""` to suppress multi-environment warning

### Security & Git

- **Never commit**: `wrangler.jsonc`, `.dev.vars`, `.env.local`, `dist/`, `.eslintcache`
- **Never prefix secrets with `VITE_`** — they get bundled into browser JS

### Image Loading

- Parent container **must** have explicit height (`h-64`, `h-96`, `aspect-[4/3]`)
- `OptimizedImage` fills parent with `w-full h-full`, styling (rounded, spacing) goes on parent
- Priority hero images: preload with `fetchpriority="high"` (lowercase via spread in React 18)
- Lazy images: skeleton loader, fade-in, Intersection Observer
- On scroll-position bugs: add `window.scrollTo({ top: 0, behavior: 'instant' })` on mount

### Book PDF / IDM defense

- **Never fetch raw PDF URLs** — reader/offline use `fetchBookPdfBytes()` (`src/lib/fetch-book-pdf.ts`) → POST `/api/v1/books/:slug/read` with `X-Dharma-Reader: 1` (see `shared/book-pdf.ts`)
- **Envelope**: worker prepends `NDHARMA\0` (8 bytes); client must `stripBookPdfEnvelope()` before pdf.js
- **Legacy `/pdf` route**: `GET /api/v1/books/:slug/pdf` → 302 to `/buku/:slug` (no direct PDF download)
- **Freshness probe**: `use-offline-book-freshness.ts` uses `HEAD /read` + same reader headers — not `/pdf`

### Offline & PWA

- **PDF ArrayBuffer detach**: pdf.js worker transfers buffer via `postMessage` — always clone as `Uint8Array` before passing to pdf.js
- **Offline save**: `useOfflineBook` calls `fetchBookPdfBytes(book.pdfUrl)` where `pdfUrl` is `/api/v1/books/:slug/read`
- **SW privacy guard**: bypasses `/admin`, `/api/admin`, `/auth`, `?include_private` — never caches private data
- **OfflineBanner non-sticky**: must NOT be `sticky top-0` — conflicts with SiteHeader
- **BroadcastChannel sync**: offline book state broadcast via `BroadcastChannel('offline-books')` for multi-tab consistency

### Error tracking (admin)

- Client reports via `src/lib/errorReporter.ts` → `POST /api/client-errors`
- Admin review: `/admin/errors` + `queryKeys.errorLogs` — detail in `ARCHITECTURE.md` § Error Tracking & Logging
