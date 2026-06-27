# Changelog

Semua perubahan signifikan pada proyek Pura Ngesti Dharma dicatat di file ini.

Format mengikuti [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
dan proyek ini mengikuti [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Planned — Admin audit (eksekusi sesi berikutnya)

**Branch:** `fix/admin-audit` dari `main` (setelah merge Fase 2 publik).

**Konteks:** Fase 2 publik selesai & disetujui. Admin sengaja di luar scope Fase 2 — dashboard produk, `stone-100` + shadcn default **bukan slop**; fokus bug, lokalisasi ID, dan inkonsistensi navigasi.

**Dial (sama):** VARIANCE 6 / MOTION 4 / DENSITY 5.

#### PR-1 — Bug & navigasi (prioritas tertinggi)

| File | Tindakan |
|------|----------|
| `src/pages/admin/AdminDashboardPage.tsx` | Kartu "Manajemen Artikel" (L83–88) hanya `<div>` — bungkus `<Link>` ke `/admin/dashboard` (scroll ke tabel) atau hapus kartu duplikat; samakan pola Galeri/Buku/Analitik |
| Semua halaman admin | "Back to Dashboard" → "Kembali ke Dashboard"; "Home" → "Beranda" (kecuali nav label publik DESIGN.md: Home/Blog/Gallery tetap di footer publik, admin boleh "Beranda") |

#### PR-2 — Lokalisasi Indonesia (batch)

| File | EN → ID |
|------|---------|
| `AdminLoginPage.tsx` | Judul, deskripsi, placeholder, toast, tombol Login; update `__tests__/AdminLoginPage.test.tsx` (assertion teks ID) |
| `AdminGalleryPage.tsx` | Judul, tombol, dialog, toast hapus/simpan |
| `AdminBooksPage.tsx` | "Library Management", nav EN |
| `AdminAnalyticsPage.tsx` | "Analytics Dashboard" → "Dasbor Analitik"; label chart "Draft" boleh tetap atau "Draf" |
| `AdminErrorsPage.tsx` | "Error Logs" → "Log Kesalahan"; "Refresh" → "Muat Ulang" |
| `ArticleEditorPage.tsx` | Badge "Published" → "Dipublikasikan" |
| `src/components/admin/ImageUploader.tsx`, `CompactImageUploader.tsx`, `GalleryEditorForm.tsx`, `ImageInserterDialog.tsx` | Toast & pesan validasi Zod → Indonesia |

#### PR-3 — Token ringan (opsional, low risk)

- `bg-stone-100` halaman admin → `bg-brand-background`
- `text-stone-*` → `text-brand-text` / `text-brand-text-muted`
- `hover:bg-stone-50` kartu dashboard → `hover:bg-brand-surface-muted`
- Pertimbangkan `<Container>` menggantikan padding manual (7 halaman admin)

#### PR-4 — MobilePreview on-brand

- `src/components/admin/MobilePreview.tsx`: `gray-*` → token brand; hapus eyebrow `uppercase tracking-wider`

#### Di luar scope

- Engine flipbook / toolbar reader canvas
- Refactor layout admin shared (`AdminLayout`) — nice-to-have, bukan blocker
- Redesign chart/analytics visual

#### Verifikasi wajib

```bash
bun lint && bun run build && bun run test -- --run
```

Perhatian: `AdminLoginPage.test.tsx` akan perlu update assertion setelah lokalisasi.

---

### Changed
- **`brand-deep` token**: `#4A0A0A` (maroon) → `#1f1712` (cokelat-arang) — selaras footer & panel gelap immersive; memperbarui `tailwind.config.js`, `DESIGN.md`, prose `pre` di ArticlePage.

### Changed — Design audit Fase 2 (Gallery, Buku, Offline)

- **GalleryPage**: wrapper galeri pakai `border-brand-accent/15` + `shadow-soft`; alt fallback Indonesia; error state `text-destructive`.
- **BooksPage**: hero selaras BlogPage (`bg-brand-deep`, `OptimizedImage`, tanpa pill eyebrow); konten pakai `<Container>`; `stone-*`/`bg-white` → token brand; hapus stagger delay per kartu; "Reset Filter" → "Hapus Filter".
- **OfflineBooksPage**: `<Container>`; kartu/empty state pakai `bg-brand-surface`; skeleton loading; hapus `totalLabel` mati.
- **StorageUsageBar**: track bar `bg-brand-surface-muted`.
- **ArticlePage**: hero image `border-brand-accent/15`; prose `pre` pakai `brand-deep`; komentar EN dihapus.
- **BookReaderPage chrome**: `bg-brand-deep`, teks `white/*`; **OfflineFirstTimeHint** + **SaveOfflineButton** compact selaras token.
- **Shared**: **ErrorFallback** + **RouteErrorBoundary** copy Indonesia; **FloatingScrollToTop** `brand-accent-hover`; **OptimizedImage** skeleton/error pakai brand; **SiteFooter** teks/hak cipta ID (gradient cokelat gelap asli dipertahankan, bukan `brand-deep`); **AuthorCard** "menit baca"; **RelatedArticles** + **LazyGoogleMap** token brand.

### Fixed
- **IDM / download manager intercept pada pembukaan buku**: User dengan ekstensi IDM sering gagal membuka reader karena popup download PDF mengganggu fetch in-page. Defense in depth:
  - **POST `/api/v1/books/:slug/read`** (jalur utama): wajib header `X-Dharma-Reader: 1`; response `application/octet-stream` + prefix envelope `NDHARMA\0` sebelum bytes PDF — IDM tidak bisa sniff magic `%PDF-`.
  - **GET `/read`**: selalu `application/octet-stream` (hapus fallback `application/pdf`); full body pakai envelope yang sama; Range request tetap tanpa envelope untuk offset byte-range.
  - **GET `/pdf`**: redirect 302 ke `/buku/:slug` — bookmark/link lama tidak lagi serve file PDF langsung.
  - **Client**: helper terpusat `src/lib/fetch-book-pdf.ts` + konstanta `shared/book-pdf.ts`; dipakai di `BookReaderPage`, `use-offline-book`, `SaveOfflineButton`, `use-offline-book-freshness`. `CleanFlipbookReader` wajib `pdfData` (hapus fallback `pdfUrl` ke pdf.js).
  - **UX**: pesan troubleshooting IDM di error state "Gagal memuat buku" (`BookReaderPage`).
  - **Tests**: `worker/__tests__/routes.test.ts`, `src/lib/__tests__/fetch-book-pdf.test.ts`, `shared/__tests__/book-pdf.test.ts`.
  - Mode `page-images` (hindari PDF untuk buku WebP-ready) — rencana branch terpisah.

### Added — CodeGraphContext MCP integration

- **MCP `codegraphcontext` di ZCode**: entry baru di `~/.zcode/v2/config.json` → `mcp.codegraphcontext` (type `local`, command `cgc mcp start`). Server sudah terverifikasi handshake JSON-RPC (`protocolVersion 2025-03-26`, list 25+ tools termasuk `find_code`, `analyze_code_relationships`, `find_dead_code`, `find_most_complex_functions`, `execute_cypher_query`).
- **Dokumentasi** di `ARCHITECTURE.md` § CodeGraphContext MCP: setup, ZCode entry, known gotchas (ladybugdb lock Error 33, perlunya restart ZCode setelah edit config).
- **Root-cause fix**: `cgc.exe` (PID 9988) + `python.exe` (PID 1892) stale dari sesi sebelumnya mengunci `ladybugdb` (Error 33). Kedua proses di-`Stop-Process -Force` agar `cgc mcp start` bisa inisialisasi DB.

### Added — Layer #12: Error Tracking & Logging

- **Persistensi `error_logs` (D1)**: `POST /api/client-errors` kini menulis ke tabel `error_logs` (sebelumnya hanya `console.error` meski migrasi `0003` sudah ada di production). Field `level` klien dipetakan ke `severity`; `errorBoundary` → `source: error-boundary`.
- **Server error capture**: `app.onError` Worker menyimpan unhandled server errors ke `error_logs` via `scheduleBackgroundTask()` + `executionCtx.waitUntil` (`source: server`).
- **Retensi otomatis**: `pruneErrorLogs()` — hapus entri >90 hari dan cap 1000 baris terbaru setelah setiap insert (background, tanpa cron).
- **Admin API** (auth required): `GET /api/v1/errors` (paginated + filter severity/search), `GET /api/v1/errors/summary`, `DELETE /api/v1/errors/:id`, `DELETE /api/v1/errors?olderThanDays=90`.
- **Admin UI**: halaman `/admin/errors` dengan summary cards, tabel expandable stack trace, purge log lama. Link dari dashboard admin.
- **Tests**: `worker/__tests__/errors.test.ts` — persistensi client error, validasi payload, auth gate, list paginated.
- **Docs**: `ARCHITECTURE.md` § Error Tracking & Logging — alur capture → D1 → admin review.

### Changed — Step 3: Targeted Evolution (Levers 1-4)

**Lever 1 — Typography / Heading Semantics**
- `AboutPage`: perbaiki `SectionHeading as="h1"` pada History section menjadi `as="h2"` — h1 sudah ada di hero, duplikasi melanggar semantik heading hierarchy.

**Lever 2 — Spacing Standardization (3-tier)**
- Standardisasi section padding ke 3 tier konsisten di semua halaman publik:
  - Hero/featured: `py-20 md:py-32`
  - Standard section: `py-16 md:py-24`
  - Compact/article: `py-12 md:py-16`
- File yang diubah: `HomePage.tsx` (4 sections), `AboutPage.tsx` (hero + 3 sections), `GalleryPage.tsx` (wrapper), `ArticlePage.tsx` (wrapper).

**Lever 3 — Color Recalibration**
- `AboutPage`: ganti semua `text-gray-700` → `text-brand-text-muted` di Visi/Misi/Nilai-Nilai cards — semua body text kini konsisten pakai brand token. *(Re-applied — edit sebelumnya tidak persist.)*
- `SiteFooter`: perbaiki Google Maps URL yang broken (placeholder `YqKqH9JvJvVzJvJv7` → `1EJ7Ut9sCFP8bN2YA` yang sudah dipakai di HomePage).

**Lever 4 — Motion Layer (scroll-reveal)**
- `GalleryPage`: tambah `fadeUp` + `entranceTransition` `whileInView` pada gallery container (sebelumnya tidak ada scroll-reveal).
- `ArticlePage`: perbaiki entrance animation dari `opacity 0→1 (700ms)` ke `fadeUp` `y:20→0 opacity 0→1 (600ms easeOut)` — konsisten dengan global `entranceTransition`.
- `BooksPage` & `AboutPage`: sudah memiliki `fadeUp` per-card; tidak ada perubahan diperlukan.
- `BlogPage`: sudah pakai `staggerContainer/staggerItem`; tidak ada perubahan diperlukan.

### Fixed — Reader: landscape flip, inline zoom pan, hi-res zoom overlay

- **Landscape fullscreen flip** (`FlipbookZoomView`): pada buku landscape (orientasi horizontal) di mode Layar Penuh, tombol navigasi, swipe gesture, dan keyboard arrow tidak bisa kembali ke halaman sebelumnya. Akar masalah: `flipPrev()`/`flipNext()` adalah animasi corner-drag react-pageflip yang gagal di mode single-page landscape. Diganti dengan `turnToPage(currentPage ± step)` di semua jalur navigasi (toolbar, swipe, keyboard) — sama persis dengan pola yang sudah benar di `CleanFlipbookReader`. `navPrev`/`navNext` dideklarasikan sebelum pointer event handlers untuk menghindari TDZ crash. `atEnd` di ZoomView kini disable Next satu spread lebih awal di two-page mode (konsisten dengan `FlipbookNormalView`).
- **Inline zoom drag-to-pan** (`FlipbookNormalView`): buku terpotong di atas/kiri saat inline zoom karena stage `overflow: auto` + flexbox centering — overflow ke atas/kiri tidak terjangkau. Solusi: ganti ke CSS `transform: scale()` pada wrapper element + drag-to-pan pointer handlers dengan imperative DOM write (zero React state churn per pointermove). `inlineScale` dihapus dari `HTMLFlipBook` key sehingga zoom tidak trigger remount.
- **Hi-res zoom overlay** (`CleanFlipbookReader` + `FlipbookZoomView`): halaman blur saat diperbesar di Layar Penuh karena overlay memakai bitmap 1500/2600px yang di-CSS-upscale. Sekarang ketika zoom > 1.3×, halaman yang terlihat di-re-rasterisasi di 3000px via `requestHiRes()` dengan cache blob terpisah (`hiResBlobUrlsRef`) sehingga tidak mengganggu flipbook normal. Blob hi-res direvoke saat overlay ditutup.
- **`MobilePageReader` missing dep**: `revealToolbar` ditambahkan ke dep array `resetPage` effect.
- **error-reporter**: tambah `isVendorVersionNagMessage()` untuk menyaring pesan version nag dari library pihak ketiga agar tidak masuk error reporting.

### Fixed — Reader: TDZ crash, zoom gesture, toolbar layout

Hasil audit buku offline menemukan 1 bug critical (sudah diperbaiki) + 3 bug UX di komponen reader. Semua diperbaiki dan terverifikasi via Playwright.

- **Critical — TDZ violation di `CleanFlipbookReader`**: `isMobileViewport` direferensikan di `useEffect` dependency array (line 643) sebelum deklarasinya (line 760). React eval dependency array saat render → `ReferenceError: Cannot access 'isMobileViewport' before initialization`. Memblokir **semua** pembacaan buku (online & offline). Diperbaiki dengan memindahkan deklarasi ke line 593.
- **Fullscreen toolbar split 2 baris** (`FlipbookZoomView`): toolbar "Layar penuh" terbelah — zoom controls di baris 1, page nav + save offline di baris 2. Digabung menjadi 1 baris (`flex items-center gap-0.5`).
- **Mobile toolbar terlalu mengganggu** (`MobilePageReader`): toolbar bawah selalu tampil dan menutupi area baca. Sekarang auto-hide setelah 3 detik idle, tap untuk toggle. Tidak auto-hide saat sedang zoom-in.
- **Swipe gesture tidak disabled saat zoom in** (`FlipbookNormalView`): `react-pageflip` tetap menerima swipe/flip saat inline zoom > 1×, mencegah panning. Diperbaiki dengan `pointer-events: none` pada book wrapper + `overflow: auto` pada stage container. Scaling diubah dari `transform: scale()` ke width/height real agar scrollbar muncul di semua arah.

### Added — Audit buku offline

- **Dokumen temuan audit**: `docs/offline-books-findings.md` — 13 temuan (1 critical FIXED, 3 high, 5 medium, 4 low) dengan file/line reference, saran fix, dan prioritas pengerjaan.
- **Laporan audit lengkap**: `docs/superpowers/specs/offline-books-audit-report.md` (749 baris) — code review 7 layer + 9 functional test via Playwright (semua PASS).
- **Spesifikasi audit**: `docs/superpowers/specs/offline-books-audit-spec.md` (344 baris).

### Changed — Frontend Redesign: Cultural Maximalist

Redesign visual menyeluruh (8 batch + iterasi hero) untuk arah estetika *cultural maximalist* Bali/Hindu.

#### Batch 1 — Fondasi struktural
- **Token warna kultural baru** di `tailwind.config.js`: `brand-ink` (`#780000`), `brand-saffron` (`#C26A1B`), `brand-deep` (`#4A0A0A`).
- **Komponen `<Container>`** (`src/components/Container.tsx`): satu sumber kebenaran untuk gutter responsif halaman, menggantikan 14 string padding manual tersebar di halaman publik.
- **`RootLayout`** kini memiliki `SiteHeader`, `SiteFooter`, dan skip-link (sebelumnya diduplikasi per halaman). Render dikondisikan: di-exclude pada `/admin` (punya sidebar sendiri) dan `/buku/:slug` (immersive reader).
- `BooksPage` & `OfflineBooksPage` mendapat `id="main-content"` yang sebelumnya tidak ada (target skip-link).

#### Batch 2 — Tipografi
- **Body font**: Inter → **Lora** (serif kontemporer, nuansa editorial).
- **Display/heading font**: Playfair Display → **Cormorant Garamond** (high-contrast klasik, manuskrip Bali).
- Diperbarui di: `tailwind.config.js`, `index.html` (Google Fonts URL + inline `<style>`), `index.css`, `ArticlePage` prose styles, dan `MobilePreview`.

#### Batch 3 — Hero homepage
- Hapus dua blur-orb dekoratif (`blur-3xl`) yang bersaing dengan foto.
- Panel hero: `bg-black/22 backdrop-blur-sm` glass generik → `bg-brand-deep/85` solid dengan `border-l-4 border-l-brand-saffron`.
- Hapus scroll-mouse indicator.

#### Batch 4 — Card system
- Ganti kombinasi `border-stone-200 bg-white shadow-sm` generik → `border-brand-accent/15 bg-brand-surface` konsisten di seluruh card publik (HomePage artikel, gallery tiles, BlogPage featured & grid, EventCard, RelatedArticles, ArticleSidebar).
- `EventCard` date badge: `bg-brand-accent` → `bg-brand-deep` + `border-l-2 border-l-brand-saffron`.
- BlogPage featured article: tambah `border-l-4 border-l-brand-saffron`.

#### Batch 5 — Ornamen Padma & eyebrow kultural
- **`SectionHeading`**: underline dot generik → `PadmaOrnament` inline SVG 8-petal lotus, warna `brand-saffron`.
- **`OrnamentalDivider`**: diperkuat ke 32×32 viewBox, tambah inner diamond ring + centre circle untuk layering mandala. `brand-accent` → `brand-saffron`.
- Category pills di BlogPage & RelatedArticles: badge solid → outline `border-brand-saffron/40 text-brand-saffron`.

#### Batch 6 — Konsistensi token warna
- Hapus semua `text-gray-*` / `text-stone-*` di komponen publik, diganti token brand (`text-brand-text-muted`, `text-brand-text`).
- `ArticlePage` prose inline hex → `var(--color-brand-*, #fallback)` untuk mendukung perubahan tema di masa depan.
- `HinduCalendarWidget`: amber/orange gradient → `brand-surface`; `border-amber-200` → `border-brand-saffron/30`.
- `ArticleNavigation` & `SocialShare`: `gray-200/gray-50` → `brand-accent/20 / brand-surface-muted`.

#### Batch 7 — Motion terpusat
- **`src/lib/motion.ts`** (baru): ekspor `fadeUp`, `fadeDown`, `entranceTransition`, `staggerContainer`, `staggerItem`. Satu definisi, semua halaman sinkron.
- Hapus 5 definisi `fadeInProps`/`containerVariants` lokal yang tersebar di `HomePage`, `BlogPage`, `AboutPage`, `GalleryPage`, `UpcomingEventsSection`, `BooksPage`.

#### Batch 8 — Cleanup & polish
- Hapus `gradient-rainbow` (purple/pink noise) dan `gradient-mesh` (multi-stop radial) dari `tailwind.config.js` — tidak dipakai setelah redesign.
- `ErrorFallback`: `bg-gradient-rainbow opacity-5` → `bg-brand-accent/5`.
- GalleryPage & HomePage gallery section: gradient dekoratif → solid `bg-brand-background`.

#### Hero panel — iterasi lanjutan
- Panel dipindah ke **pojok kiri atas** (`items-start`).
- Frosted glass tipis: `bg-black/35 backdrop-blur-sm` + `border-l-4 border-l-brand-saffron`.
- Ukuran compact: `max-w-360px` (sm: `400px`), heading `md:text-4xl`.
- Gradient vignette disesuaikan: berat di atas-kiri, foto pura terbuka penuh di kanan & bawah.
- Teks deskripsi dengan line break eksplisit untuk kontrol tipografi.

---

### Performance
- **Lighthouse score: 63 → 91** (desktop). Serangkaian 7 perbaikan terpisah menaikkan skor dari 63 ke 91 dalam satu sesi:
  1. **Hapus `pdfjs-dist` dari `manualChunks`** (`vite.config.ts`): `rolldown` sebelumnya menempatkan helper preload Vite di chunk `vendor-pdf`, sehingga semua 14 halaman lazy bergantung pada `vendor-pdf` dan memuat 429 KB pdfjs di halaman mana pun. Sekarang `pdfjs-dist` di-split secara alami oleh rolldown dan hanya dimuat di rute BookReader.
  2. **Inline critical CSS + non-blocking stylesheet** (`index.html`, `vite.config.ts`): Tailwind reset, CSS custom properties `:root` (shadcn/ui), dan brand body styles di-inline ke `<style>` di `<head>`. Plugin `non-blocking-css` mengubah `<link rel="stylesheet">` hasil Vite menjadi `media="print" onload="this.media='all'"` + `<noscript>` fallback. Menghilangkan render-blocking CSS ~358ms.
  3. **CDN transform untuk icon site** (`SiteHeader.tsx`, `SiteFooter.tsx`): URL `Icon-Site-Gold.png` dialihkan melalui `cdn-cgi/image/w=56,h=56,q=85,f=auto,fit=contain/...` untuk melayani WebP/AVIF berukuran kecil.
  4. **`LazyGoogleMap` facade** (`src/components/LazyGoogleMap.tsx`, `HomePage.tsx`): Google Maps iframe ditunda sampai user klik tombol "Tampilkan Peta". Sebelumnya 433 KB script Maps dimuat saat halaman terbuka dan terus memuat tile sampai 4 detik, mendegradasi Speed Index.
  5. **Hapus 500ms delay `contentQueriesEnabled`** (`HomePage.tsx`): Query gallery dan artikel sekarang diaktifkan langsung saat mount, bukan menunggu `window.load` + 500ms.
  6. **Tambah route `/articles/*` di worker** (`worker/index.ts`, `public/_headers`): Gambar thumbnail artikel tersimpan di R2 dengan key prefix `articles/`, tapi worker tidak punya handler untuk path itu. Request jatuh ke SPA fallback yang mengembalikan HTML — `OptimizedImage` menerima HTML, memicu error fallback, dan membuat 2–3 request untuk setiap thumbnail. Menambah handler `/articles/*` (sama dengan pola `/uploads/*` dan `/body/*`) menghilangkan double-load sepenuhnya. LCP turun dari 1.9s → 1.4s.
  7. **Naikkan cache TTL gallery dan articles API** (`worker/routes/gallery.ts`, `worker/routes/articles.ts`): Gallery random `max-age=30s → 300s`, article list `max-age=60s → 300s`. Edge cache Cloudflare kini menyimpan hasil selama 5 menit, memotong latency D1 ~685ms menjadi hampir nol untuk repeat/edge-cached request.

- **Image loading: 4h → 1y edge cache + remove double-download**. Investigasi gambar lambat di semua halaman menemukan 4 bug compounding:
  1. R2 custom domain (`img.ngesti-dharma.com`) tidak punya `Cache-Control` header → `cf-cache-status: DYNAMIC` → setiap variant `cdn-cgi/image/...` cold-fetch origin (~1.4s TTFB di Singapore).
  2. Transform output inherit cache pendek (`max-age=14400`, 4 jam) dari origin yang DYNAMIC.
  3. `<link rel="preload">` di `index.html` fetch WebP 218KB dari `img.ngesti-dharma.com`, tapi `OptimizedImage` di HomePage render AVIF 82KB dari `cdn-cgi/image/...` URL yang berbeda → browser download dua file untuk satu hero, preload sia-sia.
  4. `srcSet` 6 ukuran × fit/quality kombinasi → visitor pertama yang trigger ukuran tertentu menanggung ~1.4s cold transform.
- **Fix**:
  - `src/lib/image-transform.ts`: `normalizeImageUrl` rewrite legacy `https://img.ngesti-dharma.com/{body,uploads,articles}/...` → `https://ngesti-dharma.com/...` di sisi render. Transform sekarang inherit `Cache-Control: public, max-age=31536000, immutable` dari worker (4 jam → 1 tahun).
  - `worker/index.ts`: tambah route `/articles/*` (sebelumnya hanya `/body/*` dan `/uploads/*`). Refactor 3 handler ke helper `serveR2Asset` dengan `Cache-Control` + `CDN-Cache-Control` 1 tahun.
  - `wrangler.jsonc`: `run_worker_first` tambah `/articles/*`.
  - `index.html`: preload sekarang match URL transform yang HomePage render (`cdn-cgi/image/w=1280,q=80,f=auto,fit=cover/...`) plus `imagesrcset` 640/1024/1920 + `imagesizes="100vw"`. Tidak ada lagi double-download.
  - `preconnect` switch `img.ngesti-dharma.com` → `ngesti-dharma.com`.
- **Catatan**: URL gambar di D1 (`articles.imageUrl`, `gallery.src`) tetap pakai legacy host — tidak perlu migrasi karena rewrite di sisi render. Cache Rule di Cloudflare dashboard untuk `img.ngesti-dharma.com/*` masih berguna sebagai defense untuk path R2 yang tidak lewat worker (`gallery/`, `books/covers/`).

### Accessibility (A11y Batch 1 — Foundation & Landmarks)

Resolves 7 findings: A11Y-C2, C3, C4, C5, H6, H8, M13.

- **Global skip-link & `<main>` landmark** di `RootLayout.tsx` — semua route otomatis mendapat bypass-block dan landmark tanpa duplikasi per-page. WCAG 2.4.1 (Bypass Blocks) + 1.3.1 (Info & Relationships).
- **Hapus duplikat `<main>` & skip-link** dari 7 page (HomePage, BlogPage, ArticlePage, GalleryPage, AboutPage, BooksPage, OfflineBooksPage). Padding/margin dipindah ke `<div>` wrapper.
- **ThemeToggle**: ganti emoji → lucide `Sun`/`Moon` icon, tambah `aria-label` dinamis (label aksi) + `aria-pressed`. WCAG 4.1.2 (Name, Role, Value).
- **SiteHeader mobile menu**: tambah `aria-controls="mobile-nav"` + `id="mobile-nav"` pada SheetContent. WCAG 4.1.2.
- **`<noscript>` fallback** di `index.html` — pesan Bahasa Indonesia untuk pengguna tanpa JavaScript.
- **Hapus dead code**: `app-sidebar.tsx`, `AppLayout.tsx`, `ui/sidebar.tsx` (881 baris, tidak dipakai di route mana pun). Menghilangkan dummy `href="#"` links dan unlabeled search input.

### Added
- **`db:pull` script** (`scripts/db-pull.mjs` + `bun run db:pull`): sinkronisasi production → lokal (arah kebalikan dari `db:export`/`db:import`). Menarik baris D1 (`books`) via `INSERT OR REPLACE` + objek R2 (cover & PDF) production → lokal dengan `content-type` benar. Opsional `--with-pages` untuk ikut salin page-images. `--dry-run` menampilkan rencana tanpa menulis. Lintas-platform (cmd.exe/POSIX sh auto-quoting), resolve npm-global `wrangler.cmd` di Windows untuk menghindari shim Bun lama. Lihat [Sinkronisasi Data di AGENTS.md](./AGENTS.md#sinkronisasi-data-production--lokal).
- **Landscape PDF reader fix** (`src/components/books/CleanFlipbookReader.tsx`): teks buram pada halaman landscape di-resolution dengan mengganttkan `RENDER_SCALE` tetap 1.8× menjadi target device-pixel berdasarkan orientasi (`PORTRAIT_TARGET_PX=1500`, `LANDSCAPE_TARGET_PX=2600`). Skala dihitung per halaman dari viewport asli (`min(target/lebar, MAX_PIXEL_WIDTH/lebar, MAX_RENDER_SCALE)`), jadi buku campuran orientasi pun diraster dengan benar. Pengaman memori: `MAX_RENDER_SCALE=3`, `MAX_PIXEL_WIDTH=3000`. Layout single-page (landscape) dan alur render PDF lainnya tidak berubah.
- **Judul Foto di Gallery Lightbox**: Caption plugin dari `yet-another-react-lightbox` menampilkan judul foto di bawah gambar saat lightbox dibuka. Toggle Cc untuk show/hide. Tersedia di halaman Galeri (`GalleryPage`) dan section Galeri Beranda (`HomePage`).
  - Migration `0011_add_gallery_title.sql`: kolom `title TEXT DEFAULT ''` di tabel `gallery_images`.
  - Admin form: field "Judul Foto (opsional)" di `GalleryEditorForm`, tampil juga di kartu admin gallery.
  - Worker API: handle `title` di POST/PUT gallery routes.
  - `ZoomLightbox` & `HomeLightbox`: tambah plugin `Captions` + import CSS.
  - `GalleryImage` type: field `title?: string`.
- **Related Articles & Books endpoints**: `GET /api/v1/articles/:slug/related` dan `GET /api/v1/books/:slug/related` (default `limit=4`, max `12`). Single-query SQL pakai `CASE WHEN category = ? THEN 0 ELSE 1 END` untuk prioritaskan match kategori, fallback ke artikel/buku terbaru saat sumber tidak punya kategori. Cache `public, max-age=300, stale-while-revalidate=600`.
- **`RelatedArticles` component**: Card grid 4-kolom (responsif 1/2/4) di akhir halaman artikel, di antara `ArticleNavigation` dan `CommentSection`. Menampilkan kategori badge, judul, tanggal, dan link "Baca Selengkapnya". Skeleton state saat loading.
- **`RelatedBooks` component**: Sudah siap (grid 2-3-4 kolom dengan cover + judul + author). Belum di-mount di `BookReaderPage` karena reader pakai layout immersive `h-dvh overflow-hidden` — perlu desain placement terpisah (misal: end-of-book overlay saat `progress >= 100` atau halaman detail buku terpisah). API & komponen siap dipakai saat tempat tampil disepakati.

### Tests
- 4 test baru di `routes.test.ts`:
  - Related articles: ranking by category match, exclude diri sendiri, exclude draft.
  - Related articles: 404 saat slug sumber tidak ada.
  - Related books: ranking by category match, exclude private books.
  - Related books: 404 saat slug sumber tidak ada / private.
- Total: 54 passed (sebelumnya 50), 2 skipped.

### Fixed
- **FlipbookZoomView: rewrite zoom/pan/gesture engine** (`src/components/books/FlipbookZoomView.tsx`). Root cause UI shift di 120% zoom: `transform: scale()` animasi 200ms tapi `margin` compensation loncat instant → tiga hal berjalan di clock berbeda. Solusi: ganti scroll-container + margin hack dengan single GPU-composited `translate3d(tx,ty,0) scale(s)` pada wrapper element — tidak ada timing mismatch, tidak ada layout-thrashing.
  - **Pinch-to-zoom**: dua jari, focal point tetap di tengah kedua jari, scale 1×–3× continuous dengan snap ke step terdekat saat lepas.
  - **Drag-to-pan**: satu jari saat scale > 1, rAF-coalesced (tulis `element.style.transform` langsung, bukan React state per frame), pan di-clamp agar buku tidak keluar stage.
  - **Swipe-to-flip**: satu jari saat scale = 1, threshold 50px horizontal + harus lebih besar dari displacement vertikal × 1.4. Flip via `flipBookRef.pageFlip().flipNext/Prev()` — menghindari konflik dengan `useMouseEvents={false}` di react-pageflip yang sebelumnya mematikan touch handler.
  - **Double-tap**: toggle 1× ↔ 2× via `onTouchEnd` handler (bukan `dblclick` — tidak reliable di touch), focal point di posisi tap.
  - **Toolbar 2 baris di mobile**: Row 1 (zoom controls + close), Row 2 (page nav + extra slot). Sebelumnya single row overflow sampai x=445px pada viewport 390px — semua button sekarang dalam batas layar.
  - **Ctrl+wheel zoom**: zoom toward cursor position di desktop.
  - **Keyboard shortcuts**: Arrow keys flip, +/- zoom, 0 reset, Escape keluar overlay.

### Chores
- `chore: format-only cleanup + untrack tsbuildinfo` — Biome whitespace formatting di `worker/index.ts` dan `validation.test.ts`, untrack `tsconfig.tsbuildinfo` (build artifact).

### Mobile Responsive Audit & Polish

Audit menyeluruh untuk pengalaman mobile (70%+ trafik datang dari mobile). 12 file diubah.

#### Kritis
- **`ArticlePage` → `ArticleSidebar.tsx`**: Ekstrak sidebar ke komponen terpisah dan render inline di mobile/tablet. Sebelumnya `hidden lg:block` — 70% pengunjung mobile kehilangan related content, author card, dan navigasi artikel.
- **`AuthorCard`**: Flex-wrap pada meta info, hide reading time di `<sm`, truncate nama author yang panjang.
- **`ArticleNavigation`**: Hide thumbnail navigasi di mobile (ruang sempit), label diterjemahkan ke Bahasa Indonesia.
- **`AboutPage` hero**: Typography ladder halus, padding mobile dikurangi.
- **`HomePage` hero**: Fix lompatan `text-4xl → text-6xl` di typography ladder.

#### Warning
- **`HomePage` scroll indicator**: Hidden di `<sm` karena overlap CTA button.
- **`BlogPage`**: Hapus `lg:whitespace-nowrap`, hero `min-h` distandarkan.
- **`OfflineBooksPage`**: Thumbnail 80px → 56px di mobile + `min-w-0` untuk truncation.
- **`BookReaderPage`**: Page count badge muncul di `md+` (sebelumnya `sm+`).
- **`FlipbookNormalView`**: Zoom buttons hidden di mobile (redundant dengan overlay).

#### Polish
- **`index.css`**: Hapus `min-width: 44px` global (sebelumnya stretch icon button 32px).
- **`OptimizedImage`**: Lazy timeout 5s → 8s untuk koneksi 3G mobile.

### FlipbookZoomView (Belum di-commit)

- **Crisp zoom rendering**: Pisah skala zoom jadi `physicalScale` (layout asli membesar — `HTMLFlipBook` render gambar di resolusi native, tanpa blur) dan `cssScale` (CSS transform murah). Level 3× sengaja dibiarkan pakai CSS scale karena biaya layout terlalu besar. `key` dan `width/height` flipbook ikut `physicalScale` untuk trigger remount yang benar.
- **Fixed overlay positioning**: Diubah dari `absolute inset-0 z-30` menjadi `fixed inset-0 z-50` — overlay layar penuh sekarang benar-benar menempel ke viewport.

### Mobile Single-Page Reader

Pengganti `react-pageflip` untuk viewport mobile (< 768px) — pengalaman sentuh yang stabil dengan pinch-zoom + drag-pan + tombol navigasi.

#### Added
- **`MobilePageReader` component**: Reader satu halaman dengan gesture native mobile. Render satu `<img>` dari `pageImages[currentPage]` dengan spinner saat loading. Navigasi hanya via tombol Prev/Next + scrubber (bukan swipe). Zoom/pan reset otomatis saat ganti halaman.
- **Pinch-zoom**: Gesture dua jari untuk zoom in/out. Range 1× sampai 3×. Focal point tetap di bawah jari (pakai `adjustPanForScale`). Pan otomatis di-clamp supaya konten tidak keluar layar.
- **Double-tap to zoom**: Dua tap cepat (< 300ms, < 24px apart) toggle 2.5× ↔ 1×. Reset pan ke `{0,0}` saat kembali ke 1×.
- **Drag-pan**: Satu jari drag hanya aktif saat `scale > 1`. Pan dibatasi oleh `clampPan` supaya tidak ada empty space di luar konten.
- **Gesture math module** (`mobile-gesture.ts`): Pure functions untuk `clampScale`, `pinchDistance`, `midpoint`, `clampPan`, `nextDoubleTapScale`, `adjustPanForScale`. Unit-tested dengan Vitest (11 tests passed).
- **Engine switch di `CleanFlipbookReader`**: Otomatis pilih engine berdasarkan `containerSize.width < 768`. Mobile pakai `MobilePageReader`, desktop tetap `FlipbookNormalView` (flipbook dua halaman).

#### Removed
- **Dead `.book-flip` CSS**: Hapus block `touch-action` di `src/index.css` (baris ~216-230). Tidak ada komponen yang pakai class `.book-flip` lagi.

#### Technical Details
- **Pointer events**: Pakai `Map<pointerId,Point>` untuk track multi-touch. `touch-action: none` di container untuk disable browser gesture.
- **Transform**: `translate(panX,panY) scale(scale)` dengan `transform-origin: center`. Tidak ada transition saat gesture aktif, short ease saat double-tap / button reset.
- **Props interface**: `pageImages`, `numPages`, `currentPage`, `onFlipPrev`, `onFlipNext`, `onJumpToPage`, `extraToolbarSlot`.
- **Toolbar**: Reuse styling dari `FlipbookNormalView` — Prev/Next buttons (disabled di batas), page label, scrubber, zoom Out/In/Reset buttons visible di mobile.
- **Navigation callbacks**: `goPrev`, `goNext`, `goTo` di `CleanFlipbookReader` langsung `setCurrentPage` (bukan `flipBookRef.current?.pageFlip()` yang hanya ada di desktop).

---

## [0.8.1] - 2026-05-24

### Security

Audit keamanan menyeluruh + remediasi 13 temuan (lihat git log untuk dua commit `fix(security):` di tag ini).

#### Critical & High
- **`.env.local` cleanup**: Hapus `VITE_RECAPTCHA_SECRET_KEY` — prefix `VITE_*` membuat Vite membundle nilai ke browser. Belum bocor di build aktif (tidak diakses dari kode), tapi jadi landmine untuk edit berikutnya. Verifikasi: hash secret tidak ada di `dist/`. **Operator wajib rotasi keypair reCAPTCHA** karena key pernah berada di file dengan prefix bundle-able.
- **Hapus endpoint debug `/api/admin/login2`**: Sisa endpoint test (`c.text('hello from index')`) di `worker/index.ts` yang publik tanpa auth.
- **Hapus `console.log('HIT /admin/login !')`**: Log production noise pada setiap percobaan login.
- **CORS `null` → `undefined`**: Hono `cors()` callback mengembalikan `null` untuk origin yang ditolak akan memancarkan header `Access-Control-Allow-Origin: null` — sandboxed iframe / `file://` origin bisa match. Diganti `undefined` (tidak set header).
- **CSRF defense-in-depth di `requireAuth`**: Selain `SameSite=Strict` cookie, mutating requests (POST/PUT/PATCH/DELETE) sekarang harus membawa `Origin` atau `Referer` yang hostname-nya cocok dengan allowlist (`ngesti-dharma.com`, `localhost`, `127.0.0.1`).
- **Drop `X-Forwarded-For` fallback di rate-limit IP key** (`auth.ts`, `analytics.ts`, `ai.ts`): header itu user-controllable di Cloudflare edge, attacker bisa bypass per-IP rate-limit dengan rotasi value. Hanya `CF-Connecting-IP` yang dipakai.
- **`checkRateLimit` parameterkan `failMode`**: `'closed'` (default) untuk login (gagal D1 = block, anti brute-force), `'open'` untuk AI summary & analytics (gagal D1 ≠ outage user-facing).
- **`isValidUrl(url, host?)`**: localhost / 127.0.0.1 trusted hanya saat Host header juga localhost — production menolak URL ke alamat dev (defense-in-depth vs SSRF). Hostname matching exact (anti substring spoof seperti `evil-localhost.com`).
- **Cookie `isLocal` exact-match hostname**: ganti `Host?.includes('localhost')` (substring, bisa cocok `evil-localhost.com`) jadi parse URL + hostname `===` check.
- **Rate-limit + size cap pada `POST /api/client-errors`**: 30 reports / menit / IP, field di-truncate ke 4000 char. Mencegah log-flood DoS pada endpoint publik tanpa auth.
- **Magic-byte verification pada upload**: `detectMimeFromBytes()` + `verifyImageMagicBytes()` di `worker/core-utils.ts` baca 16 byte pertama, verifikasi format (JPEG/PNG/GIF/WebP/AVIF/PDF) dan bandingkan exact dengan claim `file.type`. HEIC/HEIF intentional rejected. Diterapkan ke `/upload/image`, `/books/upload/cover`, `/books/upload/pdf`, `/books/upload/page-image`. Defends terhadap Content-Type spoofing dalam multipart upload.
- **CSP tightening**:
  - `/api/*` JSON responses: drop `'unsafe-inline'`, sekarang `default-src 'none'` + per-directive `'none'` (defense-in-depth, JSON tidak dieksekusi).
  - HTML pages (SPA fallback): CSP baru di-deliver via wrapper `applyHtmlSecurityHeaders()`. **Mode REPORT-ONLY** — violation log di console browser tanpa block. Whitelist Disqus, reCAPTCHA, TinyMCE, Google Fonts. Inline `<script>` di `index.html` di-hash (`sha256-r5zd7d…` untuk error beacon, `sha256-MhtPZ…` untuk `onload="this.media='all'"` font-swap), pakai `'unsafe-hashes'` supaya inline event handler diterima tanpa `'unsafe-inline'`. **Setelah QA admin (TinyMCE) + article page (Disqus) + login (reCAPTCHA)**, swap header name `Content-Security-Policy-Report-Only` → `Content-Security-Policy` untuk enforce.

#### Medium / Low
- **`wrangler.jsonc` updates** (gitignored, perlu apply manual saat deploy):
  - `compatibility_date: "2026-05-20"` (sebelumnya `2024-11-12`).
  - `compatibility_flags: ["nodejs_compat"]`.
  - `observability: { enabled: true, head_sampling_rate: 1 }`.
- **Article `category` column bug**: `INSERT INTO articles` sebelumnya tidak menyertakan kolom `category` — semua artikel baru `category = NULL`. Sekarang INSERT 10 kolom (slug, title, author, date, imageUrl, excerpt, content, status, category) + sanitize via `sanitizeString`. PUT juga mendukung `category` field.
- **`categories.ts` delete-guard logic fix**: Query `SELECT FROM articles WHERE category = ?` membandingkan ID UUID vs nilai `category` yang sebenarnya nama (string). Guard tidak pernah trigger. Sekarang resolve nama dari ID dulu, lalu cek pemakaian by name.

#### Tests
- 13 test baru untuk `detectMimeFromBytes` + `verifyImageMagicBytes` (PDF, JPEG, PNG, WebP, GIF, AVIF accept; HEIC, ZIP, content-type spoofing, type-not-allowed reject).
- 2 test `isValidUrl` di-update untuk new `(url, host?)` signature: localhost rejected without dev host, hostile lookalike (`evil-localhost.com`) rejected.
- 1 test book DELETE Origin header (CSRF guard).
- Total: 50 passed (sebelumnya 37), 2 skipped.

#### Action items operator
1. Rotasi reCAPTCHA keypair di Google Admin Console (key lama pernah berada di `.env.local` dengan prefix `VITE_*`).
2. Apply `wrangler.jsonc` updates manual saat deploy (file gitignored).
3. Set Cloudflare Worker secrets production: `wrangler secret put SESSION_SECRET ADMIN_PASSWORD RECAPTCHA_SECRET_KEY`.
4. Pasca-deploy: monitor browser console untuk CSP violation. Setelah confirm 0 violation di admin/article/login flows, switch CSP HTML dari report-only ke enforce.

---

## [0.8.0] - 2026-05-23

### Added
- **Tombol Simpan Offline langsung di kartu BooksPage**: User tidak perlu lagi buka reader untuk menyimpan buku. Tombol compact muncul di pojok kanan-bawah cover setiap kartu. Klik buka dialog konfirmasi (probe ukuran via HEAD) tanpa navigasi ke reader. Reuse `SaveOfflineButton` dengan prop baru `hideWhenCached` supaya tidak duplikasi UI saat sudah cached (badge `OfflineIndicator` sudah cukup).
- **Notifikasi versi baru untuk buku yang sudah cached**: Saat user buka buku offline, freshness check otomatis bandingkan cached `Last-Modified` vs server. Kalau server lebih baru (toleransi drift 5 detik), banner amber `role="status"` muncul di atas reader: "Versi baru tersedia. Perbarui untuk mendapatkan revisi terbaru." Tap **Perbarui** trigger re-download — IDB record di-overwrite, banner unmount via BroadcastChannel `'saved'`. Tombol dismiss "Tutup notifikasi" untuk hide selama session.
- **Visualisasi penggunaan storage di OfflineBooksPage**: Ganti label teks dengan progress bar visual (`role="progressbar"` + `aria-valuenow` + `aria-label`). Warna shift hijau → kuning → merah saat user mendekati quota browser (threshold 70% / 90%). Card storage tampilkan: total used vs quota, persen terpakai, sisa ruang, jumlah buku, dan ukuran buku-buku ini. Fallback ke teks plain saat `navigator.storage.estimate()` tidak tersedia (Firefox private mode, browser lama).
- **Tombol "Hapus N terlama"**: Saat user punya ≥3 buku tersimpan, muncul tombol di card storage untuk hapus N buku paling lama tidak dibaca (N = ⌈books / 3⌉, sorted by `lastReadAt` ascending). AlertDialog konfirmasi tampilkan judul-judul yang akan kena evict + ukuran masing-masing supaya user tahu persis yang dihapus. Helper `deleteOldestBooks(n)` di `lib/offline-books.ts` execute single transaction + broadcast per slug.

### Changed
- **Untrack agent tooling artifacts dari git**: Folder `.pi/`, `.pi-lens/`, `.kiro/` (skill packs, lens caches, orchestrator config) di-untrack dari index dan ditambah ke `.gitignore`. Sebelumnya churn diff tiap session + bloat repo dengan ~953 file dokumentasi internal yang bukan kode produk. File tetap di disk untuk tooling.

---

## [0.7.3] - 2026-05-23

### Added
- **Tombol Perkecil di reader toolbar**: Pasangan **Perkecil / Perbesar** di toolbar bawah `FlipbookNormalView`. Inline zoom via CSS transform pada book wrapper dengan steps `[1, 1.25, 1.5, 1.75, 2]×`. Indikator persen tampil di samping tombol (hidden di mobile). Disabled state saat di batas bawah/atas. Internal page-flip coordinates tidak berubah—corner drag tetap berfungsi.
- **Layar Penuh = overlay flipbook penuh dengan zoom + drag pan**: Tombol Maximize2 di toolbar bawah sekarang membuka `FlipbookZoomView` overlay (sebelumnya fungsi tombol Perbesar). Overlay punya:
  - HTMLFlipBook sendiri — animasi flip 500ms tetap jalan (sebelumnya statis via `react-zoom-pan-pinch`)
  - Zoom controls: Perkecil/Perbesar/Reset/persen, steps `[1, 1.25, 1.5, 2, 2.5, 3]×`
  - **Drag-to-pan dengan mouse**: klik+tarik di mana saja di stage untuk geser tampilan buku ke segala arah. Pointer capture untuk gesture yang keluar viewport. Cursor `grab`/`grabbing`.
  - Auto re-center scroll saat ganti zoom level (rAF + scrollTo)
  - Margin kompensasi untuk overflow yang akurat saat scaled (scroll container baca bounding box yang inflated)
  - `align-items: safe center` + `justify-content: safe center` — fix flexbox+overflow bug yang clip bagian atas/kiri buku saat zoom besar
  - Layout dihitung ulang lebih besar (no toolbar reservation, threshold 800px untuk two-page mode)
- **Keyboard navigation di scrubber**: Scrubber halaman sekarang punya keyboard handler lengkap. ArrowLeft/Right/Up/Down step 1 halaman, PageUp/Down step ~10%, Home/End ke awal/akhir. Plus focus-visible ring untuk keyboard users.
- **PDF fetch timeout**: 60 detik AbortController di `BookReaderPage`. Cleanup-triggered abort tidak log warning (sebelumnya noisy di hot-reload dev).
- **Document title restore**: `BookReaderPage` simpan title sebelumnya, restore saat unmount—halaman lain tidak lagi terpengaruh nama buku di tab browser.

### Changed
- **`FlipbookZoomView` rewrite**: Drop dependency `react-zoom-pan-pinch` sepenuhnya. Render `HTMLFlipBook` langsung supaya animasi flip terlihat di mode immersive. Bundle precache turun ~33KB.
- **Mouse di Layar Penuh = pan, bukan flip**: `useMouseEvents={false}` + `showPageCorners={false}` di HTMLFlipBook overlay. Page flip via tombol chevron toolbar, keyboard arrow, atau touch swipe. Mouse drag selalu = geser tampilan.
- **`FlipbookNormalView` props refactor**: `onToggleFullscreen`+`isFullscreen` dihapus, ganti `inlineScale`+`canInlineZoomIn/Out`+`onInlineZoomIn/Out`. Logic browser fullscreen API (`requestFullscreen`/`exitFullscreen`) dihapus dari UI — tombolnya sekarang membuka overlay zoom view, bukan native fullscreen browser.
- **OptimizedImage `fetchPriority`**: Ganti dari camelCase prop (React 19 only) ke spread `{...{ fetchpriority: 'high' }}` (lowercase HTML attribute) supaya React 18 nggak warn "React does not recognize the prop".
- **`OfflineBooksPage` cover URL**: Diff/reuse pattern — keep URL untuk slug yang masih ada, create hanya untuk slug baru, revoke hanya yang hilang. Fix leak + flicker saat list update.
- **`useOfflineBook.save()` IDM bypass**: Kirim `X-Requested-With: XMLHttpRequest` + `Accept: application/octet-stream` waktu fetch PDF — download manager extensions tidak intercept (konsisten dengan fix di `BookReaderPage` v0.7.2).
- **Search/filter cover seluruh library**: `BooksPage` bump query limit `24 → 50` (= worker `MAX_LIMIT`) supaya search/filter client-side cover seluruh koleksi pura. Untuk library lebih besar, promote ke debounced server-side `?search=` (pattern sudah ada di `articles.ts`).

### Fixed
- **Duplikat tombol Save Offline di reader**: Tampil 2x — di top header DAN di bottom flipbook toolbar (via `extraToolbarSlot`). Hapus dari top header, sekarang hanya di toolbar bawah.
- **Wheel zoom tanpa modifier**: Sebelumnya scroll mouse langsung zoom in/out di zoom view (annoying), sekarang scroll = pan. Zoom dikontrol via tombol dedicated di toolbar.
- **Reset zoom paksa di setiap flip**: Hapus auto `resetTransform()` di prev/next handler `FlipbookZoomView` (tidak relevan setelah drop react-zoom-pan-pinch).
- **Spread mismatch di zoom view two-page mode**: Logic `showSpread = !isCover && !isLast && ...` salah karena `FlipbookNormalView` tidak set `showCover` di HTMLFlipBook — setiap posisi adalah left page dari spread. Sederhanakan ke `isTwoPage && currentPage + 1 < numPages`.
- **`fetchPriority` warning di OptimizedImage**: React 18 tidak kenali camelCase prop, log warning di console saat reload home page. Spread lowercase HTML attribute jadi solusi.
- **`ref is not a prop` warning di react-zoom-pan-pinch v4**: Lib v4.0.3 ditulis untuk React 19 di mana `ref` adalah prop biasa. Di React 18, internal `_this.props.ref` undefined dan trigger warning saat masuk zoom mode. Resolved dengan akhirnya drop dependency.
- **Flexbox + overflow clip top/left**: Saat zoom 150-200% di Layar Penuh, bagian atas/kiri halaman tidak bisa di-scroll. Bug klasik `align-items: center` + child overflow parent. Fix: `align-items: safe center` + `justify-content: safe center` (browser fallback ke `start` saat overflow).
- **`onTransformed` typo di react-zoom-pan-pinch**: Prop salah eja (camelCase past tense vs `onTransform`) jadi callback nggak pernah fire — scale state stuck di 1, tombol disable check broken. Fix sebelum drop dependency.
- **Test `book-utils` build path**: Update assertion `/api/v1/books/sample-book/pdf` → `/read` (sebelumnya stale dari fix IDM bypass di v0.7.2).
- **ESLint ignore template skill files**: Tambah `.agents`, `.kiro`, `.pi-lens` ke ignores di `eslint.config.js` — lint sebelumnya gagal karena template `tailwind-v4-shadcn` di skill directories.

### Removed
- **`react-zoom-pan-pinch`**: Drop dari `package.json` dan dependency tree. Bundle precache turun ~33KB. Fungsi yang sebelumnya pakai lib (pan/zoom overlay) sekarang native via HTMLFlipBook + CSS transform + drag-to-pan handler kustom.

---

## [0.7.2] - 2026-05-10

### Fixed
- **Flipbook black blink saat flip halaman**: `maxShadowOpacity` diturunkan `0.5 → 0.18` — peak shadow opacity saat flip turun dari 50% ke 15% hitam. Hapus `showCover` (default false) agar cover tidak jadi hard-page dengan `backface-visibility: hidden` yang menyebabkan background gelap terlihat saat rotasi ≥90°. Tambah `bg-white` pada stage wrapper sebagai fallback gap sub-pixel.
- **Flipbook jitter & elemen keluar bingkai (root cause baru)**: Setiap halaman PDF selesai render → `pageImages` state berubah → `pageElements` useMemo recompute → children `HTMLFlipBook` berubah → react-pageflip panggil `updateFromHtml()` → page-flip recalculate bounds **saat animasi flip sedang jalan** → layout shift mid-flip. Fix: refactor ke **subscription pattern** — `FlipPage` self-manage state `src` lokal, parent notify via `Map<pageNumber, subscriber>`. `pageElements` sekarang deps `[numPages, registry]` (stabil setelah PDF load) → `HTMLFlipBook` tidak pernah re-render setelah mount. Tambah `renderOnlyPageLengthChange={true}` sebagai pengaman.
- **Flipbook stutter & post-flip jitter (root cause baru)**: pdfjs `page.render()` + `canvas.toBlob()` berjalan di main thread saat animasi flip aktif, mencuri 50–300 ms frame budget. Fix:
  - Listen `onChangeState` dari page-flip (`flipping`/`fold_corner`/`user_fold` → pause; `read` → resume).
  - Guard `while (isFlipping) await nextFrame()` di kedua render loop (eager 4 halaman + rest).
  - `activeRenderTaskRef` menyimpan handle `page.render()` — saat flip mulai, task langsung `cancel()` untuk reclaim main thread instan.
  - Loop re-run iterasi untuk halaman yang ter-cancel (`RenderingCancelledException`).
  - Queued subscriber notifications di-flush ke beberapa frame (batch 4/frame via rAF) setelah flip settle — mencegah burst image decode spike.
- **Flip tidak nyaman**: `flippingTime` `650 → 500` ms, `swipeDistance` `24 → 30` px.
- **`extraToolbarSlot` churn**: Memoize `<SaveOfflineButton>` di `BookReaderPage` via `useMemo` — mencegah memo check churn di `FlipbookNormalView` saat `setSearchParams` re-render tiap flip.

### Changed
- `FlipbookNormalView`: ekspor tipe baru `PageImageRegistry` & `PageSrcSubscriber` untuk subscription pattern.
- `CleanFlipbookReader`: `pageImagesRef` sebagai sumber kebenaran untuk flipbook; `pageImages` state hanya dipakai `FlipbookZoomView` + gating first-page/progress.

---



### Fixed
- **`bun run dev:all` port 9229 conflict**: `@cloudflare/vite-plugin` dan `wrangler dev` keduanya mencoba buka Node inspector di port 9229. Fix: `cloudflare({ inspectorPort: false })` di `vite.config.ts`. Script `dev-all.ps1` juga membunuh proses yang menempati port 9229 sebelum start.
- **Halaman `/admin` 404**: Tambah `assets` config di `wrangler.jsonc` dengan `not_found_handling: "single-page-application"` dan catch-all `app.all('*')` di `worker/index.ts` yang meneruskan ke `c.env.ASSETS`.
- **Login admin 500**: `SESSION_SECRET` wajib ada di `.dev.vars` — tanpa ini `createSession` throw error.
- **POST `/api/v1/books` 500**: Migration `0010_add_book_page_images.sql` belum diapply di PC baru — kolom `pageImageManifestKey`, `pageImageReady`, `pageImageVersion` tidak ada.
- **Flipbook jitter & gerakan patah-patah**:
  - `FlipPage` dibungkus `React.memo` — saat 1 page selesai render, hanya page itu yang re-render (bukan semua)
  - Children `HTMLFlipBook` di-memoize dengan `useMemo` — array reference stabil, mencegah react-pageflip internal rebuild
  - `setPageImages` & `setRenderProgress` dibungkus `startTransition` — React bisa interrupt rendering saat user flip
  - `setRenderProgress` throttled — hanya update saat persentase bulat berubah
  - `ResizeObserver` debounced via `requestAnimationFrame` — resize tidak trigger state update beruntun
  - Antar render page `await nextFrame()` (rAF) — browser compositor dapat frame window untuk flip animation

### Changed
- **README.md**: Update "Getting Started" dengan panduan setup PC baru yang lengkap (6 langkah berurutan, test keys placeholder, cara apply migrations satu per satu)
- **AGENTS.md**: Tambah 4 poin Known Gotchas baru dari temuan hari ini

---

## [0.7.0] - 2026-05-09

### Changed
- **Flipbook Reader Redesign**: Rewrite CleanFlipbookReader untuk UX stabil & smooth seperti FlipHTML5
  - Split architecture: `CleanFlipbookReader` (orchestrator) + `FlipbookNormalView` (normal mode) + `FlipbookZoomView` (zoom overlay)
  - Normal mode: `showCover=true` (halaman cover sendirian), `useMouseEvents=true` permanen, drag corner native react-pageflip
  - Hapus mode toggle arrow/hand — interaksi tunggal & intuitif
  - Ghost side chevrons (fade out di batas), interactive bottom scrubber dengan pointer capture
  - Zoom mode: floating top-center toolbar (+ − % ◀ page ▶ ⟲ ✕), `limitToBounds=true`, auto-reset saat flip
  - Keyboard shortcuts: `←/→` flip (normal mode), `Esc` exit zoom
  - Visual: background `#6e6e6e` (match FlipHTML5), hapus paper-noise filter, `maxShadowOpacity=0.5`
  - Performa: Blob URL pipeline (~30% hemat memori), progressive render (4 eager + rest via `requestIdleCallback`)
  - ResizeObserver untuk responsive layout, fullscreen toggle + listener

---

## [0.6.0] - 2026-05-08

### Added
- **Offline Reading Mode & PWA Shell**: Baca buku tanpa koneksi internet
  - IndexedDB layer (`src/lib/offline-books.ts`): simpan PDF blob + metadata ke `books` store, BroadcastChannel untuk multi-tab sync
  - `useOnline`, `useCachedBookSlugs`, `useOfflineBook` hooks
  - `SaveOfflineButton`: tombol simpan/hapus offline di reader toolbar dengan dialog konfirmasi
  - `OfflineBanner`, `OfflineIndicator`, `OfflineFirstTimeHint` components
  - `OfflineBooksPage` (`/buku/offline`): manajemen buku offline — cover preview, total storage, hapus per-buku atau semua
  - Worker `HEAD /api/v1/books/:slug/pdf` dengan header `Last-Modified` & `Content-Length`
- **PWA (Progressive Web App)**: Installable sebagai app di mobile/desktop
  - Service Worker (`src/sw.ts`) dengan Workbox `injectManifest`: precache app shell, runtime cache metadata/covers/images/fonts
  - Privacy guard: SW bypass admin/auth routes dan private query params
  - `public/manifest.webmanifest`: shortcuts ke `/buku` dan `/buku/offline`, `display: standalone`, theme `#A47148`
  - `src/lib/pwa-register.ts`: SW registration dengan auto-update & hourly update check

### Changed
- **AGENTS.md**: Updated dengan fitur offline/PWA, gotcha Vite chunk splitting, Wrangler CLI tips

### Fixed
- **PDF ArrayBuffer Detach Bug**: pdf.js worker transfer ArrayBuffer via `postMessage` → buffer detached di main thread → crash
  - Fix: clone buffer sebagai `Uint8Array` sebelum diberikan ke pdf.js
- **OfflineBanner Layout Conflict**: Banner sticky `top-0` bertabrakan dengan SiteHeader sticky → overlap
  - Fix: hapus sticky positioning dari banner

---

## [0.5.0] - 2026-05-07

### Added
- **Book Metadata Fields**: Kolom baru di tabel `books` untuk presentasi lebih kaya
  - `author`, `description`, `category`, `year` — opsional, bisa diisi via admin form
  - Migration `0009_add_book_metadata.sql` + index `idx_books_category`
  - BooksPage: tampilkan author, badge kategori, tahun, dan jumlah halaman di kartu
  - BookReaderPage: header tampilkan author/year/category/pageCount + paragraf deskripsi
- **BooksPage Search & Filter**: Search bar + dropdown filter kategori, empty state dengan tombol Reset Filter
- **Resume Reading**: Progress disimpan di `localStorage` via `src/lib/book-progress.ts`; deep link `?page=N`
- **Reading Progress Indicators**: Progress bar di header reader, badge `% dibaca`/`Selesai` di kartu buku
- **Admin Analytics Dashboard**: Dashboard statistik artikel, galeri, dan buku

### Performance
- **PdfFlipbook Memory Bounded Rendering**: Mencegah OOM untuk PDF 200+ halaman
  - `canvas.toBlob` + `URL.createObjectURL` menggantikan `toDataURL` (~30% hemat memori)
  - Sliding render window `[currentPage-3 .. currentPage+8]`, eviction di luar `[currentPage-8 .. currentPage+16]`
- **PdfFlipbook Render Loop Fix**: `renderPage` baca `pages` via `pagesRef` (ref) bukan state — hilangkan infinite re-render
- **PdfFlipbook Fullscreen Jitter Fix**: `PageFace` di-memo, overflow-hidden di fullscreen zoom ≤ 1

### Fixed
- **HQ Zoom Race Condition**: Guard `slot.renderedScale >= incomingScale` di `setPages` updater mencegah downgrade kualitas
- **initialPage Out of Bounds**: Effect clamp `currentPage` ke `[0, numPages-1]` saat `numPages` loaded
- **Vite Chunk TDZ Error**: `react-pageflip` dihapus dari `manualChunks`, bundle dengan `BookReaderPage` (lazy-loaded)

---

## [0.4.0] - 2026-05-01

### Added
- **Digital Book Reader (Buku Digital)**: Fitur membaca buku PDF dalam format flipbook interaktif
  - `PdfFlipbook` component: animasi flip halaman, zoom (0.6x–2.4x), fullscreen, thumbnail panel, keyboard navigation
  - DPR-aware rendering dengan dynamic HQ re-render saat zoom ≥ 1.4x
  - Mobile responsive: compact toolbar, orientation hint banner, auto-portrait untuk PDF 1 halaman
  - Progressive loading: 4 halaman pertama langsung, sisanya via `requestIdleCallback`
  - `BookReaderPage`: layout immersive tanpa duplicate hero card
  - `BooksPage`: halaman daftar buku dengan cover images
  - `AdminBooksPage`: CRUD buku dengan PDF upload ke Cloudflare R2
  - Worker routes: `GET/POST/PUT/DELETE /api/v1/books` + `GET /api/v1/books/:slug/pdf` dengan Range request support
  - Migration `0008_create_books.sql`: tabel books dengan kolom lengkap
  - Navigation: link "Buku" di SiteHeader

### Performance
- **TanStack Query Migration**: Semua data fetching dari raw `useState+useEffect` ke TanStack Query
  - `src/lib/query-keys.ts`: typed query key factory untuk semua resource
  - `QueryClient` dengan `staleTime: 2 menit` dan `retry: 1` sebagai default global
- **Lazy Loading**: Lightbox dan Recharts charts di-lazy load (chunk terpisah)
- **Cache-Control Headers**: Semua GET API endpoint kirim header caching yang tepat
- **D1 Query Optimization**: `COUNT(*) OVER()` window function, hapus pre-SELECT exists check
- **Bundle Splitting**: Chunk splitting lebih agresif — `vendor-react-dom`, `vendor-router`, `vendor-charts`, `vendor-lightbox`
- **Drop Console in Production**: `drop_console: true` di Vite config

### Fixed
- **QueryClientProvider Missing**: `QueryClientProvider` tidak terdaftar di `main.tsx` setelah migrasi TanStack Query
- **React Router v7 Warnings**: Tambah `v7_relativeSplatPath: true` ke future flags
- **Blank Page After Deploy**: Cache Cloudflare edge serve `index.html` lama — solusi: purge cache via Dashboard

### Changed
- **GalleryPage Pagination**: Default fetch turun dari 100 gambar ke 24 per halaman dengan tombol "Load More"
- **BlogPage Load More**: Implementasi pagination nyata dengan `keepPreviousData` dan deduplikasi by slug
- **Dev server port**: Berubah dari `localhost:3000` ke `localhost:3002`, command `bun dev:all`

---

## [0.3.0] - 2025-12-24

### Added
- **Widget Kalender Hari Raya Hindu**: Hari raya terdekat dan mendatang (Galungan, Kuningan, Nyepi, Saraswati, Pagerwesi 2025–2027)
- **Widget Visitor Counter**: Total visitors + today visitors, deduplication via cookie-based hash, animated counter
  - API: `GET/POST /api/analytics/visitor-count`, Migration `0007_add_visitor_counter.sql`
- **Lightbox Zoom**: Mouse wheel zoom (max 4x) untuk semua gambar di GalleryPage, HomePage, dan ArticlePage
- **Deploy Script**: `bun run deploy:code` — automated code-only deployment (Windows)
- **Image Transformation Endpoint**: Query params `?w=&q=&f=` di `/api/images/` dengan Cloudflare Image Resizing

### Performance
- **Cache Headers Fixed**: R2 images di-cache 1 year (sebelumnya 4h), `CDN-Cache-Control` header
- **Responsive Images**: `OptimizedImage` generate srcSet (400, 800, 1200, 1600), WebP via query params

### Fixed
- **OptimizedImage Loading Issues**: Gambar tidak tampil di desktop/mobile
  - Fixed wrapper div tanpa height menyebabkan collapsed container
  - Browser cache detection (`img.complete && naturalWidth > 0`)
  - Fallback timeout (3s priority, 5s lazy) untuk slow networks
  - Priority loading untuk featured article dan first 3 grid articles di BlogPage
- **Mobile Scroll Position**: Halaman dimuat di posisi tengah bukan atas
  - `window.scrollTo({ top: 0, behavior: 'instant' })` di ArticlePage, BlogPage, HomePage
- **BlogPage Desktop Layout**: Lebar konten utama disesuaikan agar konsisten dengan HomePage
- **SiteHeader Navigation Alignment**: Media query `@media (pointer: coarse)` memaksa `min-height: 44px` pada semua `<a>` — fix dengan class `nav-link`

### Changed
- **Deployment Scripts**: `deploy:code` dan `deploy:full:win` — `--env=""` flag, auto cache purge, better error handling
- **Home Gallery Mobile**: Grid 2 kolom × 3 baris (6 foto) di mobile, desktop tetap masonry 7 foto
- **Favicon Update**: PNG 192×192 untuk Google Search visibility, Apple touch icon 180×180
- **Site Icon**: Custom `Icon-Site-Gold.png` di header, mobile menu, dan footer

---

## [0.2.0] - 2025-12-10

### Added
- **Comment Section**: Disqus integration di halaman artikel — guest commenting, login via Disqus/Google/Facebook
- **R2 Static Routes**: Route `/uploads/*` dan `/body/*` untuk serve file langsung dari R2
- **Contact & WhatsApp**: Email sekretariat@ngesti-dharma.com dan nomor WhatsApp clickable di footer
- **Mobile Preview**: iPhone 15 Pro-style preview panel di article editor — real-time preview, Dynamic Island
- **AI Summary Generation**: Cloudflare Workers AI (Llama 3.1 8B) — "Buat dengan AI" button di editor
  - Endpoint: `POST /api/v1/ai/summary`
- **Dynamic Category System**: Database-backed article categories
  - Migration `0005_add_article_category.sql`, CRUD API `GET/POST/DELETE /api/v1/categories`
- **Auto-Slug Generation**: Generate slug otomatis dari judul artikel

### Security
- **Admin Login**: Migrasi dari Cloudflare Turnstile ke **Google reCAPTCHA v2 (Checkbox)**
  - `RECAPTCHA_SECRET_KEY` dan `RECAPTCHA_ENABLED` environment variables

### Changed
- **R2 Custom Domain**: Semua image URLs ke custom domain `img.ngesti-dharma.com`
- **Default Theme**: Site default ke Light Mode (`defaultTheme="light"`, ignore system preference)
- **UI Language**: Semua label diterjemahkan ke Bahasa Indonesia
- **RichTextEditor**: Height dari 400px ke 500px

### Fixed
- **Admin Session Persistence**: Login session tidak persist setelah page refresh
  - Conditional `Secure` cookie flag, endpoint `/api/admin/check`, Vite proxy cookie forwarding
- **GalleryPage Lightbox**: Klik foto membuka overlay (bukan navigasi halaman)
- **Disqus Input Visibility**: Input field tidak terlihat di comment form — `colorScheme: 'light'` pada container
- **Safari/iPhone Image Loading**: Blank images di iOS — `decoding="async"`, relaxed CSP `img-src`
- **Image URL Validation**: Form gallery dan artikel menerima path relatif (`/api/images/...`)

---

## [0.1.0] - 2025-11-19

### Added
- **Redesain Halaman Blog**: Layout full-width, hero section baru, featured article horizontal, grid 3 kolom dengan badge nomor urut
- **Sidebar Widgets**: "What's New" (3 artikel terbaru), "Trending" (3 artikel populer), "Tentang Pura"
- **Article Navigation**: Kartu Previous/Next dengan thumbnail images
- **Custom Domain**: `ngesti-dharma.com` via Cloudflare Workers, SSL auto-provisioned, www → apex redirect (301)
- **Uploadthing CDN Optimization**: Auto-detect Uploadthing URLs, responsive width variants, format auto-detection (AVIF → WebP → JPG)

### Changed
- **ArticlePage Layout**: Clean single-column layout — back button di atas, judul hitam, author info inline, featured image full-width
- **Image Optimization**: 8 `<img>` tags diganti `OptimizedImage` component — srcSet, lazy loading, quality 75–85%
- **AuthorCard**: Compact flex layout menggantikan card container besar

### Fixed
- **Image Padding Alignment**: Header image properly constrained dalam content padding
- **Sidebar Widget Overflow**: Proper spacing dan sticky positioning

---

## Notes

### Roadmap
- Thumbnail strip panel di flipbook reader
- Full-text search untuk artikel dan buku
- Kalender piodalan interaktif
- Trending articles berdasarkan view count (field `views` sudah direncanakan di `Article` interface)
