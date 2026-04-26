# Roadmap Fitur — Pura Ngesti Dharma

Dokumen ini berisi rekomendasi fitur untuk pengembangan project ke depan, diurutkan berdasarkan **impact vs effort**. Estimasi effort mengasumsikan 1 developer yang familiar dengan stack ini.

---

## 🔥 Prioritas Tinggi — Quick Wins

### 1. Bookmark & Catatan di PDF Reader
**Impact:** Engagement reader tinggi · **Effort:** ~1 hari

- Multi-bookmark per buku, simpan di `localStorage` (pola sama dengan `src/lib/book-progress.ts`)
- Panel sidebar `BookmarkPanel` di `BookReaderPage` dengan thumbnail + label/catatan singkat
- Tombol bookmark di toolbar reader (toggle current page)
- Optional: ekspor bookmark ke JSON

**File yang akan dibuat/disentuh:**
- `src/lib/book-bookmarks.ts` (utility baru, mirip `book-progress.ts`)
- `src/components/books/BookmarkPanel.tsx`
- `src/pages/BookReaderPage.tsx` (integrasi panel)
- `src/components/books/PdfFlipbook.tsx` (tombol bookmark di toolbar)

---

### 2. Full-Text Search Global (Cmd+K)
**Impact:** Discoverability ↑ drastis · **Effort:** ~2 hari

- Search palette ala Linear/Vercel, trigger `Cmd+K` / `Ctrl+K`
- Cari artikel (judul, content, excerpt) + buku (title, author, description, category)
- D1 FTS5 untuk artikel:
  ```sql
  CREATE VIRTUAL TABLE articles_fts USING fts5(title, content, excerpt, content=articles);
  ```
- Buku: query LIKE biasa cukup (volume kecil)
- Library: `cmdk` (sudah ekosistem shadcn/ui)

**File:**
- `migrations/0010_articles_fts.sql`
- `worker/routes/search.ts` (endpoint `GET /api/v1/search?q=...`)
- `src/components/SearchPalette.tsx`
- Integrasi di `Header.tsx` / global shortcut

---

### 3. PWA + Offline Mode
**Impact:** Retention tinggi, value untuk konten religius · **Effort:** ~2 hari

- Install ke home screen (mobile + desktop)
- Service worker cache: artikel & buku yang sudah dibaca → bisa diakses offline
- Offline-first untuk konten dharma → cocok untuk meditation/reading di tempat tanpa sinyal
- Library: `vite-plugin-pwa` + Workbox

**File:**
- `vite.config.ts` (plugin VitePWA)
- `public/manifest.json` (sudah ada icon)
- Workbox runtime caching strategy:
  - Articles HTML: `StaleWhileRevalidate`
  - PDF assets: `CacheFirst` dengan size limit
  - Images R2: `CacheFirst` dengan expiry 30 hari

**Catatan:** PDF besar (>10MB) sebaiknya tidak auto-cache, beri tombol "Save for offline" eksplisit.

---

### 4. Admin Analytics Dashboard
**Impact:** Data-driven content decisions · **Effort:** ~1 hari

- Endpoint analytics sudah ada di `worker/routes/analytics.ts` — tinggal expose ke admin UI
- Chart dengan `recharts` (sudah dependency project):
  - Top 10 artikel paling dibaca (bar chart)
  - Top 10 buku paling sering dibuka (bar chart)
  - Traffic harian 30 hari terakhir (line chart)
  - Distribusi kategori artikel (pie chart)
- Filter range tanggal

**File:**
- `src/pages/admin/AdminAnalyticsPage.tsx`
- Route baru di admin nav

---

### 5. Related Articles & Related Books
**Impact:** Time-on-site ↑, SEO ↑ · **Effort:** ~半 hari

- "Artikel terkait" di akhir setiap halaman artikel — match by `category` atau `tags`
- "Buku serupa" di `BookReaderPage` — match by `category`
- Limit 3-4 item, tampil sebagai card grid

**File:**
- `worker/routes/articles.ts` (endpoint `GET /api/v1/articles/:slug/related`)
- `worker/routes/books.ts` (endpoint `GET /api/v1/books/:slug/related`)
- `src/components/blog/RelatedArticles.tsx`
- `src/components/books/RelatedBooks.tsx`

---

## 📅 Prioritas Sedang

### 6. Kalender Acara / Piodalan
**Impact:** Value komunitas unik · **Effort:** ~3 hari

- Tabel `events` di D1: `id, title, description, event_date, event_type (piodalan/hari_raya/persembahyangan), location, is_recurring, recurrence_rule`
- Halaman `/kalender` dengan view bulanan/list
- Widget "Acara Mendatang" di homepage
- ICS export (`/api/v1/events/calendar.ics`) → user bisa subscribe di Google Calendar
- Admin CRUD di `/admin/events`

**File:**
- `migrations/0011_create_events.sql`
- `worker/routes/events.ts`
- `src/pages/CalendarPage.tsx`
- `src/pages/admin/AdminEventsPage.tsx`
- `shared/types.ts` (interface `CalendarEvent`)

---

### 7. Audio Player untuk Mantra/Kidung/Dharma Wacana
**Impact:** Diferensiasi konten, value spiritual · **Effort:** ~3 hari

- Tabel `audio_tracks`: `id, title, category, audio_key (R2), duration, description, slug`
- Kategori: Mantra, Kidung, Dharma Wacana, Gamelan
- Persistent player di bottom (Zustand store) — tetap play saat navigate antar halaman
- Streaming via `/api/v1/audio/:slug/stream` dengan Range request support (sama seperti PDF)
- Halaman `/audio` dengan filter kategori

**File:**
- `migrations/0012_create_audio.sql`
- `worker/routes/audio.ts`
- `src/components/audio/PersistentAudioPlayer.tsx`
- `src/store/audio-store.ts` (Zustand)
- `src/pages/AudioLibraryPage.tsx`
- `src/pages/admin/AdminAudioPage.tsx`

---

### 8. Newsletter / Email Subscription
**Impact:** Re-engagement channel · **Effort:** ~2 hari

- Form subscribe email di footer
- Tabel `subscribers`: `id, email, subscribed_at, is_verified, unsubscribe_token`
- Double opt-in: kirim email konfirmasi
- Notifikasi otomatis saat artikel baru publish (bisa pakai Cloudflare Queue + scheduled worker)
- Email service: **Resend** (free tier 3k/bulan) atau **Cloudflare Email Workers**

**File:**
- `migrations/0013_create_subscribers.sql`
- `worker/routes/subscribers.ts`
- `worker/email-templates/` (HTML templates)
- `src/components/NewsletterForm.tsx`

**Catatan keamanan:** Rate limit endpoint subscribe, validasi email, double opt-in wajib (anti spam).

---

### 9. Donasi / Punia Online
**Impact:** Operasional pura · **Effort:** Variatif (~2-5 hari)

**Tier 1 (simple, ~1 hari):**
- Halaman `/donasi` dengan QRIS statis (image) + nomor rekening + copy button
- FAQ donasi

**Tier 2 (online payment, ~5 hari):**
- Integrasi **Midtrans Snap** atau **Xendit** untuk QRIS dinamis + e-wallet
- Tabel `donations`: tracking transaksi
- Webhook handler untuk update status pembayaran
- Halaman transparansi: total terkumpul (opsional, dengan persetujuan pengurus)

**File:**
- `src/pages/DonationPage.tsx`
- `worker/routes/donations.ts` (untuk Tier 2)
- `migrations/0014_create_donations.sql`

---

## 🛠️ Quality of Life

### 10. Dark Mode Toggle
**Impact:** UX modern · **Effort:** ~半 hari

- `src/hooks/use-theme.ts` sudah ada — tinggal hubungkan ke UI toggle di header
- Tailwind sudah support `dark:` variant
- Audit semua page untuk pastikan kontras OK di dark mode
- Disqus auto-switch via `colorScheme` prop

**File:**
- `src/components/ThemeToggle.tsx`
- Audit `src/components/Header.tsx`, `Footer.tsx`, kartu konten

---

### 11. Reading Time Estimate
**Impact:** Reader expectation · **Effort:** ~半 hari

- Hitung di backend saat artikel di-save: `Math.ceil(wordCount / 200)` menit
- Kolom baru `reading_time_minutes` di tabel `articles`
- Tampil di header artikel: "📖 5 menit baca"

---

### 12. Sitemap Dynamic + RSS Feed
**Impact:** SEO ↑, content syndication · **Effort:** ~半 hari

- Endpoint `/sitemap.xml` — generate dari D1 (artikel + buku + halaman static)
- Endpoint `/rss.xml` — RSS 2.0 feed untuk artikel
- Submit sitemap ke Google Search Console

**File:**
- `worker/routes/seo.ts`

---

### 13. i18n: Bahasa Bali / English
**Impact:** Reach lebih luas · **Effort:** ~1 minggu

- `react-i18next` untuk multi-bahasa UI
- Bahasa Bali (`ban`) untuk konten dharma autentik
- English (`en`) untuk reach internasional (turis, diaspora)
- Per-artikel translation: kolom `language` di tabel articles, atau tabel `article_translations`

**Catatan:** Effort tinggi karena perlu translate semua copy + konten. Pertimbangkan AI translation (Cloudflare Workers AI) sebagai bantuan awal yang di-review manual.

---

## 🐛 Technical Debt yang Worth Diaddress

Berdasarkan `code_review_buku_digital.md`:

### 14. PDF Auth via Presigned URL
**Impact:** Security + reliability · **Effort:** ~1 hari

- Saat ini PDF reader pakai `withCredentials` yang tidak reliable di pdf.js worker context
- **Solusi:** Generate short-lived presigned URL R2 untuk PDF private
- Endpoint baru: `POST /api/v1/books/:slug/presigned-url` (return URL valid 5 menit)
- Frontend: panggil endpoint ini dulu, baru pass URL ke `pdfjsLib.getDocument`

---

### 15. Rate Limiting untuk Endpoint Public
**Impact:** Anti-abuse · **Effort:** ~半 hari

- Tabel `rate_limits` sudah ada (migration 0003)
- Apply ke endpoint sensitif: `/auth/login`, `/subscribers`, `/donations`, AI summary
- Library: bisa custom Hono middleware

---

## 📊 Suggested Prioritization (3 Bulan ke Depan)

### Bulan 1 — Engagement & Discovery
- Bookmark di PDF Reader
- Full-text search Cmd+K
- Related articles & books
- Reading time estimate

### Bulan 2 — Retention & Reach
- PWA + Offline mode
- Admin analytics dashboard
- Newsletter subscription
- Sitemap + RSS

### Bulan 3 — Komunitas & Sustainability
- Kalender piodalan
- Audio player
- Donasi online (Tier 1, lalu Tier 2)
- Dark mode toggle

---

## 💡 Catatan Implementasi

- **Selalu cek dokumentasi terbaru** dengan Firecrawl sebelum implementasi (Tailwind V3, Hono, dsb.)
- **Migration order matters** — gunakan nomor berurutan dan test idempotency
- **Test di production-like environment** (`bun preview`) sebelum deploy
- **Update `AGENTS.md` & `CHANGELOG.md`** setiap fitur major selesai
- Pertahankan disiplin: max 600 LOC per file, tidak ada `any`, lint clean
