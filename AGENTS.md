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

#### 🔴 DO NOT RUN DEV SERVER
**DO NOT execute `bun dev` or `npm run dev` or any dev server commands.**
- Development testing must be done manually by developer
- No `bun run dev`, `npm run dev`, `vite`, or server startup commands allowed
- Exception: Only `bun build` and `bun lint` commands allowed for verification

## ⚠️ IMPORTANT: PROACTIVELY Use Firecrawl

Before writing ANY code for this project:
- Search official docs with Firecrawl for latest syntax/patterns (React, Tailwind, Hono, etc.)
- Verify API changes and best practices before implementation
- Example: Always check Tailwind V3 syntax before styling components

## Core Commands

- **Dev server:** `bun dev:all` (starts Vite frontend + Hono worker on `http://localhost:3002`)
- **Build:** `bun run build` (builds frontend + worker)
- **Lint:** `bun lint` (ESLint check)
- **Deploy:** See deployment section below (use version-based deploy scripts)
- **Preview:** `bun preview` (preview production build locally)

## Vite 7 Specifics

- **Node.js:** Requires v20.19+ or v22.12+
- **Build Target:** Defaults to `esnext` for modern browsers
- **Security:** `server.allowedHosts` must be explicit list, not `true`
- **Caching:** Smart caching enabled (no `optimizeDeps.force`)

### Deployment Workflow

⚠️ **NOTE:** Avoid direct `wrangler deploy` for this project setup. Use version-based workflow (`versions upload` + `versions deploy`) via scripts.

**Two deployment options available:**

#### Option 1: Code-Only Deploy (Recommended)
Use when you only changed code, not database content:
```bash
bun run deploy:code       # Windows (PowerShell) - automated
bun run deploy:code:sh    # Linux/Mac (bash) - automated
```

Or manually:
```bash
bun run build                                          # Build project
wrangler versions upload                                # Upload new version
wrangler versions deploy [version-id]@100 --yes        # Deploy to production
```

#### Option 2: Deploy with Data Sync (NEW) 🆕
Use when you added/updated articles or gallery images in development and want them in production:

**Linux/Mac:**
```bash
bun run deploy:full
```

**Windows:**
```bash
bun run deploy:full:win
```

**What it does:**
1. Builds the application
2. Exports articles and gallery_images from local D1 database
3. Uploads new version to Cloudflare
4. Syncs data to production database
5. Deploys to production

**⚠️ Important Notes:**
- Data sync **APPENDS** to production database (doesn't replace)
- If article/image with same ID exists in production, SQL will error (expected)
- For updating existing content, use admin panel at `https://yourdomain.com/admin`
- First-time deployment: Use `deploy:full` to seed initial data

**Manual Data Operations:**
```bash
bun run db:export    # Export local database to migrations/backup.sql
bun run db:import    # Import backup.sql to production database
```

Alternative: Deploy via Cloudflare Dashboard if CLI fails

### Custom Domain Setup

Domain `ngesti-dharma.com` dibeli dari Spaceship.com dan dikonfigurasi dengan Cloudflare.

#### Initial Setup (One-time)
1. **Add domain ke Cloudflare:**
   - Cloudflare Dashboard → Add site → masukkan domain
   - Pilih Free plan → Cloudflare akan berikan nameservers

2. **Update nameservers di Spaceship:**
   - Spaceship → Domain Management → pilih domain
   - Ganti nameservers ke Cloudflare nameservers
   - Tunggu propagasi (15 menit - 48 jam)

3. **Setup Custom Domain di Workers:**
   - Workers & Pages → `ngesti-dharma` → Settings → Domains & Routes
   - Add → Custom Domain → masukkan `ngesti-dharma.com`
   - Cloudflare otomatis buat DNS record dan SSL certificate

4. **Setup www redirect:**
   - DNS → Records → Add CNAME: `www` → `ngesti-dharma.com` (Proxied)
   - Rules → Redirect Rules → Create rule:
     - When: Hostname equals `www.ngesti-dharma.com`
     - Then: Dynamic redirect to `concat("https://ngesti-dharma.com", http.request.uri.path)`
     - Status: 301

#### DNS Records (Current)
| Type | Name | Content | Proxy |
|------|------|---------|-------|
| Worker | ngesti-dharma.com | ngesti-dharma | Proxied |
| CNAME | www | ngesti-dharma.com | Proxied |

#### Troubleshooting
- **"Domain already in use"**: Hapus existing A/CNAME records di DNS sebelum add Custom Domain
- **SSL warning**: Tunggu 5-15 menit untuk certificate provisioning
- **www tidak resolve**: Pastikan CNAME record untuk www sudah Proxied (orange cloud)
- **NS records dari registrar lama**: Hapus NS records yang pointing ke registrar lama (contoh: spaceship.net)

## Project Layout

```
├─ src/               → React frontend (pages, components, hooks)
│  ├─ components/books/ → CleanFlipbookReader, FlipbookNormalView, FlipbookZoomView, PdfFlipbook, SaveOfflineButton, OfflineIndicator, OfflineFirstTimeHint, StaleBookBanner, StorageUsageBar
│  ├─ lib/book-progress.ts → localStorage reading-progress utility (resume + %)
│  ├─ lib/offline-books.ts → IndexedDB layer for offline PDF caching + BroadcastChannel sync (CRUD, deleteOldestBooks, getStorageStats, requestPersistentStorage)
│  ├─ lib/pwa-register.ts → Service Worker registration with auto-update
│  ├─ hooks/use-online.ts → navigator.onLine tracker
│  ├─ hooks/use-cached-book-slugs.ts → cached book slug list from IndexedDB
│  ├─ hooks/use-offline-book.ts → save/remove/cancel offline book with progress
│  ├─ hooks/use-offline-book-freshness.ts → HEAD-based stale check vs cached Last-Modified
│  ├─ sw.ts             → Custom service worker (Workbox injectManifest)
│  └─ pages/            → BookReaderPage, BooksPage, AdminBooksPage, OfflineBooksPage
├─ worker/           → Hono backend (runs on Cloudflare Workers)
│  ├─ routes/books.ts   → Books CRUD + PDF serving with Range support
│  └─ book-utils.ts     → Book validation/parsing utilities
├─ shared/           → Shared TypeScript types (Article, GalleryImage, DigitalBook, PaginationInfo, etc.)
├─ migrations/       → D1 SQL migrations (0001..0009)
├─ public/           → Static assets
├─ scripts/          → Deployment & utility scripts (deploy-code.ps1, etc.)
└─ tailwind.config.js → Tailwind V3 configuration
```

## UI Consistency Rules (Latest)

- Use `SectionHeading` (`src/components/SectionHeading.tsx`) for section titles on content sections.
- Use `OrnamentalDivider` (`src/components/OrnamentalDivider.tsx`) for decorative section transitions (for example above footer).
- Avoid fixed physical-unit spacing like `px-[5cm]`; use responsive padding scale: `px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48`.
- Use readable contrast on light backgrounds (`text-gray-700` for paragraph/body text by default).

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
- TinyMCE for rich text editing (admin article editor)
- React Hook Form v7 + Zod for form validation
- react-pageflip for PDF flipbook reader
- pdfjs-dist for PDF rendering
- Workbox (injectManifest) for service worker & offline caching
- vite-plugin-pwa for SW build integration
- Cloudflare R2 for image storage (bucket: `ngestidharma-images`)

**Image Optimization**
- OptimizedImage component with lazy loading & responsive srcSet
- Auto-detect image sources (Unsplash vs R2) for CDN optimization
- Client-side compression: max 1MB, 1920px, WebP format (browser-image-compression)
- Cloudflare R2 bucket: `ngestidharma-images` (binding: `R2_IMAGES`)
- Priority images (hero) preloaded with fetchpriority="high" (lowercase HTML attribute via spread — React 18 doesn't recognize the camelCase prop name; revert to `fetchPriority="high"` when upgrading to React 19)
- Skeleton loader for non-priority images
- Format auto-detection: AVIF → WebP → JPG based on browser support

**Backend**
- Hono v4.8+ on Cloudflare Workers
- API routes in `worker/routes` (mounted from `worker/index.ts`)
- Durable Objects for persistence
- Pino for logging

## Clean Code Guidelines

**Functions**
- Max 2-3 parameters; use object destructuring for more
- Single responsibility: one function = one task
- Use default parameters instead of conditionals

**React Components**
- Separate presentational vs container components
- Extract reusable logic into custom hooks
- Keep components focused—split if doing too many things

**State Management**
- TanStack Query: All server state (articles, gallery, API data)
- Zustand: Client-only state (UI toggles, admin session)
- Never duplicate server state in Zustand

**Hono API Routes**
- Keep handlers inline in route files—don't separate into controllers (breaks type inference)
- Use `app.route()` for modular routing
- Always return proper HTTP status codes with error responses
- Use `D1BindValue[]` type for dynamic SQL bind values (not `any[]`)

**Error Handling**
- Always wrap async operations in try-catch
- Log errors with context prefix: `[ARTICLE SAVE ERROR]`
- Return user-friendly messages; never expose internal errors

**Comments**
- Comment the "why", never the "what"
- Delete commented-out code (use git history)
- If code needs explanation, refactor to be self-documenting

**Pre-Commit Checklist**
- [ ] No `any` types
- [ ] Functions have max 2-3 parameters
- [ ] Descriptive variable/function names
- [ ] No commented-out code
- [ ] Error handling with try-catch
- [ ] Files < 600 lines
- [ ] `bun lint` passes
- [ ] `bun build` succeeds

## Git Workflow Essentials

1. Branch from `main`: `feature/<slug>` or `fix/<slug>`
2. Run `bun lint` before committing
3. Force pushes allowed only on feature branches with `git push --force-with-lease`
4. Keep commits atomic: `feat:`, `fix:`, `refactor:` prefixes

## External Services & Setup

- **Cloudflare Account:** Required for Workers deployment
- **Wrangler CLI:** Must be installed and authenticated (`wrangler login`)
- **Google reCAPTCHA v2:** Security for admin login
  - Test keys in `.env.local` (frontend) and `.dev.vars` (backend)
  - Production keys in Cloudflare dashboard environment variables
  - `RECAPTCHA_ENABLED=false` in dev (optional), `true` in production
  - Uses Legacy/Standard keys (not Enterprise)
- **Cloudflare R2:** Image & PDF storage for articles, gallery, and books
  - Bucket name: `ngestidharma-images`
  - Binding: `R2_IMAGES` (configured in wrangler.jsonc)
  - Public URL: `https://pub-xxx.r2.dev/` or custom domain
  - TinyMCE auto-upload: Images pasted/dragged → uploaded to R2 automatically
  - Book PDF uploads: Stored in R2, served via `/api/v1/books/:slug/pdf` with Range request support
- **Cloudflare Workers AI:** AI summary generation
  - Binding: `AI` (configured in wrangler.jsonc)
  - Model: `@cf/meta/llama-3.1-8b-instruct`
  - Endpoint: `/api/v1/ai/summary` (POST with title, content)
- **Disqus:** Comment system untuk halaman artikel
  - Package: `disqus-react`
  - Component: `src/components/blog/CommentSection.tsx`
  - Env variable: `VITE_DISQUS_SHORTNAME` di `.env.local`
  - Setup: Buat site di [disqus.com/admin](https://disqus.com/admin), enable Guest Commenting
  - **Limitation:** Background color tidak bisa diubah (iframe cross-origin security)
  - Color scheme (light/dark) bisa diatur di Disqus Admin > Settings > General
- **Environment Variables:**
  - Development: `.dev.vars` (NOT committed, in gitignore)
  - Production: Cloudflare dashboard → Workers → Environment Variables
  - `wrangler.jsonc` contains keys (in gitignore, DO NOT COMMIT)
- **Bun:** Package manager (install from https://bun.sh/)

## Evidence Required for Every PR

- All linting passes (`bun lint`)
- Build succeeds (`bun build`)
- For UI changes: visual diff or screenshot proving the feature works
- For logic: failing test added first, now passes
- One-paragraph PR description covering intent

## Known Gotchas

### General
- Tailwind CSS V3 only—V4 syntax not compatible
- Bun package manager required (not npm/yarn)
- Frontend and worker rebuild separately on changes during dev
- **`bun run dev:all` port 9229 conflict**: `@cloudflare/vite-plugin` dan `wrangler dev` keduanya mencoba buka Node inspector di port 9229. Fix: `cloudflare({ inspectorPort: false })` di `vite.config.ts` (sudah diterapkan). Script `dev-all.ps1` juga membunuh proses yang menempati port 9229 sebelum start.
- **Halaman `/admin` 404**: Worker perlu `assets` config di `wrangler.jsonc` dengan `not_found_handling: "single-page-application"` agar SPA routing bekerja. Catch-all `app.all('*')` di `worker/index.ts` meneruskan ke `c.env.ASSETS` (sudah diterapkan).
- **Login admin 500**: Pastikan `SESSION_SECRET` ada di `.dev.vars` (minimal 32 karakter). Tanpa ini `createSession` throw error → 500.
- **Migration `0010` wajib diapply**: Kolom `pageImageManifestKey`, `pageImageReady`, `pageImageVersion` di tabel `books` ditambahkan oleh `0010_add_book_page_images.sql`. Tanpa ini POST `/api/v1/books` akan 500. Jangan gunakan `wrangler d1 migrations apply` — jalankan file schema satu per satu (lihat README Setup langkah 5).

### Offline & PWA Gotchas
- **PDF ArrayBuffer detach**: pdf.js worker transfers ArrayBuffer via `postMessage` → buffer detached in main thread. Always clone as `Uint8Array` before passing to pdf.js
- **SW privacy guard**: Service worker bypasses `/admin`, `/api/admin`, `/auth` routes and `?include_private` query params — never caches private data
- **OfflineBanner non-sticky**: Banner must NOT be `sticky top-0` — conflicts with SiteHeader's `sticky top-0 z-50`
- **PWA dev mode disabled**: `vite-plugin-pwa` has `devOptions.enabled: false` — SW only active in production/preview builds
- **BroadcastChannel sync**: Offline book state changes broadcast via `BroadcastChannel('offline-books')` for multi-tab consistency
- **IndexedDB store**: `books` store in `pwa-offline-books` DB — stores PDF blob, cover blob, and metadata per book

### CleanFlipbookReader / react-pageflip Gotchas

- **`pageImages` state → children churn → mid-flip jitter**: Setiap `setPageImages` menyebabkan `pageElements` useMemo recompute → children `HTMLFlipBook` berubah → react-pageflip panggil `updateFromHtml()` → page-flip recalculate bounds mid-flip → layout shift. **Fix**: gunakan subscription pattern (`PageImageRegistry`) — `FlipPage` self-manage state `src`, parent notify via `Map`. `pageElements` deps hanya `[numPages, registry]` (stabil). Selalu pakai `renderOnlyPageLengthChange={true}`.
- **pdfjs render mencuri frame budget saat flip**: `page.render()` + `canvas.toBlob()` berjalan di main thread 50–300 ms. Jika berjalan saat animasi flip aktif → stutter + post-flip jitter. **Fix**: listen `onChangeState` dari page-flip, pause render loop saat state ≠ `'read'`, dan `cancel()` task yang sedang in-flight saat flip mulai.
- **Post-flip jitter burst**: Flush queued subscriber notifications setelah flip settle dalam batch kecil (4/frame via rAF) — bukan sekaligus. Flush sekaligus menyebabkan burst image decode yang terlihat sebagai jitter tepat setelah flip selesai.
- **`maxShadowOpacity` default terlalu tinggi**: Default page-flip adalah `1.0`. Nilai `0.5` sudah menghasilkan pita 50% hitam yang terlihat sebagai "black blink". Gunakan `0.18` untuk shadow yang natural.
- **`showCover={true}` + dark background = flash**: Cover jadi HARD page dengan `backface-visibility: hidden`. Saat rotasi ≥0°, parent background (gelap) terlihat sebentar. Hindari `showCover` jika background reader gelap.
- **Bottom toolbar buttons mapping (per v0.7.3)**:
  - `Perkecil` (ZoomOut) + `Perbesar` (ZoomIn) = inline CSS-transform zoom pada book wrapper. Steps `[1, 1.25, 1.5, 1.75, 2]×`. Internal page-flip coordinates tidak berubah — corner drag tetap responsive di any scale.
  - `Layar Penuh` (Maximize2) = membuka `FlipbookZoomView` overlay (BUKAN browser fullscreen API). Tombol fullscreen browser/F11 tidak terhubung ke UI lagi — kalau perlu native fullscreen, user pakai keyboard shortcut F11 sendiri.
- **Force-remount on dimension change**: react-pageflip lock `width`/`height` ke instance saat construct. Container resize tanpa remount → boundsRect stale, halaman render di pojok kiri-atas. Selalu pakai `key={`${pageWidth}x${pageHeight}`}` di `<HTMLFlipBook>` + `startPage={currentPage}` (BUKAN `initialPage`) supaya posisi user tetap saat remount.

### FlipbookZoomView (Layar Penuh) Gotchas (v0.7.3)

- **Mouse drag = pan, BUKAN flip**: Set `useMouseEvents={false}` + `showPageCorners={false}` di `<HTMLFlipBook>` overlay. Page flip via tombol chevron toolbar, keyboard arrow, atau touch swipe (touch events tetap aktif). Mouse drag handler kustom adjust `scrollLeft`/`scrollTop` di scroll container.
- **Pointer capture wajib**: `el.setPointerCapture(e.pointerId)` di `pointerdown` — kalau cursor keluar viewport saat drag, gerakan masih ditangkap sampai `pointerup`. Tanpa ini, drag putus saat cursor di luar overlay.
- **Tombol di stage area**: Filter `e.target.closest("button, a, input, select, textarea")` di pan handler supaya klik tombol tidak ke-trigger pan.
- **Flexbox + overflow clips top/left saat zoom besar**: Bug klasik. `display: flex; align-items: center` + child overflow parent → flexbox sentralkan dengan margin negatif → scroll container baca content dimulai dari tengah child → user nggak pernah bisa scroll ke atas. **Fix**: `align-items: safe center` + `justify-content: safe center` (CSS Box Alignment Module Level 3). Browser fallback ke `start` saat content overflow parent.
- **Margin kompensasi saat scaled**: `transform: scale(N)` cuma affect paint — layout/overflow tetap di 1×. Tambah `margin: ${(H * (N-1)) / 2}px ${(W * (N-1)) / 2}px` supaya scroll container baca bounding box yang inflated. Tanpa ini, scroll mati.
- **Auto re-center saat zoom change**: `requestAnimationFrame` + `el.scrollTo({ left: (scrollWidth-clientWidth)/2, top: ... })` di `useEffect([zoomStepIdx])`. Tanpa ini, scroll reset ke top-left dari inflated box — jarring karena halaman yang user baca terlempar ke pojok.
- **Drop `react-zoom-pan-pinch`**: Lib ini punya 2 masalah dengan React 18: (1) `_this.props.ref` warning karena lib ditulis untuk React 19, (2) prop `onTransformed` (typo dari user code) tidak ada di types — callback dead. Sekarang Zoom view render `<HTMLFlipBook>` sendiri + drag-to-pan kustom. Bundle precache turun ~33KB.

### Vite Chunk Splitting Gotcha
**DO NOT split `react-pageflip` into its own vendor chunk** in `vite.config.ts → rollupOptions.output.manualChunks`.

Doing so triggers a Rollup TDZ error at runtime: `Uncaught ReferenceError: Cannot access 't' before initialization` (in `vendor-pageflip-*.js`). This happens because react-pageflip has a circular init pattern with its consumer that breaks when extracted to a separate chunk.

**Correct approach:** Let `react-pageflip` bundle naturally with `BookReaderPage` (which is already lazy-loaded via `React.lazy`). The chunk will be ~65 kB but only loaded when reader is opened.

Safe to chunk: `vendor-react`, `vendor-radix`, `vendor-query`, `vendor-motion`, `vendor-pdf` (pdfjs-dist), `vendor-image-compression`.

### Wrangler CLI Issues
- **Use version-based deploy only**
  - Use `wrangler versions upload` then `wrangler versions deploy`
  - Prefer `bun run deploy:code` or `bun run deploy:full:win` scripts
- **PATH precedence gotcha (Windows + Bun):**
  - `bun run ...` can pick older `C:\Users\<user>\.bun\bin\wrangler.exe` first
  - Deploy scripts now force npm-global Wrangler (`%APPDATA%\npm\wrangler.cmd`) and print active path/version at startup
- **Environment warning:** Wrangler may show warning about multiple environments
  - Safe to ignore, configuration is correct
  - Use `--env=""` flag to suppress warning
- **D1 database name vs binding:**
  - Database name (kebab-case): `ngesti-dharma` — used in `wrangler d1 execute <name>`
  - Binding (uppercase): `DB` — used inside Worker code (`c.env.DB`)
  - Common mistake: using `ngesti_dharma` (underscore) → "Couldn't find a D1 DB"
- **`wrangler cache purge` does NOT exist:**
  - For Cloudflare CDN cache purge: use Cloudflare Dashboard → Caching → Purge Everything
  - Or curl the Cloudflare API directly
- **`ALTER TABLE ADD COLUMN` is not idempotent in SQLite:**
  - Re-running same migration → "duplicate column name" error (expected, not a real failure)
  - Verify with `wrangler d1 execute <name> --remote --command="PRAGMA table_info(<table>)"`

### Security & Git
- **DO NOT commit:**
  - `wrangler.jsonc` (contains Turnstile site keys) → in `.gitignore`
  - `.dev.vars` (contains secrets) → in `.gitignore`
  - `.env.local` (contains local config) → in `.gitignore`
  - build/cache artifacts (`dist/`, `.eslintcache`) unless intentionally updating generated outputs
  - local screenshots/debug captures (`*.png`, `*.jpg`, `*.jpeg`) unless explicitly requested for review assets
- **Droid Shield:** Will block pushes if secrets detected in commits
- **reCAPTCHA keys:**
  - Site key (public) safe in client code
  - Secret key MUST stay server-side only
  - **NEVER prefix secret keys with `VITE_`** — Vite bundles `VITE_*` env vars into the browser JavaScript at build time. Frontend `.env.local` only stores `VITE_RECAPTCHA_SITE_KEY`. The secret lives in `.dev.vars` (worker dev) and Cloudflare Workers Secrets (production) without `VITE_` prefix.

### Security Patterns (Worker)

Follow these patterns when adding new routes or middleware. They were established during the v0.8.1 security audit — deviating from them re-introduces classes of bugs the audit fixed.

**Auth on mutating routes**
- All POST/PUT/PATCH/DELETE under `/api/v1/*` must be wrapped with `requireAuthCompat` from `worker/middleware/auth.ts`. The middleware enforces both session validation AND CSRF Origin/Referer check (mutating method + missing/wrong Origin → 403).
- Public read endpoints (`GET /articles`, `GET /books`, etc.) stay open. Use `await isAuthenticated(c)` only to gate `?include_drafts=true` / `?include_private=true` query params.

**Rate-limit IP key**
- Always use **only** `c.req.header('CF-Connecting-IP')`. **Do not fall back to `X-Forwarded-For`** — it's user-controllable at the edge and lets attackers bypass per-IP limits by rotating header values.
  ```ts
  const ip = c.req.header('CF-Connecting-IP') || 'unknown';
  ```
- Pick `failMode` deliberately: `'closed'` (default) for auth/security paths so a D1 hiccup blocks brute-force, `'open'` for non-security flows so transient outage doesn't take down user-facing features.
  ```ts
  await checkRateLimit(c.env.DB, `key:${ip}`, max, windowSec, 'open');
  ```

**URL validation (`isValidUrl`)**
- New signature: `isValidUrl(url, host?)`. Always pass `c.req.header('Host')` so localhost / 127.0.0.1 are accepted only in dev. Production rejects URLs to those hostnames as defense-in-depth vs SSRF.
- Hostname matching is exact equality on parsed `URL.hostname`, never `String.includes()` (which would match `evil-localhost.com`).

**File uploads**
- Validate **magic bytes**, not just `file.type` — the latter is browser-supplied and trivially spoofed.
  ```ts
  import { verifyImageMagicBytes } from '../core-utils';
  const verified = await verifyImageMagicBytes(file, allowedTypes);
  if ('error' in verified) return bad(c, verified.error);
  await c.env.R2_IMAGES.put(filename, verified.buffer, { ... });
  ```
- `verifyImageMagicBytes` consumes the buffer once and returns it for re-use — never call `file.arrayBuffer()` again afterwards (single-use stream).
- Accepts JPEG / PNG / GIF / WebP / AVIF / PDF. HEIC and HEIF intentionally rejected.
- Helper covers `/upload/image`, `/books/upload/cover`, `/books/upload/pdf`, `/books/upload/page-image`. Apply the same pattern to any new upload route.

**CORS allow-origin callback**
- Return `undefined` (not `null`) when denying. Returning `null` makes Hono emit `Access-Control-Allow-Origin: null`, which sandboxed iframe / `file://` origins can match — a known CORS misconfiguration class.

**Cookie `Secure` flag check**
- Determine localhost via `new URL(c.req.url).hostname === 'localhost'` (or `'127.0.0.1'`). Never `Host?.includes('localhost')` — substring match accepts `evil-localhost.com`.

**Inline CSP hashes for `index.html`**
- HTML CSP is delivered by `applyHtmlSecurityHeaders()` in `worker/index.ts` (currently `Content-Security-Policy-Report-Only` until QA confirms 0 violations).
- Two inline scripts are hashed:
  - Error-reporter beacon → `sha256-r5zd7dKjpw3Y7V0K0l0FjIdmhxKFKjXXcDEMjQl+6hs=`
  - `onload="this.media='all'"` font-swap → `sha256-MhtPZXr7+LpJUY5qtMutB+qWfQtMaPccfe7QXtCcEYc=` (delivered with `'unsafe-hashes'` since CSP3 requires that flag for inline event handlers).
- **If you change `index.html` inline scripts, recompute the hash**:
  ```bash
  node -e "const h=require('crypto').createHash('sha256').update(require('fs').readFileSync('index.html','utf8').match(/<script>([^]+?)<\/script>/)[1]).digest('base64');console.log('sha256-'+h)"
  ```
  Then update the constant in `worker/index.ts` (`SPA_CSP`).
- Whitelisted CDNs: `disquscdn.com` + `disqus.com` (comments), `google.com` + `gstatic.com` + `recaptcha.google.com` (reCAPTCHA), `cdn.tiny.cloud` + `*.tiny.cloud` (TinyMCE), `fonts.googleapis.com` + `fonts.gstatic.com` (Google Fonts). Add new third-party widgets to the relevant `*-src` directive.
- **Promoting CSP from report-only to enforce**: in `worker/index.ts`, change the header name `Content-Security-Policy-Report-Only` → `Content-Security-Policy`. Verify on staging first by:
  1. Open `/admin` editor (TinyMCE) → console should be 0 CSP errors.
  2. Open any article page (Disqus widget) → console should be 0 CSP errors.
  3. Open `/admin/login` (reCAPTCHA challenge) → console should be 0 CSP errors.

**HTML sanitization**
- Worker `sanitizeHtml()` is regex-based and intentionally weak — the real defense is **DOMPurify on the frontend** at render time (see `src/pages/ArticlePage.tsx`, `src/components/admin/MobilePreview.tsx`). Don't rely on worker-side sanitizer for security; treat it as a tripwire.

**SQL parameterization**
- All D1 queries use `prepare(...).bind(...)` — never template-literal interpolation of user input. The audit verified zero violations of this. Keep it that way: if you find yourself needing to interpolate (e.g. dynamic ORDER BY column), validate against a hard-coded allowlist first.

### Image Optimization
- Priority images (hero): No skeleton, instant display, preloaded
- Lazy images: Skeleton loader, fade-in transition, Intersection Observer
- First hero image preloaded in `index.html` with fetchpriority="high"
- OptimizedImage auto-routes Uploadthing vs Unsplash URLs for CDN optimization

### Image Loading Issues - Common Fixes

**Problem: Images not displaying (especially on reload or mobile)**

**Root Causes & Solutions:**

1. **Wrapper Div Without Height → Collapsed Container**
   ```tsx
   ❌ WRONG:
   <div className="cursor-zoom-in">
     <OptimizedImage className="w-full h-96" />
   </div>
   
   ✅ CORRECT:
   <div className="cursor-zoom-in w-full h-96 rounded-lg overflow-hidden">
     <OptimizedImage className="w-full h-full" objectFit="cover" />
   </div>
   ```
   - Parent div MUST have explicit height
   - OptimizedImage fills parent with `w-full h-full`
   - Styling (rounded, spacing) goes on parent

2. **Browser Cache Not Detected → Blank on Reload**
   - **Issue:** `useState(priority)` assumes image ready, but cache might be empty
   - **Solution:** OptimizedImage checks `img.complete && naturalWidth > 0`
   - **Fallback:** 3s timeout for priority, 5s for lazy images
   - **Code:** See `src/components/OptimizedImage.tsx` lines 48-70

3. **Lazy Loading Stuck on Mobile/Slow Networks**
   - **Issue:** Intersection Observer tidak trigger dengan benar
   - **Solution:** 
     - Featured article: `priority={true}` (eager loading)
     - First 3 grid articles: `priority={index < 3}`
     - Others: lazy loading with fallback timeout
   - **Always add:** `objectFit="cover"` untuk proper cropping

4. **CSS Conflicts (inline style vs className)**
   - **Issue:** `style={{ width: '100%', height: '100%' }}` overrides className
   - **Solution:** Remove inline styles, use className only
   - **Global CSS:** `.prose img { height: auto !important }` untuk content images

**Quick Checklist for Image Implementation:**
- [ ] Parent container has explicit height (`h-64`, `h-96`, `aspect-[4/3]`)
- [ ] OptimizedImage uses `w-full h-full` to fill parent
- [ ] Add `objectFit="cover"` for cropped images
- [ ] Use `priority={true}` untuk above-the-fold images
- [ ] No inline styles that conflict with className
- [ ] Test on: first load, reload (Ctrl+R), mobile

**Files to Check When Debugging:**
- `src/components/OptimizedImage.tsx` - Core image component
- `src/lib/image-transform.ts` - Cloudflare image transformation
- `src/lib/transform-content-images.ts` - Content HTML image processing
- `src/index.css` - Global `.prose img` styles

### Scroll Position Issues

**Problem: Mobile loads page at middle position instead of top**

**Solution:** Add scroll-to-top on component mount:
```tsx
useEffect(() => {
  window.scrollTo({ top: 0, behavior: 'instant' });
}, [slug]); // or [] for mount only
```

**Applied to:**
- `ArticlePage.tsx` - Triggers on slug change
- `BlogPage.tsx` - Triggers on category change
- `HomePage.tsx` - Triggers on mount

### Flipbook Reader (Three-Tier Engine)

**Engine selection (in `BookReaderPage.tsx`):**
1. **Primary — `WebGLFlipbook`** (`src/components/books/webgl/WebGLFlipbook.tsx`): WebGL2 + Three.js + react-three-fiber. Used when `pageImagesReady=true` AND browser supports WebGL. Lazy-loaded as `vendor-three` chunk (~400KB gzip).
2. **Fallback — `ImageFlipbook`** (`src/components/books/ImageFlipbook.tsx`): CSS 2D via react-pageflip, reads same WebP manifest. Used when WebGL is unavailable.
3. **Last resort — `PdfFlipbook`** (`src/components/books/PdfFlipbook.tsx`): client-side PDF.js rendering. Used when manifest is missing (offline cached or `pageImagesReady=false`).

**WebGL engine architecture:**
- Custom GLSL vertex shader (`webgl/shaders/pageVertex.glsl`) deforms a `PlaneGeometry(W, H, 32, 8)` along a cubic Bezier curve in the (X, Z) plane, simulating paper curl. Mobile uses `(20, 6)` segments.
- Fragment shader applies Lambert lighting + curl-driven shadow gradient.
- **OrthographicCamera** (NOT perspective) for flat FlipHTML5-like aesthetics. Zoom via `camera.zoom` + `updateProjectionMatrix()`.
- **Dual-mesh per leaf** (front + back, NOT `DoubleSide`) — different uniforms per side; back UV.x is mirrored so text reads correctly.
- **MVP scope (intentional, NOT a bug):**
  - Forward flips: full animated curl with Bezier deformation + lighting shadow.
  - Backward navigation: **instant page change, no animation** — avoids dual-direction shader complexity. The controller's `flipPrev` simply commits the new page without setting `flipState.active`. To add backward animation later: introduce a mirrored leaf mesh (geometry x∈[0,W], `scaleX=-1`, swap front/back UV mirror semantics) and reuse the same shader.
  - Drag-to-flip from page corner: **WIRED** (forward direction only). `FlipbookScene` renders an invisible interaction plane at `z=0.5` covering the spread; R3F pointer events drive `controller.startDrag/updateDrag/endDrag`. Threshold to start drag = 2% of `pageWorldWidth` (avoids spurious flips from jitter); commit threshold on release = 40%. Pointer capture on `pointerdown` so move/up still fire if cursor leaves the canvas. Backward drag (left page → right) reuses MVP's instant-jump behavior — to enable backward drag animation, mirror the leaf mesh as described above.
  - **Raycasting correctness at zoom > 1 / pan ≠ 0**: handled by R3F's event system (uses `gl.domElement.getBoundingClientRect()` directly + the projection/world matrices that `CameraSync` refreshes in `useFrame`). Do NOT replace with a hand-rolled `Raycaster` + manual NDC math — that's the path that breaks when container scrolls or matrices lag. Pick targets must be static (non-deforming) meshes for stable `event.point.x` during a drag — picking the curling leaf itself would yield jittery progress.
  - Pinch-to-zoom on touch: only Ctrl+wheel zoom on desktop is wired. Multi-touch pinch handler can reuse the pattern from `PdfFlipbook.tsx` and call `setZoom`/`setPan` in `WebGLFlipbook.tsx`.
  - WebGL thumbnail strip panel: not implemented (DOM-based, can be added easily — reuse `ThumbnailPanel.tsx` from PdfFlipbook).
- **Progressive textures** (`hooks/usePageTextures.ts`): load `thumb` (371px) eagerly for all pages → `page` (1699px) for current ± window → `hq` (2400px) when zoom > 1.4. Disposal chain releases lower tier after `onLoad` of higher tier (no triple-VRAM).
- **LRU eviction** (`utils/textureCache.ts`): max 32 textures cached, pinned ones never evicted, evict-window outside `[currentPage-8, currentPage+16]`.

**Three-tier image pipeline (admin → R2):**
- `convertPdfToPageImages` (`src/lib/pdf-page-image-converter.ts`) renders PDF in admin browser via PDF.js, producing `thumb` + `page` + `hq` WebP tiles per page.
- Render is serial (single canvas thread); uploads pipelined via Semaphore (concurrency = `clamp(hardwareConcurrency/2, 2, 6)`).
- Progress callback: `{ rendered, uploaded, total, uploadTotal, phase }`. Cancellable via `AbortController`. UI in `BookConversionProgress.tsx` shows dual progress bars + "jangan tutup tab" banner.
- R2 path: `books/pages/{slug}/v{version}/{thumb|page|hq}-{n}.webp` + `manifest.json`.
- Worker route `/api/v1/books/:slug/pages/:n` accepts `?thumb=true` or `?variant=hq` to serve specific tier.

### Legacy PDF Flipbook Reader (fallback)

**Component:** `src/components/books/PdfFlipbook.tsx`

**Key Constants:**
- `PORTRAIT_BREAKPOINT = 900` — viewport width threshold for mobile layout
- `RENDER_SCALE_DESKTOP = 2.0` / `RENDER_SCALE_MOBILE = 1.6` — base PDF render scale
- `MAX_DPR = 2` — cap device pixel ratio for rendering
- `HQ_ZOOM_THRESHOLD = 1.4` — zoom level triggering HQ re-render
- `ZOOM_MIN = 0.6` / `ZOOM_MAX = 2.4` / `ZOOM_STEP = 0.2` — zoom controls
- `INITIAL_BATCH = 4` / `PRELOAD_AHEAD = 8` — progressive loading config
- `KEEP_BEHIND = 8` / `KEEP_AHEAD = 16` — bounded memory window (pages outside this range are evicted)

**Rendering Pipeline:**
1. Pages stored as **Blob URLs** (`URL.createObjectURL`), not base64 — ~30% memory saving vs `toDataURL`
2. Initial render at `RENDER_SCALE × DPR` (capped at `MAX_DPR`)
3. When zoom ≥ `HQ_ZOOM_THRESHOLD`, visible pages re-render at `zoom × DPR` scale for crisp text
4. `renderQueueRef` (Set<string>) deduplicates render jobs via `pageNum:scale` keys
5. Progressive loading: first `INITIAL_BATCH` pages render immediately, then a sliding window `[currentPage-3 .. currentPage+8]`
6. **Eviction**: pages outside `[currentPage-KEEP_BEHIND .. currentPage+KEEP_AHEAD]` are revoked & nulled to bound memory for 200+ page PDFs
7. **Scale-downgrade guard**: `setPages` updater rejects writes if `slot.renderedScale >= incomingScale` (prevents low-res from overwriting HQ when zoom races preload)

**Props:**
- `pdfUrl: string` — required, PDF source URL
- `pdfData?: ArrayBuffer | Uint8Array` — pre-loaded PDF binary (from IndexedDB offline cache). Takes precedence over `pdfUrl`
- `title: string` — book title (for share)
- `expectedPageCount?: number` — for skeleton sizing before PDF loads
- `onShare?: () => void` — share button handler
- `initialPage?: number` — 0-indexed start page (auto-clamped to `[0, numPages-1]` once loaded)
- `onPageChange?: (page: number, totalPages: number) => void` — fired after PDF load and on each flip
- `extraToolbarSlot?: ReactNode` — optional element rendered inside toolbar (right of zoom controls), used for SaveOfflineButton

**Mobile UX:**
- Compact toolbar (non-essential buttons hidden on small screens)
- Double-tap-to-zoom via `handleBookDoubleClick`
- Orientation hint banner suggesting portrait or fullscreen (dismissed per session)
- Auto-portrait mode for single-page PDFs
- Layout-based scaling with `transform-origin: top-left` for proper panning when zoomed

**Reading UX (BookReaderPage):**
- **Resume reading**: last page persisted to `localStorage` via `src/lib/book-progress.ts`
- **Deep link**: `?page=N` URL param (1-indexed) overrides saved progress; auto-syncs on flip via `setSearchParams({ replace: true })`
- **Progress bar**: `aria-progressbar` showing `current/total` and percentage above the reader
- **Per-card badge**: BooksPage shows `% dibaca` or `Selesai` (≥100%); CTA flips between `Baca` and `Lanjutkan`

**Offline Reading & PWA:**
- **IndexedDB** (`ngesti-dharma-offline` DB, `books` store): stores PDF blob, cover blob, title, slug, size, updatedAt (= server's Last-Modified at save time), cachedAt, lastReadAt
- **`useOfflineBook` hook**: save/remove/cancel with progress tracking via streaming fetch + AbortController
- **`useOfflineBookFreshness` hook**: HEAD `/api/v1/books/:slug/read`, compare server `Last-Modified` vs cached `updatedAt` with 5s drift tolerance. Returns `unknown | checking | fresh | stale`. Only fires when `online && cached`. Auto-rechecks via BroadcastChannel `'saved'` event after refresh.
- **`SaveOfflineButton`**: dual placement — in reader toolbar (via `extraToolbarSlot`) AND in BooksPage cards (via `variant="compact"` + `hideWhenCached`). Shows progress bar during caching, dialog for save/remove confirmation. Card placement uses `e.preventDefault()` + `e.stopPropagation()` wrapper so clicking the save button doesn't navigate to the reader.
- **`StaleBookBanner`**: amber `role="status"` banner above reader when freshness state = `stale`. "Perbarui" button triggers `useOfflineBook.save()` which overwrites the IDB record (idb.put = upsert). Dismiss button hides for the session.
- **`StorageUsageBar`**: visual progress bar at top of OfflineBooksPage. Tone shifts green/amber/red based on `usage / quota` ratio (thresholds 70% / 90%). `role="progressbar"` + `aria-valuenow` + `aria-label` accessible. Falls back to plain text when `navigator.storage.estimate()` unavailable (Firefox private mode).
- **`deleteOldestBooks(n)`**: helper in `lib/offline-books.ts` — sort by `lastReadAt` ascending, batch delete via single transaction, broadcast `'removed'` per slug. Wired to "Hapus N terlama" button on OfflineBooksPage (gated `books.length >= 3`, N = `⌈books.length / 3⌉`).
- **`OfflineBooksPage`** (`/buku/offline`): list cached books with cover preview, StorageUsageBar, evict-oldest action, delete single/all
- **`OfflineBanner`**: non-sticky banner shown when `navigator.onLine === false`
- **`OfflineIndicator`**: badge on BooksPage cards showing "Tersedia offline"
- **Service Worker** (`src/sw.ts`): Workbox `injectManifest`, precaches app shell, runtime caches metadata/covers/images/fonts
- **Privacy guard**: SW bypasses `/admin`, `/api/admin`, `/auth`, `?include_private` — never caches private data
- **SPA navigation fallback**: offline navigation returns precached `index.html`
- **PWA manifest** (`public/manifest.webmanifest`): `display: standalone`, theme `#A47148`, shortcuts to `/buku` and `/buku/offline`
- **`pwa-register.ts`**: auto-update + hourly update check via `registerPWA()`

**Worker API:**
- `GET /api/v1/books` — list books (with pagination, `?include_private=true` for admin)
- `POST /api/v1/books` — create book (admin)
- `GET /api/v1/books/:slug` — get book detail
- `PUT /api/v1/books/:slug` — update book (admin)
- `DELETE /api/v1/books/:slug` — delete book (admin)
- `GET /api/v1/books/:slug/pdf` — serve PDF (supports Range requests, Cache-Control, Last-Modified, Content-Length)
- `HEAD /api/v1/books/:slug/pdf` — probe PDF size/last-modified for offline cache validation
- `POST /api/v1/books/upload/cover` — upload cover to R2 (admin, multipart)
- `POST /api/v1/books/upload/pdf` — upload PDF to R2 (admin, multipart)

**Database (`books` table):**
Migrations: `0008_create_books.sql` (table) + `0009_add_book_metadata.sql` (metadata fields)

Columns: `id`, `slug` (unique), `title`, `coverKey`, `pdfKey`, `status` (`'published' | 'private'`), `pageCount`, `author`, `description`, `category`, `year`, `created_at`, `updated_at`

Index: `idx_books_slug`, `idx_books_status`, `idx_books_created`, `idx_books_category`
