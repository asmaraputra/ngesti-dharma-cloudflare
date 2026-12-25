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
| Frontend | React 18.3.1 + React Router v7.18 |
| Styling | Tailwind CSS v3.4 + shadcn/ui (Radix UI) |
| Server state | TanStack Query v5 |
| Client state | Zustand v5 |
| Animations | Framer Motion v12 |
| Forms | React Hook Form v7 + Zod |
| Backend | Hono v4.12+ on Cloudflare Workers |
| Database | Cloudflare D1 (SQLite) |
| File storage | Cloudflare R2 (`R2_IMAGES` binding) |
| AI | Cloudflare Workers AI (`@cf/meta/llama-3.1-8b-instruct-fp8`) |
| PDF rendering | pdfjs-dist 6.4.299 (paired modern API/worker) |
| Flipbook | react-pageflip |
| Service worker | Workbox injectManifest + vite-plugin-pwa |
| Comments | Disqus (disqus-react) |
| Rich text | TinyMCE |
| Build/tooling | Vite + Bun; Node 24.22.1 LTS dari `.nvmrc` untuk development, build, dan CLI deployment |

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
│   │   ├── pwa-register.ts       # Service worker registration
│   │   ├── fetch-book-pdf.ts     # POST /read + strip NDHARMA envelope
│   │   ├── transform-content-images.ts
│   │   └── error-reporter/
│   │       └── index.ts          # Client error reporting → /api/client-errors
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
│   │   ├── ai.ts                 # POST /api/v1/ai/summary + Gemini Decision endpoints
│   │   ├── analytics.ts          # GET /api/v1/analytics + visitor count
│   │   ├── hero.ts               # GET /api/v1/hero-backgrounds (R2 body/hero-bgn/)
│   │   ├── errors.ts             # POST /api/client-errors + admin /api/v1/errors/* + triage
│   │   └── sitemap.ts            # GET /sitemap.xml + GET /robots.txt (Worker-owned)
│   └── lib/
│       ├── error-log.ts          # D1 insert + updateErrorLogTriage + pruneErrorLogs
│       ├── gemini-decision.ts    # Gemini Decision 1 client + question builders/parsers
│       ├── seo-meta.ts           # Per-route SEO meta resolution
│       └── inject-seo.ts         # HTML injection: meta + crawlable #root shell
│
├── shared/
│   ├── types.ts                  # Shared TypeScript interfaces (Article, Book, etc.)
│   └── book-pdf.ts               # NDHARMA envelope + X-Dharma-Reader headers
│
├── migrations/
│   └── schema/                   # SQL migration files (0001-0013)
│
├── scripts/                      # Deploy & utility scripts
│   ├── db-pull.mjs               # Production → local data sync
│   └── qa-decision.mjs           # Local screenshot QA via Gemini Decision 1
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
    ├── React Router v7         → route matching, lazy page chunks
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

### Homepage Composition (`src/pages/HomePage.tsx`)

`HomePage` composes the sections in `src/components/home/`. Layout, breakpoints,
brand tokens, and navigation labels are defined in `DESIGN.md`.

| Owner | Responsibility |
|-------|----------------|
| `HomeHeroSection.tsx` | Queries `/api/v1/hero-backgrounds`, merges API photos with existing fallback assets by URL, and limits the slideshow to three unique images |
| `UpcomingEventsSection.tsx` | Composes holy-day details, previous/next controls, and the Embla timeline using local `getUpcomingHolyDays()` data |
| `use-timeline-rails.ts`, `TimelineNode.tsx`, `event-timeline.ts` | Own timeline geometry/animation, selectable nodes, and date/status calculations respectively |
| `HomeQuickAccessSection.tsx` | Static shortcuts using existing React Router routes, the Renungan query filter, and the shared Maps URL; no API, store, or new route |
| `constants.ts` | Shared hero image dimensions/assets and Maps URLs used by home, header, and footer |
| `src/lib/smooth-scroll.ts` | Shared in-page scrolling for hero and quick-access agenda actions, including header offset and reduced-motion handling |

Hero, agenda, and quick access are eager imports. Articles, books, gallery,
location, and lightbox remain lazy components behind Suspense. Article/book/gallery
queries are enabled by `useBelowFoldReady`: browser idle (timeout 2 seconds),
a 150ms fallback without `requestIdleCallback`, or the sentinel within 400px of
the viewport. The sentinel sits after the agenda and before quick access;
the latter is hidden with responsive CSS below 768px and occupies no mobile space.

The refresh uses the existing API and storage contracts. No D1 migration, R2
key-prefix change, authentication change, or reader workflow change is required.

### Resource Query Modules (`src/lib/queries/`)

Article, book, gallery, and category pages use resource hooks. One module per
resource owns its key, URL, and cache policy. Analytics, error logs, and storage
currently keep their queries in their admin pages while using the same key factory:

| Module | Hooks | Cache policy |
|--------|-------|--------------|
| `queries/articles.ts` | `useArticleList`, `useAdminArticleList`, `useArticleDetail`, `useAdjacentArticles`, `useRelatedArticles` | list 2 min, detail 5 min |
| `queries/books.ts` | `useBookList`, `useAdminBookList`, `useBookDetail` | 5 min, `retry: false` (a private or missing book answers 403/404, retrying only delays the empty state) |
| `queries/gallery.ts` | `useGalleryList`, `useGalleryRandom` | 5 min; random samples skip focus refetch so they do not reshuffle |
| `queries/categories.ts` | `useCategoryList` | 10 min (most static data in the app) |

Each module also exports a `*Request(params)` helper returning `{ queryKey, path }`.
That is the seam `src/lib/queries/__tests__/query-requests.test.ts` uses to assert
the key and the URL agree: they were typed independently before, which let the home
page key a gallery query on `limit: 8` while requesting `limit=7`.

Admin writes go through `useAdminMutation` (`src/lib/admin-mutation.ts`), which
owns toast + invalidation, so a new caller cannot forget to invalidate.

### Admin workspace

`AdminLayout` wraps the existing protected admin routes. It owns the shared
sidebar, mobile Sheet, breadcrumb header, and skip link. Presentation follows
`ngesti-dharma.pen`; dimensions, surfaces, and responsive ordering live in
`DESIGN.md`. Login remains outside this shell.

| Owner | Data and behavior |
|-------|-------------------|
| `AdminDashboardPage` | `useAdminArticleList`; title/author search, status and date-order controls, and `?review=category` for articles without a category. Edit actions open the existing editor; delete retains confirmation. |
| `AdminGalleryPage` | `useGalleryList({ page: 1, limit: 100 })`; photo cards, title/alt/file-name search, and caption completeness filter. Gallery has no category field. Existing create/edit/delete mutations remain. |
| `AdminBooksPage`, `AdminBookCatalog` | `useAdminBookList(50)` uses an infinite query with a load-more/retry action. The catalog shows the server collection total and derives publication/page details and title/author/access filters from loaded rows; partial responses are labelled explicitly. Uploads block saving and are cancelled on editor unmount; editor sessions reject stale upload/save callbacks. Slugs follow the title until manually edited. Private books have no public read/copy action. |
| `AdminAnalyticsPage` | `GET /api/v1/analytics/overview`; cumulative/today visitors, collection composition, category quality, publication ratio, 30-day additions, and recent content. Publication uses article + book totals, excluding gallery. The API zero-fills the 30-day trend; the UI sums those points. Category statistics contain the top ten groups, so an absent uncategorized group is treated as unknown unless the returned counts cover all articles. |
| `AdminErrorsPage` | Existing list and summary endpoints plus optional Gemini Decision triage (`POST /api/v1/errors/:id/triage` and `triageCategory` filter); server search/severity and five logs per page. Selection reveals metadata/stack below responsive records, including logs without a stack. Purge still requires confirmation and targets only logs older than 90 days. |
| `AdminStoragePage` | Existing R2 objects endpoint, folder navigation, page-local name search, cursor pagination, image preview, and confirmed deletion. UI disables deletion unless usage is `orphan`; `books/*` previews redirect to book management rather than raw object URLs. This is a UI guard, not a new Worker deletion policy. |
| `AdminSearch`, `AdminActionMenu` | Shared labelled search fields/native selects and disclosure action menus; destructive actions stay inside AlertDialog confirmations. Keep the disclosure open through dialog dismissal so focus can return to a visible trigger. Dashboard table overflow permits its action menus to extend beyond the final row. |

Client filters and catalog summaries describe the loaded response: dashboard
uses the existing admin article request, books load in batches of 50, and gallery up to
100. Analytics remains the source of collection-wide aggregates. Storage search
covers only the current R2 cursor page. Server state stays in TanStack Query;
filter/selection state remains local or in the dashboard review URL. No new API,
auth flow, D1 migration, or R2 prefix is introduced.

Admin regressions in `src/pages/admin/__tests__/` cover filters, category-review
links, book access/editor behavior, analytics derivation, log review/purge
confirmation, protected storage controls, and the existing mutation routes.

### Query Key Structure (`src/lib/query-keys.ts`)

Keys stay centralized because mutations invalidate by prefix (`queryKeys.*.all`).

```
queryKeys.articles.list(params)       → GET /api/v1/articles
queryKeys.articles.detail(slug)       → GET /api/v1/articles/:slug
queryKeys.articles.related(slug)      → GET /api/v1/articles/:slug/related
queryKeys.books.list(params)          → GET /api/v1/books
queryKeys.books.detail(slug)          → GET /api/v1/books/:slug
queryKeys.gallery.list(params)        → GET /api/v1/gallery
queryKeys.categories.list()           → GET /api/v1/categories
queryKeys.analytics.overview          → GET /api/v1/analytics/overview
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
    │       ├── heroRoutes (/hero-backgrounds)
    │       └── adminErrorRoutes (/errors, /errors/summary)
    │
    ├── /api/analytics/* → analyticsRoutes (public visitor counter)
    ├── /robots.txt      → sitemapRoutes (buildRobotsTxt; Worker wins over CF managed Assets)
    ├── /sitemap.xml     → sitemapRoutes
    ├── /api/client-errors → clientErrorRoutes (public, rate-limited)
    │
    └── /* (catch-all) → SPA fallback
            → trailing-slash 301 (strip `/blog/` → `/blog`)
            → injectSeoMeta() per-route (title, description, OG, canonical, JSON-LD, #root crawl shell)
            → applyHtmlSecurityHeaders() (CSP, X-Frame-Options, HSTS, etc.)
            → c.env.ASSETS.fetch() (Vite-built static files)

**Assets config (local `wrangler.jsonc`, gitignored):** `assets.run_worker_first: true` is required
so `/` is not served as raw `index.html` from Assets (which skips SEO inject + security headers).
Without it, only non-file SPA paths (e.g. `/about`) hit the Worker catch-all.
```

### D1 Store Modules (`worker/stores/`)

Route handlers stay inline in their route file (that keeps Hono's type inference),
but the SQL moved out. One store per table owns the queries, the row-to-API
mapping, and the visibility policy:

| Module | Owns |
|--------|------|
| `stores/articles.ts` | Article queries and row-to-API mapping. Visibility comes from `@shared/visibility` (`ARTICLE_PUBLIC_SQL`). |
| `stores/books.ts` | Book queries and row-to-API mapping; visibility from `@shared/visibility` (`BOOK_PUBLIC_SQL`). Also holds `toPublicBook` / `toAdminBook`, so R2 keys never leak into a public response. |
| `stores/gallery.ts` | Normalizes `title` (NULL from pre-0011 rows reads back as `""`), so GET and POST answer one shape. |
| `stores/categories.ts` | Category reads/writes, including the by-name lookup the delete guard needs. |
| `stores/registry.ts` | The seam itself: production resolves a D1-backed store from `env.DB`; tests attach an in-memory store under `env.__stores`. |
| `lib/query-helpers.ts` | One pagination clamp and one dynamic-UPDATE builder for every list and patch route. |

**The two visibility rules are deliberately different. Do not merge them.**

#### Visibility Policy (`shared/visibility.ts`)

One module owns the public-visibility rule, because it is consumed in four shapes
that used to drift against each other:

| Export | Used by |
|--------|---------|
| `ARTICLE_PUBLIC_SQL`, `ARTICLE_DRAFT_SQL` | `stores/articles.ts` WHERE filters, `routes/analytics.ts` `SUM(CASE WHEN ...)` aggregates |
| `BOOK_PUBLIC_SQL`, `BOOK_PRIVATE_SQL` | `stores/books.ts` WHERE filters, `routes/analytics.ts` aggregates |
| `isArticleVisibleToPublic` | `AdminDashboardPage` |
| `isBookVisibleToPublic` | `routes/books.ts`, `routes/book-reader-routes.ts` |

Every SQL constant is parenthesised so it can be interpolated into a `WHERE`
clause or a `CASE WHEN` expression unchanged. Article visibility is deliberately
more tolerant than book visibility (NULL status is public for articles, not for
books); `shared/__tests__/visibility.test.ts` locks that difference in place.

The module lives in `shared/` because two of its consumers are React admin
views, not Worker code. `@shared/*` already resolves in `tsconfig.app.json`,
`tsconfig.node.json`, and the Vite alias.

Tests substitute the store rather than emulating SQL: `worker/__tests__/gallery-routes.test.ts`
and `categories-routes.test.ts` exercise routes that previously had no tests at
all. Worker route tests need `// @vitest-environment node`, because happy-dom
drops `Origin`, `Referer`, and `Cookie` as forbidden header names and every
mutation would answer 403.

### R2 Static Asset Handlers (`worker/index.ts`)

`/uploads/*`, `/body/*`, `/articles/*` (loop over `R2_PUBLIC_IMAGE_PREFIXES` in
`worker/index.ts`) and `GET /api/v1/images/:path` (`worker/routes/upload.ts`)
both delegate to `servePublicR2Image()` in `worker/r2-assets.ts` (one header
contract, no `caches.default` because single-shot R2 streams corrupt cache
HITs):
- `Cache-Control: public, max-age=31536000, immutable` (1 year)
- `CDN-Cache-Control: public, max-age=31536000, immutable`
- Correct `Content-Type` from R2 object metadata
- `X-Content-Type-Options: nosniff`; non-`image/*` objects hard-404
- `Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin`, `ETag`, and `X-R2-Size`

Book covers and PDFs are **not** exposed as direct `/books/pdf/*` R2 paths. Covers use `GET /api/v1/books/:slug/cover`; PDF delivery uses the anti-IDM `/read` endpoint (see § Book PDF Delivery). Admin `/api/v1/upload/objects` and `/upload/list/:folder` return `url: null` for non-public objects, and `GET /api/v1/books/files/:path` enforces `isSafeR2Key` + `isBookAssetKey`.

Public/book uploads share `uploadValidatedR2Object()` in `worker/r2-assets.ts` (magic-byte check + MIME-derived extension). Gallery delete cleanup uses `resolveOwnedPublicImageKey()` so owned apex/R2/proxy URLs are cleaned up while external URLs and `books/*` are left untouched.

#### R2 Key Prefixes (`shared/r2-keys.ts`)

One module owns which R2 prefixes are public images, because that single rule
decides four separate behaviours:

| Export | Used by |
|--------|---------|
| `PUBLIC_IMAGE_PREFIXES` (key form, no slashes) | `worker/index.ts` route loop, `worker/r2-usage.ts` (re-exported as `R2_PUBLIC_IMAGE_PREFIXES`) |
| `PUBLIC_IMAGE_PATH_PREFIXES` (path form, slashes both sides) | `src/lib/image-transform.ts` (needs the list itself: matches with both `includes()` and `startsWith()`) |
| `isPublicImageKey` | `isPublicR2ImageKey` in `worker/r2-usage.ts` |
| `isPublicImagePath` | `src/lib/sw-cache-policy.ts`, gallery delete cleanup in `worker/routes/gallery.ts` |
| `STATIC_ASSET_KEYS` / `isStaticAssetKey` | `buildR2UsageIndex` in `worker/r2-usage.ts` |

The path form is derived from the key form, so the two cannot disagree. Before
this module the list was spelled out in five places with four slash
conventions, and the fifth copy — gallery delete cleanup — had silently omitted
`/articles/`, leaking orphaned R2 objects on every delete of an article-prefixed
gallery image. `worker/__tests__/gallery-routes.test.ts` locks that path.

Out of scope, deliberately: `isSafeR2Key` (path-traversal guard, applies to all
keys including folders) and `PRESET_PREFIXES` in `AdminStoragePage` (admin
storage browser folder list, includes non-public `books/pdf/`).

#### Orphan Flag Coverage (`STATIC_ASSET_KEYS`)

`buildR2UsageIndex` marks an object `used` by scanning D1 — `books.coverKey`/
`pdfKey`, `gallery_images.src`, `articles.imageUrl` plus its HTML body — and by
treating `body/hero-bgn/` as folder-driven. Images hardcoded in components,
`index.html`, or `seo-config.ts` are reachable by none of those, so they used to
show up as `orphan` in `/admin/storage` while being live. That flag drives an
irreversible delete button: removing `body/Icon-Site-Gold.png` alone would kill
the site icon and other shared identity assets. Admin workspace/login now use
the approved text identity; the public identity assets remain protected.

`STATIC_ASSET_KEYS` in `shared/r2-keys.ts` closes those 9 false positives and is
folded into the index. The list mirrors literals in the code, so it can drift —
`shared/__tests__/r2-keys.test.ts` scans `src/` (minus test fixtures) and
`index.html` via `import.meta.glob` and fails when a hardcoded key is not
registered. It uses `import.meta.glob` rather than `node:fs` because `shared/`
compiles without Node types. JSDoc example paths (`body/hero.jpg`,
`articles/123.jpg`) are skipped as comments.

**The orphan flag is advisory, not authoritative.** It cannot see references
from outside D1 and this list. Cross-check against `gallery_images` before
deleting anything.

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
            │         (ngestidharma.web.id, localhost, 127.0.0.1)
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
  https://img.ngestidharma.web.id/uploads/photo.jpg

normalizeImageUrl() in image-transform.ts rewrites to:
  https://ngestidharma.web.id/uploads/photo.jpg

OptimizedImage generates srcSet via CDN transform:
  https://ngestidharma.web.id/cdn-cgi/image/w=800,q=80,f=auto,fit=cover/uploads/photo.jpg

Worker handles /uploads/* → R2 object → 1-year cache header
Cloudflare CDN caches transform output (inherits 1-year TTL)
```

No DB migration needed — rewrite is at render time only. Legacy expired-domain
URLs (`ngesti-dharma.com` / `img.ngesti-dharma.com`) are rewritten the same way.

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
| `MobilePageNavigation.tsx` | Always-visible mobile page position, validated one-based jump input, and previous/next controls |
| `FlipPage.tsx` | Shared page leaf + `PageImageRegistry` contract (inline and overlay both use it; `surface` prop picks the placeholder) |
| `flipbook-spread.ts` | Spread arithmetic (`spreadStep`, `isAtEnd`, `pageLabel`, `visiblePages`) + shared `flipbookConfig` for HTMLFlipBook |
| `reader-gesture.ts` | Pure gesture math for mobile AND the zoom overlay AND inline drag-pan: `clampScale`, `clampPan`/`clampPanToSelf`, `adjustPanForScale`/`focalTranslate`, `nextDoubleTapScale`. Inline pan uses `clampPanToSelf` because the book is its own viewport there — same geometry as the overlay, so the same rule. |
| `book-reader-layout.ts` | `computeLayout` (inline) and `computeZoomLayout` (overlay) over one `fitPages` algorithm, two variants |
| `ReaderToolbar.tsx` | Toolbar primitives shared by all three views: `ReaderToolbarButton`, `ReaderToolbarDivider`, `ReaderToolbarExtras` |

#### Toolbar Primitives (`ReaderToolbar.tsx`)

The three views compose their toolbars **differently on purpose**: the inline view
carries a scrubber and never collapses, the overlay puts zoom before navigation,
and the mobile view uses 44px touch targets with persistent navigation above its
collapsible zoom controls. The module owns the primitives, not the arrangement.
A single `onPrev/onNext/zoom`
interface would only push the difference back out as per-view props.

What it absorbs, previously respelled in each view: button chrome (14
repetitions), twin `title`/`aria-label` pairs (13), the `tabIndex` guard for
collapsed panels (9), and dividers (7).

| Export | Owns |
|--------|------|
| `ReaderToolbarButton` | One `label` prop fills `title` **and** `aria-label`, so a tooltip cannot drift from what a screen reader announces. `focusable={false}` drops `tabIndex` to -1 for buttons inside a collapsed `CollapsibleToolbarPanel` (invisible but tabbable is a focus trap). `size="touch"` is the 44px target; `size="sm"` the compact desktop one. |
| `ReaderToolbarDivider` | Always `aria-hidden`. |
| `ReaderToolbarExtras` | Extra slot plus its divider, rendering nothing when the slot is empty — a divider with no slot left a dangling line at the toolbar edge. |

`src/components/books/__tests__/ReaderToolbar.test.tsx` locks those invariants.

### Book PDF Delivery (anti-IDM)

Public reader and offline save **never** fetch raw `/books/pdf/*` URLs. Flow:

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

Shared constants, canonical paths (`bookCoverPath`, `bookPdfPath`), SQLite UTC timestamp parsing (`parseBookTimestampMs`), and strip logic live in `shared/book-pdf.ts`. Both `POST /read` downloads (`fetchBookPdfBytes`) and `HEAD /read` size/freshness probes (`probeBookPdfMetadata`) live in `src/lib/fetch-book-pdf.ts` using `credentials: "same-origin"` and `BOOK_PDF_FETCH_HEADERS`. Worker cover and PDF routes share `resolveBookAccess()` and `createEnvelopedPdfResponse()` in `worker/routes/book-reader-routes.ts`. Tests: `shared/__tests__/book-pdf.test.ts`, `src/lib/__tests__/fetch-book-pdf.test.ts`.

### PDF → Page Image Pipeline

```
Uint8Array PDF (from fetchBookPdfBytes or offline IndexedDB blob)
    │
    ├── Cloned to Uint8Array (avoid ArrayBuffer detach in pdf.js worker)
    ├── pdfjs-dist renders the current/restored page and next page first
    ├── canvas.toBlob() → URL.createObjectURL() (not toDataURL — 30% less memory)
    ├── PageImageRegistry (Map<pageNumber, src>) — subscription pattern
    │       ├── FlipPage self-manages src via subscribe()
    │       └── pageImages state never flows into HTMLFlipBook children
    └── Bounded render window: desktop radius 30 pages, mobile radius 4 pages
            eviction outside that same window
```
Fonts (`standardFontDataUrl`), packed CMaps (`cMapUrl`) and WASM/JS decoder modules (`wasmUrl`) come from that same installed package. Vite copies them under `/pdf/standard_fonts/`, `/pdf/cmaps/` and `/pdf/wasm/`. The decoder directory includes both `.wasm` files and the JavaScript fallbacks; copying WASM alone breaks scanned PDFs when WASM cannot run.

Standard and hi-res jobs own their cancellation state; obsolete renders and delayed blob callbacks cannot publish into another window or PDF. Initial readiness is latched independently of page-one eviction. Cached mobile rasters upgrade on desktop; sharper images are never downsampled. Hi-res requests use fitted CSS page width x zoom x DPR and retain only requested visible pages. Both image channels use stable registry snapshots so retained hi-res sources survive the wrapper's deferred remount.

PDF load/render errors expose `Coba Lagi`. The rendering hook owns the retry attempt, cancels the previous generation, and reloads the existing PDF bytes while retaining the current page.


### Jitter-Prevention Patterns

1. **Subscription pattern**: `pageElements` depends only on `numPages` and stable registry identities (standard and optional hi-res), never progressive image arrays.
2. **Flip-activity gate**: `useBookPageRendering` listens to `onChangeState` from page-flip, pauses the render loop while state ≠ `'read'`, and cancels the in-flight pdfjs render. Both the flip gate and the cancellation token stay private to that module: the standard-res loop and the hi-res upgrade pass live behind one seam, so no caller can start a second render pipeline.
3. **Post-flip flush**: queued subscriber notifications spread over `requestAnimationFrame` batches (4/frame).
4. **`renderOnlyPageLengthChange={true}`** as safety net.
5. **`maxShadowOpacity={0.18}`** (default 1.0 causes visible black blink at 0.5).
6. **Force-remount on resize**: `key={`${pageWidth}x${pageHeight}`}` on `<HTMLFlipBook>`.

Installed `react-pageflip@2.0.3` and `page-flip@2.0.7` have persisted Bun patches in `patches/`, registered by `package.json` and `bun.lock`. Wrapper unmount destroys the instance; destruction cancels RAF, removes resize listeners regardless of pointer mode, and releases an active flip's `read` gate without advancing the cancelled animation.

### Mobile Gesture Model

- `clampPan` receives the **image's rendered bounding box** (`imgRef.getBoundingClientRect()`), NOT stage size — `<img>` uses `object-contain`.
- `nextDoubleTapScale` uses `SCALE_EPSILON` (1e-6) tolerance.
- Page navigation: **buttons only** (no swipe) — prevents gesture conflicts.
- Mobile navigation stays visible when zoom controls collapse. A one-based numeric input accepts only integer pages within the book and converts to the reader's zero-based index on submit.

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

The save result is `Promise<boolean>`: only a committed save returns true. Cancellation aborts the owned IndexedDB transaction without deleting an earlier copy; slug change/unmount aborts pending work. Saved `updatedAt` comes from the PDF POST's Last-Modified header, with metadata fallback. Freshness interprets legacy SQLite timestamps as UTC. Non-ranged HEAD uses R2 metadata only; `touchLastRead` reads and writes in one readwrite transaction so it cannot revert a concurrent refresh or deletion.

The save confirmation opens immediately. Its optional HEAD size/storage probe has an eight-second deadline, aborts on dialog dismissal/unmount, and never blocks confirmation when the estimate is unavailable. `getStorageStats(signal)` aborts its owned readonly IndexedDB transaction and stops waiting for a pending database open or quota estimate. Shared database opening and the browser quota API cannot be cancelled natively; their late results are discarded without starting another storage scan or modifying cached book data.

### IndexedDB Schema (`offline-books` DB)

| Store | Key | Fields |
|-------|-----|--------|
| `books` | `slug` | `slug, title, coverBlob, pdfBlob, lastModified, size, savedAt, lastReadAt, pageCount` |

### Service Worker (`src/sw.ts`)

- **Precache**: app shell plus matching PDF standard fonts, packed CMaps, WASM and JS decoder fallbacks. PDF book bytes remain in IndexedDB, never precache.
- **Runtime cache**:
  - Exact public list APIs (`articles`, `books`, `categories`, `gallery`): StaleWhileRevalidate
  - Public R2 image prefixes (`uploads/`, `body/`, `articles/`) and fonts: CacheFirst/StaleWhileRevalidate
- **Privacy policy** (`src/lib/sw-cache-policy.ts`): `NetworkOnly` for `/admin`, all non-list APIs, mutations, detail/cover responses, `include_drafts`, `include_private`, and every `books/*`/`*.r2.dev` object
- **PWA dev mode disabled**: `devOptions.enabled: false` — SW only in production/preview

### Multi-Tab Sync

`BroadcastChannel('offline-books')` — events: `saved`, `removed`, `read`. Multiple tabs stay consistent without polling.

---

## State Management Rules

The public books page uses `usePublicBookCollection` (`src/lib/queries/books.ts`) to collect public metadata from each 50-item API page under `queryKeys.books.collection`. Filtering covers the complete collection; card batches are local UI state. Requests share the query abort signal, do not fetch PDF bytes, and do not retry automatically. A failed page fails the collection query so an incomplete search is never presented as complete. Existing paginated `useBookList` consumers and admin lists keep their own cache keys.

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
| Client reporter | `src/lib/error-reporter/index.ts` |
| D1 helper | `worker/lib/error-log.ts` |
| Routes | `worker/routes/errors.ts` |
| Schema | `migrations/schema/0003_add_rate_limits_and_error_logs.sql` → `error_logs` table |
| Admin UI | `src/pages/admin/AdminErrorsPage.tsx` |

---

## codebase-memory-mcp

Grok (and other agents) connect to a local **codebase-memory-mcp** server for token-efficient code-graph queries (`search_graph`, `query_graph`, `trace_path`, `get_architecture`, `detect_changes`, dll). Replaces the retired CodeGraphContext / ladybugdb stack.

| Item | Value |
|------|-------|
| Binary | `~/.local/bin/codebase-memory-mcp` (v0.9+, pure C static binary) |
| Upstream | https://github.com/DeusData/codebase-memory-mcp |
| Command | `codebase-memory-mcp` (stdio JSON-RPC, no args) |
| Grok config | `~/.grok/config.toml` → `[mcp_servers.codebase-memory-mcp]` |
| Graph cache | `~/.cache/codebase-memory-mcp/` |

### Grok MCP entry

```toml
[mcp_servers.codebase-memory-mcp]
command = "/home/asmaraputra/.local/bin/codebase-memory-mcp"
enabled = true
startup_timeout_sec = 60
```

### Setup (one-time)

```bash
curl -fsSL https://raw.githubusercontent.com/DeusData/codebase-memory-mcp/main/install.sh | bash -s -- --skip-config
# then add the Grok block above (or run without --skip-config for auto agent wiring)
codebase-memory-mcp update   # later upgrades
```

Index: say "Index this project" or call `index_repository`. Optional auto-index: `codebase-memory-mcp config set auto_index true`.

### When to use vs. plain Grep/Explore

- **Use graph MCP** when: tracing call paths, architecture overview, refactor impact (`detect_changes`), navigating unfamiliar modules.
- **Use Grep/Explore** when: the file is small enough to read whole, the symbol is grep-friendly and localized, or the graph isn't indexed yet.

Agent workflow detail → `AGENTS.md` § codebase-memory-mcp.

---

## Deployment Flow

```
Code-only (recommended):
  bun run deploy:code       (Windows)
  bun run deploy:code:sh    (Mac/Linux)
    → auth preflight (env token atau saved OAuth; token output discarded)
    → bun run build (Vite + Worker)
    → wrangler versions upload
    → wrangler versions deploy
    → CI=true (no confirm() prompts)

With data sync (use when articles/gallery changed locally):
  bun run deploy:full:win   / bun run deploy:full
    → code deploy
    → D1 export → production (appends, errors on duplicate IDs)
    → R2 tidak disalin oleh script deploy:full saat ini
```

Semua script deploy menjalankan entrypoint project-local `node node_modules/wrangler/bin/wrangler.js`, bukan shim Bun/npm atau Wrangler global. `bun run deploy` memilih script code-only berdasarkan OS. Instal dependency dengan `bun install` dan gunakan Node sesuai `engines` di `package.json`; CLI lokal yang tidak ditemukan menghentikan script sebelum build.

Baseline patch Node2Shell (CVE-2026-111497): `engines.node` membatasi Node ke `^22.23.4 || ^24.22.1 || ^26.12.1`. Seluruh job CI membaca `.nvmrc`, termasuk job Lighthouse; JavaScript actions memakai versi berbasis Node 24. Binary internal action berasal dari runner, bukan Node yang dipasang `setup-node`, sehingga patch level runner harus diverifikasi terpisah. `.nvmrc` tidak mengganti instalasi Node aktif secara otomatis.

Backend production adalah runtime Cloudflare Workers (V8/workerd), bukan binary Node dari mesin build. `nodejs_compat` tidak memilih versi Node production. Status patch Brotli Cloudflare harus dikonfirmasi ke penyedia; build sukses dan versi Node lokal tidak membuktikannya.

Preflight `auth token --json` dijalankan setelah `.env.local` dimuat dan sebelum build pada keempat script. `CI=true` tetap berlaku untuk deploy. Jika OAuth tidak tersedia atau tidak dapat diperbarui, login ulang lewat CLI lokal di luar mode CI; automation harus menyediakan `CLOUDFLARE_API_TOKEN`. Preflight tidak memverifikasi izin deployment di server.
