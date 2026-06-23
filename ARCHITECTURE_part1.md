# Architecture — Pura Ngesti Dharma (Part 1: Overview & Folder Structure)

## Stack Overview

| Layer | Technology |
|-------|-----------|
| Frontend | React 18.3.1 + React Router v6 |
| Styling | Tailwind CSS v3.4 + shadcn/ui (Radix UI) |
| Server state | TanStack Query v5 |
| Client state | Zustand v5 |
| Animations | Framer Motion v12 |
| Forms | React Hook Form v7 + Zod |
| Backend | Hono v4.8+ on Cloudflare Workers |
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
│   │   └── widgets/              # HinduCalendarWidget, VisitorCounter, etc.
│   │   # Top-level shared components:
│   │   # Container, RootLayout, SiteHeader, SiteFooter, OptimizedImage,
│   │   # SectionHeading, OrnamentalDivider, SEO, JsonLd, ThemeToggle,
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
│   │   └── admin/                # Admin pages (login, articles, books, gallery, etc.)
│   ├── hooks/
│   │   ├── use-mobile.tsx
│   │   ├── use-online.ts
│   │   ├── use-theme.ts
│   │   ├── use-offline-book.ts
│   │   ├── use-offline-book-freshness.ts
│   │   └── use-cached-book-slugs.ts
│   ├── lib/
│   │   ├── api-client.ts         # Fetch wrapper for all API calls
│   │   ├── query-keys.ts         # TanStack Query key factory
│   │   ├── offline-books.ts      # IndexedDB layer for offline PDF storage
│   │   ├── book-progress.ts      # localStorage reading progress
│   │   ├── book-page-images.ts   # Page image manifest fetching
│   │   ├── image-transform.ts    # CDN URL normalization/transform
│   │   ├── image-compression.ts  # Client-side image compression before upload
│   │   ├── motion.ts             # Shared Framer Motion variants
│   │   ├── seo-config.ts         # Per-route SEO metadata config
│   │   ├── structured-data.ts    # JSON-LD structured data helpers
│   │   ├── utils.ts              # General utilities
│   │   ├── web-vitals.ts         # Core Web Vitals reporting
│   │   ├── pwa-register.ts       # Service worker registration
│   │   ├── pdf-page-image-converter.ts
│   │   ├── transform-content-images.ts
│   │   └── errorReporter.ts      # Client error reporting to /api/client-errors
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
│   │   └── sitemap.ts            # GET /sitemap.xml
│   └── lib/
│       ├── seo-meta.ts           # Per-route SEO meta resolution
│       └── inject-seo.ts         # HTML injection for SEO meta tags
│
├── shared/
│   ├── types.ts                  # Shared TypeScript interfaces (Article, Book, etc.)
│   └── mock-data.ts              # Mock data for tests/dev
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
