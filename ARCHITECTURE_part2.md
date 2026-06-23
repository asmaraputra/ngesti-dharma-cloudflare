# Architecture — Pura Ngesti Dharma (Part 2: Data Flow & Auth)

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
                                → runtime cache (covers, fonts, metadata)
                                → bypass: /admin, /api/admin, /auth, ?include_private
```

### Query Key Structure (`src/lib/query-keys.ts`)

```
queryKeys.articles.list(params)       → GET /api/v1/articles
queryKeys.articles.detail(slug)       → GET /api/v1/articles/:slug
queryKeys.articles.related(slug)      → GET /api/v1/articles/:slug/related
queryKeys.books.list(params)          → GET /api/v1/books
queryKeys.books.detail(slug)          → GET /api/v1/books/:slug
queryKeys.books.related(slug)         → GET /api/v1/books/:slug/related
queryKeys.gallery.list(params)        → GET /api/v1/gallery
queryKeys.categories.list()           → GET /api/v1/categories
queryKeys.analytics.overview()        → GET /api/v1/analytics
queryKeys.visitors.count()            → GET /api/analytics/visitor-count
```

---

## Backend Request Flow

```
Incoming Request
    │
    ├── CORS middleware (hono/cors)
    ├── Logger middleware (dev only)
    │
    ├── /uploads/*  → R2_IMAGES.get("uploads/...")   → serveR2Asset()
    ├── /body/*     → R2_IMAGES.get("body/...")       → serveR2Asset()
    ├── /articles/* → R2_IMAGES.get("articles/...")   → serveR2Asset()
    ├── /books/covers/* → R2_IMAGES.get(...)          → serveR2Asset()
    ├── /books/pdfs/*   → R2_IMAGES.get(...) + Range  → streaming
    │
    ├── /api/admin/*  → authRoutes (login, logout, check)
    ├── /api/v1/*     → requireAuthCompat (POST/PUT/PATCH/DELETE)
    │       ├── articleRoutes
    │       ├── bookRoutes
    │       ├── galleryRoutes
    │       ├── categoryRoutes
    │       ├── uploadRoutes
    │       ├── aiRoutes
    │       └── analyticsRoutes
    │
    ├── /api/analytics/* → analyticsRoutes (public visitor counter)
    ├── /sitemap.xml     → sitemapRoutes
    ├── /api/client-errors → rate-limited error intake (public, no auth)
    │
    └── /* (catch-all) → SPA fallback
            → injectSeoMeta() per-route
            → applyHtmlSecurityHeaders() (CSP, X-Frame-Options, etc.)
            → c.env.ASSETS.fetch() (Vite-built static files)
```

### R2 Asset Helper (`serveR2Asset`)

All R2 routes share one helper that sets:
- `Cache-Control: public, max-age=31536000, immutable` (1 year)
- `CDN-Cache-Control: public, max-age=31536000, immutable`
- Correct `Content-Type` from R2 object metadata

---

## Authentication Flow

```
Admin Login
    │
    ├── POST /api/admin/login
    │       ├── reCAPTCHA v2 verification (RECAPTCHA_SECRET_KEY)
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
