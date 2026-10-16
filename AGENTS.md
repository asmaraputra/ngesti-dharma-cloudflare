# Dharma Sanctuary — Pura Ngesti Dharma

React frontend on Cloudflare Workers (Hono) + Tailwind CSS v3 + shadcn/ui + Zustand.

**Before architecture, schema, or design questions:** read `ARCHITECTURE.md`, `SCHEMA.md`, and `DESIGN.md` first — do not duplicate their content here.

**Binding rules → `RULES.md`.** This file lists commands and pointers; `RULES.md` is the authoritative rule source.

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

---

## Deep Reference (read on demand)

| Topic | Source |
|-------|--------|
| Folder structure, stack versions | `ARCHITECTURE.md` § Stack Overview, § Folder Structure |
| FE/BE data flow, auth, images | `ARCHITECTURE.md` § Frontend Data Flow … § Image URL Flow |
| Book reader engine, PWA/offline | `ARCHITECTURE.md` § Book Reader … § Offline Reading & PWA |
| D1 tables, R2 keys, migrations | `SCHEMA.md` |
| State management rules | `ARCHITECTURE.md` § State Management Rules |
| Admin workspace, filters, data scope | `ARCHITECTURE.md` § Admin workspace; `DESIGN.md` § Public pages, navigation, admin |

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

## External Services

| Service | Config Location | Notes |
|---------|----------------|-------|
| Cloudflare Workers | `wrangler.jsonc` (gitignored) | Binding: `DB`, `R2_IMAGES`, `AI`, `ASSETS`. **Must** set `assets.run_worker_first: true` so `/` gets SEO inject + security headers (raw Assets bypass otherwise). |
| Cloudflare R2 | Bucket: `ngestidharma-images` | Images + PDFs + book covers |
| Cloudflare D1 | DB name: `ngesti-dharma` (CLI), binding: `DB` (code) | SQLite database |
| Google reCAPTCHA v2 | Site key in `.env.local`, secret in `.dev.vars` | Test keys in dev, production keys in Cloudflare dashboard |
| Disqus | `VITE_DISQUS_SHORTNAME` in `.env.local` | [disqus.com/admin](https://disqus.com/admin) |
| Workers AI | Model: `@cf/meta/llama-3.1-8b-instruct-fp8` | Endpoint: `POST /api/v1/ai/summary`. Non-fp8 `llama-3.1-8b-instruct` deprecated 2026-05-30 (runtime error 5028) |

---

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
- **Deploy bundles the working tree, not `HEAD`**: `bun run build` reads files on disk, so deploying with uncommitted changes ships code the tagged commit does not contain, and Cloudflare history points at the wrong commit. Deploy scripts now check `git status --porcelain` and tag such versions `<sha>-dirty` plus print a warning. The tag is a label, not a guard: it still deploys. Commit first if you want the history traceable.
- **PowerShell native stderr**: keep `Invoke-Wrangler` at `ErrorActionPreference=Continue` and decide failure from `LASTEXITCODE`; Wrangler warnings otherwise become terminating `NativeCommandError` records before the exit code check.
- **Wrangler PATH gotcha**: Bun on Windows creates `.exe` shims, not `.cmd`; resolving only `.cmd` can select a stale global version. All deploy scripts run `node node_modules/wrangler/bin/wrangler.js` directly and require `bun install` first.
- **Deploy authentication**: all four scripts check credential availability/refresh before build and discard `auth token --json` stdout. Keep `CI=true` for deployment; re-authenticate with the project-local CLI outside CI when saved OAuth is unavailable, or set `CLOUDFLARE_API_TOKEN` for automation. Never use `--temporary` for the production account.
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

- Client reports via `src/lib/error-reporter/index.ts` → `POST /api/client-errors`
- Admin review: `/admin/errors` + `queryKeys.errorLogs` — detail in `ARCHITECTURE.md` § Error Tracking & Logging
