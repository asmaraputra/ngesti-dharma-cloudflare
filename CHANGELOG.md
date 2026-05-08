# Changelog

Semua perubahan signifikan pada proyek Pura Ngesti Dharma akan dicatat di file ini.

Format mengikuti [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
dan proyek ini mengikuti [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

### Added
- **Offline Reading Mode & PWA Shell**: Baca buku tanpa koneksi internet
  - IndexedDB layer (`src/lib/offline-books.ts`): simpan PDF blob + metadata ke `books` store, BroadcastChannel untuk multi-tab sync
  - `useOnline` hook: track `navigator.onLine` status real-time
  - `useCachedBookSlugs` hook: daftar slug buku yang sudah tersimpan offline
  - `useOfflineBook` hook: save/remove/cancel dengan progress tracking & AbortController
  - `SaveOfflineButton` component: tombol simpan/hapus offline di reader toolbar dengan dialog konfirmasi & peringatan ukuran
  - `OfflineBanner` component: banner status offline (non-sticky, muncul saat `navigator.onLine === false`)
  - `OfflineIndicator` badge: indikator "Tersedia offline" di kartu buku BooksPage
  - `OfflineFirstTimeHint` tooltip: hint sekali tampil yang mengarahkan ke tombol Simpan Offline
  - `OfflineBooksPage` (`/buku/offline`): halaman manajemen buku offline — cover preview, total storage, hapus per-buku atau semua
  - PdfFlipbook menerima `pdfData` (ArrayBuffer/Uint8Array) untuk load dari cache, plus `extraToolbarSlot` untuk inject SaveOfflineButton
  - BookReaderPage: load PDF dari IndexedDB saat offline, tampilkan empty state context-aware
  - BooksPage: badge offline di kartu, dim cards saat offline & belum tersimpan, link ke `/buku/offline` dengan jumlah buku tersimpan
  - Worker `HEAD /api/v1/books/:slug/pdf` dengan header `Last-Modified` & `Content-Length` untuk cache validation
- **PWA (Progressive Web App)**: Installable sebagai app di mobile/desktop
  - Service Worker (`src/sw.ts`) dengan Workbox `injectManifest`: precache app shell, runtime cache untuk metadata, covers, images, fonts
  - Privacy guard: SW bypass admin/auth routes dan private query params (tidak cache data pribadi)
  - Navigation route: SPA offline fallback ke precached `index.html`
  - `public/manifest.webmanifest`: name, icons (192+512), shortcuts ke `/buku` dan `/buku/offline`, `display: standalone`, theme color `#A47148`
  - Meta tags: `theme-color`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-title`, `mobile-web-app-capable`
  - `vite-plugin-pwa` configured dengan `injectManifest` strategy
  - `src/lib/pwa-register.ts`: SW registration dengan auto-update & hourly update check
- **Book Metadata Fields**: Kolom baru di tabel `books` untuk presentasi lebih kaya
  - `author`, `description`, `category`, `year` — opsional, bisa diisi via admin form
  - Migration `0009_add_book_metadata.sql` + index `idx_books_category`
  - Admin form: input Penulis, Kategori, Tahun terbit, Textarea Deskripsi
  - BooksPage: tampilkan author (`oleh ...`), badge kategori, tahun, dan jumlah halaman di kartu
  - BookReaderPage: header tampilkan author/year/category/pageCount + paragraf deskripsi
- **BooksPage Search & Filter**: Pencarian dan filter di halaman koleksi buku
  - Search bar: cari berdasarkan judul, penulis, atau deskripsi
  - Dropdown filter kategori (auto-derived dari data buku yang ada)
  - Empty state "Tidak ada hasil" dengan tombol Reset Filter
- **Resume Reading**: Otomatis lanjutkan dari halaman terakhir yang dibaca
  - Progress disimpan di `localStorage` via `src/lib/book-progress.ts`
  - BookReaderPage auto-jump ke halaman tersimpan saat buka ulang buku
  - Deep link `?page=N` (1-indexed) override saved progress; URL auto-sync saat flip
- **Reading Progress Indicators**: Visual feedback kemajuan baca
  - Progress bar di header reader (`aria-progressbar` compliant)
  - Badge `% dibaca` dan `Selesai` di kartu buku BooksPage
  - Garis progress tipis di bawah kartu buku
  - CTA tombol berubah `Baca` → `Lanjutkan` jika progress 1–99%

### Performance
- **PdfFlipbook Fullscreen Jitter Fix**: Hilangkan scrollbar jitter saat flip halaman di fullscreen
  - `PageFace` di-memo dengan custom comparator (hanya re-render saat objectUrl/scale berubah)
  - Fullscreen zoom <= 1: lock overflow-hidden & padding-0 agar page-corner peel tidak trigger scrollbar
  - Horizontal chrome budget dikurangi di fullscreen (280 -> 16) agar book lebih lebar
- **PdfFlipbook Memory Bounded Rendering**: Mencegah OOM untuk PDF 200+ halaman
  - Ganti `canvas.toDataURL` (base64) → `canvas.toBlob` + `URL.createObjectURL` (binary, ~30% hemat memori)
  - Blob URLs otomatis `revokeObjectURL` saat eviction & unmount
  - Sliding render window: hanya render `[currentPage-3 .. currentPage+8]`
  - Eviction: halaman di luar `[currentPage-8 .. currentPage+16]` di-revoke & null
  - `renderQueueRef` di-clear di `finally` agar halaman bisa di-render ulang setelah eviction
- **PdfFlipbook Render Loop Fix**: Hilangkan infinite re-render
  - `renderPage` & `renderBatch` baca `pages` via `pagesRef` (ref) bukan `pages` (state)
  - Tidak lagi rebuild pada tiap `setPages`, menghilangkan render loop

### Fixed
- **PDF ArrayBuffer Detach Bug**: pdf.js worker mentransfer ArrayBuffer via `postMessage` -> buffer detached di main thread -> crash saat akses ulang
  - Fix: clone buffer sebagai `Uint8Array` sebelum diberikan ke pdf.js
- **OfflineBanner Layout Conflict**: Banner sticky `top-0 z-50` bertabrakan dengan SiteHeader yang juga sticky -> overlap
  - Fix: hapus sticky positioning dari banner, biar banner muncul di atas header tanpa konflik
- **HQ Zoom Race Condition**: Low-res render yang masih in-flight bisa menimpa HQ blob yang sudah selesai → halaman buram saat zoom
  - Guard `slot.renderedScale >= incomingScale` di `setPages` updater mencegah downgrade kualitas
- **initialPage Out of Bounds**: Saved progress bisa menunjuk halaman yang tidak ada setelah PDF diganti
  - Effect clamp `currentPage` ke `[0, numPages-1]` saat `numPages` loaded
- **Vite Chunk TDZ Error**: `Uncaught ReferenceError: Cannot access 't' before initialization` di production
  - Root cause: `react-pageflip` di-split ke chunk vendor terpisah → circular init pattern
  - Fix: hapus `react-pageflip` dari `manualChunks`, biarkan bundle dengan `BookReaderPage` (lazy-loaded)
- **Blank Page After Deploy**: Cache Cloudflare edge masih serve `index.html` lama yang referensi asset hash lama (404)
  - Solusi: purge cache via Cloudflare Dashboard → Caching → Purge Everything

### Changed
- **AGENTS.md**: Updated dengan fitur baru, gotcha Vite chunk splitting, Wrangler CLI tips (DB name vs binding, cache purge, ALTER TABLE idempotency), dan schema `books` yang akurat
- **Dev server port**: Berubah dari `localhost:3000` ke `localhost:3002`, command `bun dev:all`

### Added
- **Digital Book Reader (Buku Digital)**: Fitur membaca buku PDF dalam format flipbook interaktif
  - `PdfFlipbook` component dengan `react-pageflip`: animasi flip halaman, zoom (0.6x–2.4x), fullscreen, thumbnail panel, keyboard navigation (←→ Home End F), double-tap-to-zoom di mobile
  - DPR-aware rendering dengan dynamic HQ re-render saat zoom ≥ 1.4x untuk teks tajam di semua level zoom
  - Layout-based scaling untuk bidirectional scroll saat zoom (tidak lagi terpotong di sebelah kiri)
  - Mobile responsive: compact toolbar, orientation hint banner (saran putar ke portrait atau fullscreen), auto-portrait untuk PDF 1 halaman
  - Progressive loading: 4 halaman pertama langsung, sisanya via `requestIdleCallback`; preload neighbours
  - `BookReaderPage`: layout immersive tanpa duplicate hero card
  - `BooksPage`: halaman daftar buku dengan cover images
  - `AdminBooksPage`: CRUD buku dengan PDF upload ke Cloudflare R2
  - Worker routes: `GET/POST/PUT/DELETE /api/v1/books` + `GET /api/v1/books/:slug/pdf` dengan Range request support
  - `BookFileUploader` component: upload PDF ke R2 dengan progress indicator
  - `worker/book-utils.ts`: utility functions untuk validasi dan parsing buku
  - Unit tests: `worker/__tests__/book-utils.test.ts`
  - Migration `0008_create_books.sql`: tabel books dengan kolom title, slug, author, description, cover_url, pdf_url, page_count, is_published
  - Navigation: link "Buku" di SiteHeader

### Performance
- **TanStack Query Migration**: Migrasi semua data fetching dari raw `useState+useEffect` ke TanStack Query
  - `HomePage`, `BlogPage`, `GalleryPage`, `ArticlePage` kini pakai `useQuery` dengan `staleTime` yang sesuai
  - Eliminasi redundant API calls saat navigasi — data di-cache dan di-reuse
  - `src/lib/query-keys.ts` baru: typed query key factory untuk semua resource
  - `QueryClient` dikonfigurasi dengan `staleTime: 2 menit` dan `retry: 1` sebagai default global
- **Lazy Loading Lightbox**: `yet-another-react-lightbox` sekarang lazy loaded di `HomePage` dan `GalleryPage`
  - Hanya di-load saat user klik gambar (bukan saat page load)
  - Chunk terpisah `vendor-lightbox` (~15KB gzip)
- **Lazy Loading Recharts**: Chart admin diekstrak ke `AdminArticlesChart.tsx` dan di-lazy load
  - Chunk `vendor-charts` (recharts + D3) ~99KB gzip hanya di-load di halaman admin dashboard
- **Cache-Control Headers**: Semua GET API endpoint kini kirim header caching yang tepat
  - `GET /articles` → `public, max-age=60, stale-while-revalidate=120`
  - `GET /articles/:slug` → `public, max-age=300, stale-while-revalidate=600`
  - `GET /gallery` → `public, max-age=120, stale-while-revalidate=300`
  - `GET /categories` → `public, max-age=600, stale-while-revalidate=1200`
  - Gallery random results → `max-age=30` (pendek karena hasilnya acak)
- **D1 Query Optimization**: Kurangi jumlah query ke database Cloudflare D1
  - `GET /articles` dan `GET /gallery`: gabung query data + count menjadi 1 query via `COUNT(*) OVER()` window function
  - `PUT /articles/:slug` dan `PUT /gallery/:id`: hapus pre-`SELECT` exists check, gunakan `meta.changes` untuk detect not-found (3 query → 2 query)
  - `GET /gallery?random=1`: ganti pola count+offset dengan `ORDER BY RANDOM() LIMIT n` (lebih efisien)
- **Pagination Limit Cap**: Semua endpoint sekarang membatasi maksimum rows yang bisa di-fetch
  - Articles: `MAX_LIMIT = 50`, Gallery: `MAX_LIMIT = 100`
  - Mencegah unbounded query dari client yang request `limit=99999`
- **Bundle Splitting Improvements**: Chunk splitting lebih agresif di Vite config
  - `react-dom` dipisah ke chunk `vendor-react-dom` tersendiri
  - `react-router` ke chunk `vendor-router`
  - `recharts` + D3 ke chunk `vendor-charts`
  - `yet-another-react-lightbox` ke chunk `vendor-lightbox`
- **Drop Console in Production**: `drop_console: true` di Vite config — semua `console.log/warn/error` otomatis dihapus dari production build
- **Chunk Size Warning Limit**: Turun dari 600KB ke 300KB agar selaras dengan performance budget
- **Logger Middleware Dev-Only**: `hono/logger` di worker hanya aktif di development, tidak di production

### Fixed
- **QueryClientProvider Missing**: `QueryClientProvider` tidak terdaftar di `main.tsx` menyebabkan error "No QueryClient set" setelah migrasi TanStack Query
- **OptimizedImage Retry**: Ganti `document.querySelector()` dengan `imgRef.current` untuk reload image saat retry — lebih reliable dan tidak bergantung DOM global
- **React Router v7 Warnings**: Tambah `v7_relativeSplatPath: true` ke future flags `createBrowserRouter` (melengkapi `v7_startTransition` yang sudah ada)
- **Preload Warning**: Tambah `type="image/webp"` pada `<link rel="preload">` hero image di `index.html` agar browser tidak membuang preload hint
- **Image Error Reporting**: Filter di `console-interceptors.ts` diperluas — semua prefix `[Image Error]` (termasuk `All attempts exhausted`) tidak lagi di-report ke `/api/client-errors`
  - Sebelumnya hanya `[Image Error] {` (dengan kurung kurawal) yang di-filter

### Changed
- **GalleryPage Pagination**: Default fetch turun dari 100 gambar sekaligus ke 24 gambar per halaman dengan tombol "Load More"
- **BlogPage Load More**: Tombol "Load More" yang sebelumnya tidak berfungsi kini mengimplementasikan pagination nyata dengan `keepPreviousData` dan deduplikasi by slug
- **Dependencies Cleanup**:
  - `react-flow` dihapus (tidak dipakai, hemat potensial ~400KB bundle)
  - `eslint-import-resolver-typescript` dan `eslint-plugin-import` dipindah dari `dependencies` ke `devDependencies`
### Fixed
- **OptimizedImage Loading Issues**: Mengatasi masalah gambar tidak tampil di desktop/mobile (2024-12-24)
  - Fixed wrapper div without height causing collapsed containers di ArticlePage
  - Implemented browser cache detection (`img.complete && naturalWidth > 0`) untuk reload reliability
  - Added fallback timeout (3s priority, 5s lazy) untuk slow networks/mobile
  - Removed inline style conflicts dengan className props
  - Priority loading untuk featured article dan first 3 grid articles di BlogPage
  - CSS fixes: `.prose img { height: auto !important }` untuk content images
- **Mobile Scroll Position**: Halaman dimuat di posisi awal/top bukan tengah (2024-12-24)
  - ArticlePage: Scroll-to-top saat slug berubah
  - BlogPage: Scroll-to-top saat category filter berubah
  - HomePage: Scroll-to-top saat mount
  - Solusi: `window.scrollTo({ top: 0, behavior: 'instant' })`
- **BlogPage Desktop Layout**: Menyesuaikan lebar konten utama halaman Blog agar sama dengan HomePage
  - Mengganti `container mx-auto max-w-7xl` dengan `w-full` dan padding konsisten `lg:px-[5cm]`
  - Header "Warta & Pengetahuan" sekarang dalam 1 baris dengan `lg:whitespace-nowrap`
- **SiteHeader Navigation Alignment**: Memperbaiki alignment navigation links pada device toolbar/touch devices
  - Root cause: Media query `@media (pointer: coarse)` memaksa `min-height: 44px` pada semua `<a>` elements
  - Solusi: Menambahkan exception `a:not(.nav-link)` dan class `nav-link` pada navigation links
  - Affected: Desktop nav, mobile nav (Sheet), dan footer navigation links

### Changed
- **Deployment Scripts**: Improved `deploy:code` dan `deploy:full:win` (2024-12-24)
  - Added `--env=""` flag untuk suppress Wrangler environment warnings
  - Implemented auto Cloudflare cache purge setelah deployment
  - Better error handling dengan detailed error messages dan recovery instructions
  - Step-by-step progress indicators dengan color coding
  - Exit on failure untuk prevent silent errors
- **Home Gallery Mobile**: Mengoptimalkan tampilan galeri untuk mobile
  - Mobile grid diubah menjadi 2 kolom x 3 baris (6 foto) untuk menghemat ruang
  - Foto ke-7 disembunyikan di mobile dengan `hidden md:block`
  - Desktop tetap menggunakan layout masonry 7 foto seperti sebelumnya

### Added
- **AGENTS.md Documentation**: Comprehensive troubleshooting guide untuk image loading issues (2024-12-24)
  - 4 common root causes dan solutions (wrapper div, cache, lazy loading, CSS conflicts)
  - Quick checklist untuk image implementation
  - Code examples dengan WRONG vs CORRECT patterns
  - Files to check saat debugging
  - Scroll position issues guide
- **Redesain Halaman Blog**: Perombakan total tata letak halaman Blog sesuai desain UI/UX baru
  - Layout full-width tanpa sidebar (widget diarsipkan)
  - Hero section baru dengan judul "Warta & Pengetahuan" (satu baris) dan deskripsi yang lebih besar
  - Gambar header blog (`header_blog.webp`) dengan posisi custom (`object-position`)
  - Featured article layout (horizontal) untuk postingan terbaru
  - Grid artikel 3 kolom dengan lencana nomor urut (1, 2, 3...)
  - Konsistensi tipografi dengan halaman Home (`Playfair Display` untuk judul)
  - Filter kategori statis dan bar pencarian yang responsif
- **Widget Kalender Hari Raya Hindu**: Menampilkan hari raya Hindu terdekat dan mendatang
  - Data hari raya: Galungan, Kuningan, Nyepi, Saraswati, Pagerwesi (2025-2027)
  - Tampilan hari raya terdekat dengan icon, tanggal, dan deskripsi
  - Daftar hari raya mendatang (3-4 item)
  - Component: `src/components/widgets/HinduCalendarWidget.tsx`
- **Widget Visitor Counter**: Menampilkan jumlah pengunjung website
  - Total visitors (all time) dan today visitors
  - Deduplication dengan cookie-based visitor hash
  - Animated counter dengan Framer Motion
  - API: `GET/POST /api/analytics/visitor-count`
  - Migration: `migrations/0007_add_visitor_counter.sql`
  - Component: `src/components/widgets/VisitorCounterWidget.tsx`
- **Lightbox Zoom**: Mouse wheel zoom in/out untuk semua gambar di lightbox
  - GalleryPage, HomePage, dan ArticlePage support zoom (max 4x)
  - Gambar dalam artikel (prose content) juga bisa diklik untuk lightbox
  - Plugin: `yet-another-react-lightbox/plugins/zoom`
- **Deploy Script**: `bun run deploy:code` untuk automated code-only deployment (Windows)
  - Script `scripts/deploy-code.ps1` handles build, upload, dan deploy otomatis
  - Auto-extract version ID dari wrangler output
- **Image Transformation Endpoint**: Query params `?w=width&q=quality&f=format` di `/api/images/`
  - Cloudflare Image Resizing integration (dengan fallback ke original)
  - Auto format detection dari Accept header (WebP/AVIF)

### Performance
- **Cache Headers Fixed**: R2 images sekarang di-cache 1 year (sebelumnya 4h)
  - Added `CDN-Cache-Control` header untuk Cloudflare edge caching
  - Added cache rules untuk `/body/*` dan `/uploads/*` di `_headers`
- **Responsive Images**: OptimizedImage component generate srcSet (400, 800, 1200, 1600)
  - Auto-request WebP format via query params
  - Proper `sizes` attribute untuk responsive hints
- **Preconnect Optimization**: Added crossorigin attribute ke img.ngesti-dharma.com preconnect

### Changed
- **Favicon Update**: Ganti favicon ke PNG untuk Google Search visibility
  - Format PNG dengan sizes 192x192 untuk search results
  - Apple touch icon 180x180 untuk iOS devices
  - URL: `https://img.ngesti-dharma.com/body/icon-putih-fix.png`
- **Site Icon**: Ganti Lucide Landmark icon dengan custom image
  - Header, mobile menu, dan footer menggunakan `Icon-Site-Gold.png`
  - URL: `https://img.ngesti-dharma.com/body/Icon-Site-Gold.png`
- **Clean Code Implementation**: Refactored codebase mengikuti clean code guidelines
  - Replaced all `any` types dengan proper TypeScript types
  - Added `PaginationInfo` dan `ArticleListResponse` interfaces di `shared/types.ts`
  - Worker routes menggunakan `D1BindValue[]` untuk SQL bind values
  - Web vitals menggunakan `Metric` type dari web-vitals package
- **Disqus Container**: Removed `bg-white` wrapper, background now inherits from parent
  - Note: Internal Disqus iframe background cannot be changed (cross-origin security)

### Documentation
- **AGENTS.md**: Added Clean Code Guidelines section dan updated deployment workflow
- **README.md**: Added `deploy:code` script documentation

---

## [Previous Unreleased]

### Added
- **Comment Section**: Disqus integration untuk kolom komentar di halaman artikel
  - Support login via Disqus, Google, Facebook, Twitter, dan Guest (Anonim)
  - Guest commenting dengan Name + Email fields
  - Component: `CommentSection.tsx` menggunakan `disqus-react`

### Changed
- **R2 Custom Domain**: Migrasi semua image URLs ke custom domain `img.ngesti-dharma.com`
  - Upload handler returns custom domain URL di production
  - Updated CSP headers untuk allow custom domain
  - Hero images, favicon, dan preload menggunakan custom domain
  - Database URLs di-migrate ke format baru
- **Default Theme**: Site sekarang default ke Light Mode
  - ThemeProvider `defaultTheme="light"` dengan `enableColorScheme={false}`
  - `use-theme.ts` ignore system preference, default light

### Fixed
- **Disqus Input Visibility**: Fixed input field text tidak terlihat di comment form
  - Root cause: CSS `color-scheme` property mempengaruhi iframe styling
  - Added `colorScheme: 'light'` inline style pada container
  - Added global CSS rule untuk force light mode pada Disqus iframe
- **Safari/iPhone Image Loading**: Fixed blank images on iOS devices
  - Updated `OptimizedImage.tsx` to use `decoding="async"` and removed `fetchpriority`
  - Adjusted `getOptimizedImageUrl` to bypass optimization for custom uploads
  - Relaxed Content Security Policy (CSP) `img-src` and `connect-src` for strict browsers
- **Backend Error Handling**: Fixed generic "Internal Server Error" (500) responses
  - Added try-catch block around cache operations in `upload.ts`
  - Updated Global Error Handler to expose detailed error messages for debugging
- **Site Logo**: Updated site logo and favicon to use custom R2 image (`/body/logo-ngesti-dharma-putih.ico`)

### Added
- **R2 Static Routes**: Route `/uploads/*` dan `/body/*` untuk serve file langsung dari R2
- **Contact Email**: Email sekretariat@ngesti-dharma.com di footer dengan mailto link
- **WhatsApp Link**: Nomor telepon di footer sekarang clickable ke WhatsApp

### Changed
- **Hero Images**: Migrasi dari Uploadthing ke R2 storage (ngesti-dharma.com/body/*)
- **About Page Images**: Hero dan Sejarah Singkat menggunakan R2 storage

### Fixed
- **Image URL Validation**: Form gallery dan artikel sekarang menerima path relatif (`/api/images/...`) selain URL penuh
- **R2 Route Config**: Tambah `/body/*` dan `/uploads/*` ke `run_worker_first` agar Worker handle request sebelum Assets handler

---

## [Previous Unreleased]

### Added
- **Mobile Preview**: iPhone 15 Pro-style preview panel in article editor
  - Real-time preview dengan Dynamic Island, scrollable content area
  - Responsive 2-column layout (8:4 grid split)
  - Phone frame styling dengan realistic bezels

- **AI Summary Generation**: Cloudflare Workers AI integration
  - Llama 3.1 8B model untuk generate ringkasan artikel
  - "Buat dengan AI" button di sebelah label Ringkasan
  - Auto post-processing untuk remove AI prefixes
  - Endpoint: `POST /api/v1/ai/summary`

- **Dynamic Category System**: Database-backed article categories
  - Migration: `0005_add_article_category.sql`
  - CRUD API: `GET/POST/DELETE /api/v1/categories`
  - "Kelola Kategori" management dialog
  - Confirmation dialog sebelum delete category

- **Auto-Slug Generation**: Generate slug otomatis dari judul
  - Replaces manual slug input field
  - Converts "Hari Raya Nyepi" → `hari-raya-nyepi`

### Changed
- **UI Language**: All labels translated to Indonesian
- **Editor Layout**: Wider container (`max-w-screen-2xl`), reduced gaps
- **Form Layout**: Optimized row structure (Judul+Kategori, Penulis+Tanggal+Gambar)
- **RichTextEditor**: Increased height dari 400px ke 500px
- **Ringkasan**: Reduced textarea height ke `h-20`

### Fixed
- **CompactImageUploader**: Fixed `isCompressing` undefined variable error
  - Changed ternary expression to static "..." text

- **Rich Text Editor Enhancements**:
  - WYSIWYG preview now matches published article styling exactly
  - Find & Replace panel with match counter and Replace All button
  - Raw HTML mode toggle for direct HTML editing
  - Keyboard shortcut hints in toolbar (Enter = new paragraph, Shift+Enter = line break)

- **Custom Domain**: Configured `ngesti-dharma.com` with Cloudflare Workers
  - Domain purchased from Spaceship.com, DNS managed by Cloudflare
  - SSL certificate auto-provisioned by Cloudflare
  - www subdomain redirects to apex domain (301)

### Fixed
- **Admin Session Persistence**: Fixed login session not persisting after page refresh
  - Conditional `Secure` cookie flag for localhost development
  - Added `/api/admin/check` endpoint for session verification
  - Proper Vite proxy cookie forwarding configuration
- **GalleryPage Lightbox**: Fixed photo click behavior - now opens overlay (Lightbox) instead of requiring page navigation
  - Removed InfiniteScroll wrapper that was breaking onClick handler
  - Simplified photo fetching with useEffect for better state management

### Changed
- Removed all `console.error` statements from pages for cleaner production logs
  - Affected: GalleryPage, HomePage, BlogPage, ArticlePage, AdminGalleryPage, AdminDashboardPage

### Security
- **Admin Login**: Migrated from Cloudflare Turnstile to **Google reCAPTCHA v2 (Checkbox)** for stronger security
  - Implemented `react-google-recaptcha` in AdminLoginPage
  - Updated backend auth verification to validate tokens with Google servers
  - Added `RECAPTCHA_SECRET_KEY` and `RECAPTCHA_ENABLED` environment variables
  - Removed legacy Turnstile code and dependencies

### Added
- Uploadthing CDN URL optimization for all uploaded images
  - Auto-detect Uploadthing URLs and apply CDN transformations
  - Responsive width variants with ?w= parameter (?w=200, 400, 600, 800, 1200, etc)
  - Quality optimization via ?q= parameter (defaults to 75%)
  - Format auto-detection via ?f=auto (AVIF → WebP → JPG per browser)
  - Expected 30-40% additional size reduction at CDN level
  - Responsive images truly responsive with CDN-level resizing
  - Better caching with pre-resized variants

### Changed
- Image optimization: Replaced 8 direct `<img>` tags with `OptimizedImage` component for better performance
  - Added responsive image loading with srcSet and proper quality settings
  - Implemented lazy loading with Intersection Observer
  - Applied quality optimization (75-85%) and appropriate imageType for each use case
  - Set priority flag for above-fold images (hero, article thumbnails)
  - Expected 50-70% reduction in image sizes and faster LCP performance
  - Fixed missing OptimizedImage imports in BlogPage and AboutPage
  - image-utils.ts now handles both Unsplash and Uploadthing URLs with auto-routing

## [0.1.0] - 2025-11-19

### Added
- Sidebar widget sections: "What's New" (3 latest articles), "Trending" (3 popular articles), "Tentang Pura"
- Article navigation cards with thumbnail images (Previous/Next Article)
- Numbered list styling for sidebar articles (brand-accent for What's New, red for Trending)
- Inline author card format showing avatar, author name, date, and reading time in single row

### Changed
- **ArticlePage layout**: Restructured from hidden overflow header to clean single-column layout
  - Back button now at top with reduced padding
  - Title displayed in black (not white overlay)
  - Author info moved to inline format below title
  - Featured image displayed as standalone full-width image
  - Content width optimized at max-w-7xl with pt-4 pb-12 spacing

- **Article header**: 
  - Removed absolute positioned background gradient overlay
  - Image and text now in clean sequential layout
  - Proper padding consistency with main content area

- **Navigation buttons**: 
  - Converted from variant outline buttons to Link cards
  - Added thumbnail images (80x80) for visual context
  - Added hover effects (border color & text color transitions)
  - Improved visual hierarchy with proper spacing

### Removed
- Social share box from article content area
- "Baca Juga" (Related Articles) section from sidebar
- Share buttons section from sidebar
- SocialShare component import (no longer used in ArticlePage)

### Fixed
- Image padding alignment - header image now properly constrained within content padding
- Background color consistency - removed dark background from non-content areas
- AuthorCard styling - no longer has large border container, now compact inline format
- Sidebar widget overflow - proper spacing and sticky positioning maintained

### Technical Details
- Added `getLatestArticles()` function for sorted articles by date (descending)
- Added `getTrendingArticles()` function for trending articles sorting (currently by date, ready for view count integration)
- Updated ArticleNavigation component to support thumbnail images and improved styling
- Refactored AuthorCard to compact flex layout instead of card container
- Removed unused component imports for cleaner code

---

## Notes for Future Updates

### Trending Articles Enhancement
- Current implementation sorts by date as proxy for popularity
- Ready to integrate with view count tracking: add `views?: number` field to Article interface
- Update `getTrendingArticles()` to sort by views when available

### Article Type Enhancement
- Consider adding `views: number` field for popularity tracking
- Consider adding `category: string` for better article organization
- Consider adding `tags: string[]` for flexible categorization

