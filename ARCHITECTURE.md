# Architecture — Pura Ngesti Dharma

Single source of truth for stack, data flow, auth, book reader, PWA, security, and deployment.

## Contents

1. [Stack Overview](#stack-overview)
2. [Folder Structure](#folder-structure)
3. [Frontend Data Flow](#frontend-data-flow)
4. [Backend Request Flow](#backend-request-flow)
5. [Authentication Flow](#authentication-flow)
6. [Image URL Flow](#image-url-flow)
7. [Book Reader Engine](#book-reader-engine-switch)
8. [Offline Reading & PWA](#offline-reading--pwa)
9. [State Management Rules](#state-management-rules)
10. [Security Layers](#security-layers)
11. [Error Tracking & Logging](#error-tracking--logging)
12. [Deployment Flow](#deployment-flow)

---

## Stack Overview

| Layer | Technology |
|-------|-----------|
| Frontend | React 18.3.1 + React Router v6 |
| Styling | Tailwind CSS v3.4 + shadcn/ui (Radix UI) |
| Server state | TanStack Query v5 |
| Client state | Zustand v5 |
| Animations | Framer Motion v12 |
| Forms | React Hook Form v7 + Zod |
| Backend | Hono v4.12+ on Cloudflare Workers |
| Database | Cloudflare D1 (SQLite) |
| File storage | Cloudflare R2 (`R2_IMAGES` binding) |
| AI | Cloudflare Workers AI (`@cf/meta/llama-3.1-8b-instruct`) |
| PDF rendering | pdfjs-dist |
| Flipbook | react-pageflip |
| Service worker | Workbox injectManifest + vite-plugin-pwa |
| Comments | Disqus (disqus-react) |
| Rich text | TinyMCE |
| Build/runtime | Vite + Bun |

---

## Folder Structure

```
ngesti-dharma-cloudflare/
├── src/                          # React frontend
│   ├── components/
│   │   ├── ui/                   # shadcn/ui primitives (Button, Dialog, etc.)
│   │   ├── books/                # Book reader components
│   │   ├── blog/                 # Blog components (CommentSection, etc.)
│   │   ├── admin/                # Admin UI (editors, MobilePreview)
│   │   ├── home/                 # Homepage sections
│   │   ├── media/                # Media-related components

│   │   # Top-level shared components:
│   │   # Container, RootLayout, SiteHeader, SiteFooter, OptimizedImage,
│   │   # SectionHeading, OrnamentalDivider, SEO, JsonLd,
│   │   # ErrorBoundary, ErrorFallback, ProtectedRoute, OfflineBanner, etc.
│   ├── pages/
│   │   ├── HomePage.tsx
│   │   ├── BlogPage.tsx
│   │   ├── ArticlePage.tsx
│   │   ├── GalleryPage.tsx
│   │   ├── BooksPage.tsx
│   │   ├── BookReaderPage.tsx
│   │   ├── OfflineBooksPage.tsx
│   │   ├── AboutPage.tsx
│   │   └── admin/                # Admin pages (login, dashboard, articles, books, gallery, analytics, errors, storage)
│   ├── hooks/
│   │   ├── use-mobile.tsx
│   │   ├── use-online.ts
│   │   ├── use-offline-book.ts
│   │   ├── use-offline-book-freshness.ts
│   │   └── use-cached-book-slugs.ts
│   ├── lib/
│   │   ├── api-client.ts         # Fetch wrapper for all API calls
│   │   ├── query-keys.ts         # TanStack Query key factory
│   │   ├── offline-books.ts      # IndexedDB layer for offline PDF storage
│   │   ├── book-progress.ts      # localStorage reading progress
│   │   ├── image-transform.ts    # CDN URL normalization/transform
│   │   ├── image-compression.ts  # Client-side image compression before upload
│   │   ├── seo-config.ts         # Per-route SEO metadata config
│   │   ├── structured-data.ts    # JSON-LD structured data helpers
│   │   ├── utils.ts              # General utilities
│   │   ├── web-vitals.ts         # Core Web Vitals reporting
│   │   ├── pwa-register.ts       # Service worker registration
│   │   ├── fetch-book-pdf.ts     # POST /read + strip NDHARMA envelope
│   │   ├── transform-content-images.ts
│   │   └── error-reporter/       # Client error reporting → /api/client-errors
│   └── sw.ts                     # Service worker (Workbox injectManifest)
│
├── worker/                       # Hono backend (Cloudflare Workers)
│   ├── index.ts                  # App entry: CORS, middleware, R2 routes, SPA fallback
│   ├── core-utils.ts             # Env types, rate-limit, magic-byte verify, sanitizeHtml
│   ├── middleware/
│   │   └── auth.ts               # requireAuthCompat: session + CSRF middleware
│   ├── routes/
│   │   ├── auth.ts               # POST /api/admin/login, /logout, /check
│   │   ├── articles.ts           # CRUD /api/v1/articles
│   │   ├── books.ts              # CRUD /api/v1/books + PDF/cover upload
│   │   ├── gallery.ts            # CRUD /api/v1/gallery
│   │   ├── categories.ts         # CRUD /api/v1/categories
│   │   ├── upload.ts             # POST /api/v1/upload/image
│   │   ├── ai.ts                 # POST /api/v1/ai/summary
│   │   ├── analytics.ts          # GET /api/v1/analytics + visitor count
│   │   ├── errors.ts             # POST /api/client-errors + admin /api/v1/errors/*
│   │   └── sitemap.ts            # GET /sitemap.xml
│   └── lib/
│       ├── error-log.ts          # D1 insert + pruneErrorLogs (90d / 1000 cap)
│       ├── seo-meta.ts           # Per-route SEO meta resolution
│       └── inject-seo.ts         # HTML injection for SEO meta tags
│
├── shared/
│   ├── types.ts                  # Shared TypeScript interfaces (Article, Book, etc.)
│   └── book-pdf.ts               # NDHARMA envelope + X-Dharma-Reader headers
│
├── migrations/
│   └── schema/                   # SQL migration files (0001–0011)
│
├── scripts/                      # Deploy & utility scripts
│   └── db-pull.mjs               # Production → local data sync
│
├── public/
│   └── manifest.webmanifest      # PWA manifest
│
├── index.html                    # SPA entry point (inline critical CSS + CSP hashes)
├── vite.config.ts                # Vite + Cloudflare plugin config
├── tailwind.config.js            # Tailwind v3 config + brand tokens
└── wrangler.jsonc                # Cloudflare Workers config (gitignored)
```

---

## Frontend Data Flow

```
User Browser
    │
    ├── React Router v6         → route matching, lazy page chunks
    ├── RootLayout              → SiteHeader, SiteFooter, skip-link, <main>
    │
    ├── TanStack Query          → all server state (articles, gallery, books)
    │       │
    │       └── api-client.ts  → fetch() wrapper → /api/v1/* (Hono worker)
    │
    ├── Zustand                 → client-only state (admin session, UI toggles)
    │
    └── Service Worker (sw.ts)  → Workbox precache (app shell)
                                → runtime cache (public list APIs, public images, fonts)
                                → NetworkOnly: admin/auth, detail/cover, mutations,
                                  include_drafts/include_private, R2 books/*
```

### Query Key Structure (`src/lib/query-keys.ts`)

```
queryKeys.articles.list(params)       → GET /api/v1/articles
queryKeys.articles.detail(slug)       → GET /api/v1/articles/:slug
queryKeys.articles.related(slug)      → GET /api/v1/articles/:slug/related
queryKeys.books.list(params)          → GET /api/v1/books
queryKeys.books.detail(slug)          → GET /api/v1/books/:slug
queryKeys.gallery.list(params)        → GET /api/v1/gallery
queryKeys.categories.list()           → GET /api/v1/categories
queryKeys.analytics.overview()        → GET /api/v1/analytics
queryKeys.visitors.count()            → GET /api/analytics/visitor-count
queryKeys.errorLogs.list(params)      → GET /api/v1/errors
queryKeys.errorLogs.summary           → GET /api/v1/errors/summary
```

---

## Backend Request Flow

```
Incoming Request
    │
    ├── CORS middleware (hono/cors)
    ├── Logger middleware (dev only)
    │
    ├── /uploads/*  → R2_IMAGES.get("uploads/...")   → inline handler (index.ts)
    ├── /body/*     → R2_IMAGES.get("body/...")       → inline handler (index.ts)
    ├── /articles/* → R2_IMAGES.get("articles/...")   → inline handler (index.ts)
    │
    ├── /api/admin/*  → authRoutes (login, logout, check)
    ├── /api/v1/*     → requireAuthCompat (POST/PUT/PATCH/DELETE)
    │       ├── articleRoutes
    │       ├── bookRoutes (metadata, cover, POST/HEAD /books/:slug/read)
    │       ├── galleryRoutes
    │       ├── categoryRoutes
    │       ├── uploadRoutes
    │       ├── aiRoutes
    │       ├── analyticsRoutes
    │       └── adminErrorRoutes (/errors, /errors/summary)
    │
    ├── /api/analytics/* → analyticsRoutes (public visitor counter)
    ├── /sitemap.xml     → sitemapRoutes
    ├── /api/client-errors → clientErrorRoutes (public, rate-limited)
    │
    └── /* (catch-all) → SPA fallback
            → trailing-slash 301 (strip `/blog/` → `/blog`)
            → injectSeoMeta() per-route (title, description, OG, canonical, JSON-LD)
            → applyHtmlSecurityHeaders() (CSP, X-Frame-Options, HSTS, etc.)
            → c.env.ASSETS.fetch() (Vite-built static files)

**Assets config (local `wrangler.jsonc`, gitignored):** `assets.run_worker_first: true` is required
so `/` is not served as raw `index.html` from Assets (which skips SEO inject + security headers).
Without it, only non-file SPA paths (e.g. `/about`) hit the Worker catch-all.
```

### R2 Static Asset Handlers (`worker/index.ts`)

`/uploads/*`, `/body/*`, and `/articles/*` are served by inline handlers in `worker/index.ts` (not a shared helper). Each sets:
- `Cache-Control: public, max-age=31536000, immutable` (1 year)
- `CDN-Cache-Control: public, max-age=31536000, immutable`
- Correct `Content-Type` from R2 object metadata
- `X-Content-Type-Options: nosniff`; non-`image/*` objects hard-404

Book covers and PDFs are **not** exposed as direct `/books/pdfs/*` R2 paths. Covers use `GET /api/v1/books/:slug/cover`; PDF delivery uses the anti-IDM `/read` endpoint (see § Book PDF Delivery).

---

## Authentication Flow

```
Admin Login
    │
    ├── POST /api/admin/login
    │       ├── reCAPTCHA v2 verification (RECAPTCHA_SECRET_KEY)
    │       │   enabled on every non-local host; RECAPTCHA_ENABLED only controls localhost
    │       ├── checkRateLimit(ip, 'closed')  — blocks on D1 failure
    │       ├── bcrypt compare ADMIN_PASSWORD
    │       └── Set-Cookie: session=<signed JWT>
    │               Secure: true (prod) / false (localhost)
    │               HttpOnly: true
    │               SameSite: Strict
    │               Path: /
    │
    ├── GET /api/admin/check → verify session cookie → 200 or 401
    │
    └── POST /api/admin/logout → clear session cookie

Protected Mutation (any POST/PUT/PATCH/DELETE /api/v1/*)
    │
    └── requireAuthCompat middleware
            ├── Verify session cookie (SESSION_SECRET)
            ├── CSRF: check Origin/Referer hostname ∈ allowlist
            │         (ngesti-dharma.com, localhost, 127.0.0.1)
            │         Wrong origin → 403
            └── Pass → handler
```

### IP Rate Limiting Rules

| Endpoint | failMode | Window | Max |
|----------|----------|--------|-----|
| `/api/admin/login` | `closed` | 15 min | 10 |
| `/api/v1/ai/summary` | `open` | 1 min | 5 |
| `/api/client-errors` | `open` | 1 min | 30 |
| `/api/analytics/visitor-count` | `open` | varies | — |

IP key: `c.req.header('CF-Connecting-IP')` only — never `X-Forwarded-For`.

---

## Image URL Flow

```
DB stores legacy URL:
  https://img.ngesti-dharma.com/uploads/photo.jpg

normalizeImageUrl() in image-transform.ts rewrites to:
  https://ngesti-dharma.com/uploads/photo.jpg

OptimizedImage generates srcSet via CDN transform:
  https://ngesti-dharma.com/cdn-cgi/image/w=800,q=80,f=auto,fit=cover/uploads/photo.jpg

Worker handles /uploads/* → R2 object → 1-year cache header
Cloudflare CDN caches transform output (inherits 1-year TTL)
```

No DB migration needed — rewrite is at render time only.

---

## Book Reader Engine Switch

Located in `CleanFlipbookReader.tsx`:

```
containerSize.width < 768  →  MobilePageReader     (single-page, pinch-zoom, pan)
containerSize.width >= 768 →  FlipbookNormalView   (react-pageflip, two-page spread)
                              + FlipbookZoomView   (overlay, desktop only)
```

### Key Components

| File | Role |
|------|------|
| `CleanFlipbookReader.tsx` | Orchestrator: PDF load, render pipeline, engine switch, blob URL lifecycle |
| `FlipbookNormalView.tsx` | Desktop: `HTMLFlipBook` + toolbar + `PageImageRegistry` subscription pattern |
| `FlipbookZoomView.tsx` | Desktop overlay: own `HTMLFlipBook`, drag-pan, Ctrl+wheel zoom, fullscreen |
| `MobilePageReader.tsx` | Mobile: single `<img>`, pointer events, pinch-zoom + pan + double-tap |
| `mobile-gesture.ts` | Pure functions: `clampScale`, `clampPan`, `adjustPanForScale`, `nextDoubleTapScale` |

### Book PDF Delivery (anti-IDM)

Public reader and offline save **never** fetch raw `/books/pdfs/*` URLs. Flow:

```
BookReaderPage sets pdfUrl = /api/v1/books/:slug/read
    │
    ├── fetchBookPdfBytes() (src/lib/fetch-book-pdf.ts)
    │       POST + headers from shared/book-pdf.ts:
    │         X-Dharma-Reader: 1
    │         X-Requested-With: XMLHttpRequest
    │         Accept: application/octet-stream
    │       Worker requires X-Dharma-Reader (403 otherwise)
    │       Body = NDHARMA\0 (8-byte envelope) + raw PDF bytes
    │       stripBookPdfEnvelope() → Uint8Array starting with %PDF-
    │
    ├── Legacy GET /api/v1/books/:slug/pdf → 302 redirect to /buku/:slug (no PDF body)
    └── GET/HEAD /read also supported (HEAD for freshness probe; Range skips envelope)
```

Shared constants and strip logic: `shared/book-pdf.ts`. Tests: `shared/__tests__/book-pdf.test.ts`, `src/lib/__tests__/fetch-book-pdf.test.ts`.

### PDF → Page Image Pipeline

```
Uint8Array PDF (from fetchBookPdfBytes or offline IndexedDB blob)
    │
    ├── Cloned to Uint8Array (avoid ArrayBuffer detach in pdf.js worker)
    ├── pdfjs-dist renders pages to canvas
    ├── canvas.toBlob() → URL.createObjectURL() (not toDataURL — 30% less memory)
    ├── PageImageRegistry (Map<pageNumber, src>) — subscription pattern
    │       ├── FlipPage self-manages src via subscribe()
    │       └── pageImages state never flows into HTMLFlipBook children
    └── Sliding render window [currentPage-3 .. currentPage+8]
            eviction outside [currentPage-8 .. currentPage+16]
```

### Jitter-Prevention Patterns

1. **Subscription pattern**: `pageElements` deps = `[numPages, registry]` (stable after PDF load) → no HTMLFlipBook remount mid-flip.
2. **Flip-activity gate (`isFlippingRef`)**: listen `onChangeState` from page-flip, pause render loop while state ≠ `'read'`, cancel in-flight pdfjs render via `activeRenderTaskRef.current?.cancel()`.
3. **Post-flip flush**: queued subscriber notifications spread over `requestAnimationFrame` batches (4/frame).
4. **`renderOnlyPageLengthChange={true}`** as safety net.
5. **`maxShadowOpacity={0.18}`** (default 1.0 causes visible black blink at 0.5).
6. **Force-remount on resize**: `key={`${pageWidth}x${pageHeight}`}` on `<HTMLFlipBook>`.

### Mobile Gesture Model

- `clampPan` receives the **image's rendered bounding box** (`imgRef.getBoundingClientRect()`), NOT stage size — `<img>` uses `object-contain`.
- `nextDoubleTapScale` uses `SCALE_EPSILON` (1e-6) tolerance.
- Page navigation: **buttons only** (no swipe) — prevents gesture conflicts.

### Navigation API

| Context | Method |
|---------|--------|
| Desktop normal | `turnToPage(currentPage ± step)` (NOT `flipPrev/Next` — they fail in landscape single-page mode) |
| Mobile | `setCurrentPage` via `goPrev/goNext/goTo` callbacks |
| Keyboard | `←/→` flip, `+/-` zoom, `0` reset, `Esc` exit overlay |

---

## Offline Reading & PWA

### Architecture

```
┌─────────────────────────────────────────────┐
│ User clicks "Simpan Offline" in reader        │
└────────────────┬────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────┐
│ useOfflineBook.save(slug)                     │
│   1. fetchBookPdfBytes(book.pdfUrl)         │
│      POST /api/v1/books/:slug/read          │
│      (same envelope strip as reader)        │
│   2. IndexedDB.put({slug, pdfBlob,          │
│      lastModified, size, savedAt})          │
│   3. BroadcastChannel('offline-books')      │
│      .postMessage({type:'saved', slug})     │
└────────────────┬────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────┐
│ On next visit to book:                      │
│   useOfflineBookFreshness                   │
│     HEAD /api/v1/books/:slug/read           │
│     + X-Dharma-Reader: 1                    │
│     compares Last-Modified vs cached        │
│   → if newer, show amber banner             │
└─────────────────────────────────────────────┘
```

### IndexedDB Schema (`offline-books` DB)

| Store | Key | Fields |
|-------|-----|--------|
| `books` | `slug` | `slug, title, coverBlob, pdfBlob, lastModified, size, savedAt, lastReadAt, pageCount` |

### Service Worker (`src/sw.ts`)

- **Precache**: app shell, critical assets
- **Runtime cache**:
  - Exact public list APIs (`articles`, `books`, `categories`, `gallery`): StaleWhileRevalidate
  - Public R2 image prefixes (`uploads/`, `body/`, `articles/`) and fonts: CacheFirst/StaleWhileRevalidate
- **Privacy policy** (`src/lib/sw-cache-policy.ts`): `NetworkOnly` for `/admin`, all non-list APIs, mutations, detail/cover responses, `include_drafts`, `include_private`, and every `books/*`/`*.r2.dev` object
- **PWA dev mode disabled**: `devOptions.enabled: false` — SW only in production/preview

### Multi-Tab Sync

`BroadcastChannel('offline-books')` — events: `saved`, `removed`, `read`. Multiple tabs stay consistent without polling.

---

## State Management Rules

| State type | Tool | Example |
|------------|------|---------|
| Server data | TanStack Query | Articles, books, gallery, analytics |
| Auth session | Zustand | Admin user, login state |
| UI toggles | Zustand | Mobile menu, theme, modal open |
| Form state | React Hook Form | Article editor, book upload |
| Reading progress | localStorage | `book-progress.ts` (slug → last page) |
| Offline books | IndexedDB | `offline-books.ts` |

**Never duplicate server state in Zustand.**

---

## Security Layers

| Layer | Implementation |
|-------|----------------|
| CSRF | `requireAuthCompat`: Origin/Referer check on mutations |
| Session | Signed cookie with `SESSION_SECRET`, HttpOnly, SameSite=Strict |
| Rate limit | `checkRateLimit` keyed on `CF-Connecting-IP` only |
| File upload | `verifyImageMagicBytes` — 16-byte header check, rejects HEIC/HEIF |
| SQL | All D1 queries use `prepare(...).bind(...)` — no interpolation |
| CORS | `cors()` callback returns `undefined` (not `null`) when denying |
| CSP | Per-route via `applyHtmlSecurityHeaders`, inline scripts hashed in `index.html` |
| HTML | `sanitizeHtml()` worker-side (tripwire) + DOMPurify on frontend (real defense) |
| URL validation | `isValidUrl(url, host)` — exact hostname match, no `String.includes` |
| Cookie Secure | Checked via `new URL(c.req.url).hostname === 'localhost'` (exact) |
| Request body | Hono `bodyLimit()` before parsing: 8 KiB login/analytics, 32 KiB AI/error intake, 1 MiB content JSON, 5 MiB image/cover, 50 MiB PDF |
| reCAPTCHA | Successful verification hostname must exactly match the request hostname |
| Private cache | Authenticated article/book details use `private, no-store`; SW treats all detail and cover routes as `NetworkOnly` |

---

## Error Tracking & Logging

Three-tier observability: client capture → D1 persistence → admin review. Cloudflare Workers Logs (`observability` in `wrangler.jsonc`, 10% head sampling) remain the platform layer; app-level errors are stored in D1 for searchable history.

```
Client (browser)
    │
    ├── ErrorBoundary / RouteErrorBoundary → errorReporter.report()
    ├── window.onerror / unhandledrejection → errorReporter
    └── console.error/warn interceptors → errorReporter
            │
            └── POST /api/client-errors (public, rate-limited 30/min/IP)
                    │
                    ├── validate + truncate fields (4000 chars)
                    ├── INSERT INTO error_logs (D1)
                    └── waitUntil → pruneErrorLogs (90d retention, max 1000 rows)

Worker (server)
    │
    └── app.onError → console.error + waitUntil → INSERT error_logs (source: server)

Admin
    │
    ├── GET /api/v1/errors          → paginated list (auth required)
    ├── GET /api/v1/errors/summary  → totals + last 24h
    ├── DELETE /api/v1/errors/:id   → single row
    ├── DELETE /api/v1/errors       → purge olderThanDays (default 90)
    └── /admin/errors               → React admin UI
```

| Component | Path |
|-----------|------|
| Client reporter | `src/lib/errorReporter.ts` |
| D1 helper | `worker/lib/error-log.ts` |
| Routes | `worker/routes/errors.ts` |
| Schema | `migrations/schema/0003_add_rate_limits_and_error_logs.sql` → `error_logs` table |
| Admin UI | `src/pages/admin/AdminErrorsPage.tsx` |

---

## CodeGraphContext MCP

ZCode (Claude Code-style CLI/IDE) connects to a local **CodeGraphContext** MCP server to give the AI assistant token-efficient code-graph queries (`find_code`, `analyze_code_relationships`, `find_dead_code`, `find_most_complex_functions`, `execute_cypher_query`, dll).

| Item | Value |
|------|-------|
| Package | `codegraphcontext` 0.5.x (pip) |
| Python | 3.10+ (verified on 3.14.6) |
| Command | `cgc mcp start` (stdio JSON-RPC) |
| ZCode config | `~/.zcode/v2/config.json` → `mcp.codegraphcontext` (user scope) |
| Database backend | `ladybugdb` (default — embedded, per `AGENTS.md` "Keep index fresh") |
| CGC config | `~/.codegraphcontext/.env` (auto-loaded by `cgc`) |
| DB path | `C:\Users\laptop-koperasi\.codegraphcontext\global\db\ladybugdb` |

### ZCode MCP entry

```json
{
  "mcp": {
    "codegraphcontext": {
      "type": "local",
      "command": ["cgc", "mcp", "start"],
      "enabled": true
    }
  }
}
```

No `environment` block needed — CGC reads `~/.codegraphcontext/.env` on its own.

### Setup commands (one-time)

```bash
pip install codegraphcontext ladybug   # CGC + LadybugDB backend
cgc doctor                             # verify tree-sitter, parsers, DB
cgc index .                            # index this repo
```

### Known gotchas

- **`ladybugdb` lock Error 33**: stale `cgc.exe` / `python.exe` still holding the DB file. Fix: `Get-Process cgc,python | Stop-Process -Force`, then retry `cgc mcp start`. Mirrors the `AGENTS.md` warning about CGC indexing.
- **Restart ZCode after editing `~/.zcode/v2/config.json`** — MCP servers are spawned at session start, not hot-reloaded.
- **First `cgc mcp start` is slow** (~10–30 s) because it opens the LadybugDB and loads the code graph; subsequent calls are fast.
- **Stdout must stay clean**: the server writes `"MCP Server is running..."` to stdout *before* the JSON-RPC loop, which some strict MCP clients reject. ZCode handles this fine.

### When to use CGC vs. plain Grep/Explore

- **Use CGC** when: tracing call graphs, finding dead code, scoping refactor impact, navigating unfamiliar modules (`find_callers` / `find_callees`).
- **Use Grep/Explore** when: the file is small enough to read whole, the symbol is grep-friendly and localized, or the graph isn't indexed yet.

Reference tool list: `mcps/CodeGraphContext/tools/*.json` (read-only docs of available tools — not a runtime config).

---

## Deployment Flow

```
Code-only (recommended):
  bun run deploy:code       (Windows)
  bun run deploy:code:sh    (Mac/Linux)
    → bun run build (Vite + Worker)
    → wrangler versions upload
    → wrangler versions deploy
    → CI=true (no confirm() prompts)

With data sync (use when articles/gallery changed locally):
  bun run deploy:full:win   / bun run deploy:full
    → code deploy
    → D1 export → production (appends, errors on duplicate IDs)
    → R2 upload (covers, PDFs)
```

Scripts force npm-global `wrangler.cmd` on Windows to avoid Bun shim PATH issues.
