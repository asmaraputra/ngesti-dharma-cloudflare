# Design System — Pura Ngesti Dharma

Single source of truth for brand identity, design tokens, information architecture, motion language, and SEO baseline. Read this before any design or UI work.

## Contents

1. [Brand Tokens](#brand-tokens)
2. [Information Architecture](#information-architecture)
3. [Patterns to Preserve](#patterns-to-preserve)
4. [Motion Language](#motion-language)
5. [SEO Baseline](#seo-baseline)
6. [Dial Readings](#dial-readings)
7. [Known Issues](#known-issues)

---

## Brand Tokens

### Colors — Tailwind Brand Tokens (`tailwind.config.js`)

| Token | Hex | Usage |
|-------|-----|-------|
| `brand-background` | `#F9F5EE` | Body background (warm beige) |
| `brand-surface` | `#FFFCF6` | Cards, panels, header on scroll |
| `brand-surface-muted` | `#F2E9D9` | Alt section background |
| `brand-text` | `#231C15` | Body text (charcoal-brown) |
| `brand-text-muted` | `#65574B` | Secondary text |
| `brand-primary` | `#780000` | Deep maroon — cultural maximalist; **teks/link yang bisa dibaca di latar terang** (10.7:1 AA) |
| `brand-primary-hover` | `#5E0000` | Maroon hover |
| `brand-accent` | `#B88A1F` | Gold — **permukaan tombol CTA, ornamen, dan teks di latar gelap** (5.6:1 di `brand-deep`). Bukan untuk teks kecil di latar terang (2.9:1 gagal AA) |
| `brand-accent-hover` | `#9B7317` | Gold hover |
| `brand-saffron` | `#C26A1B` | Padma ornament, dividers, teks di latar gelap |
| `brand-deep` | `#1f1712` | Cokelat-arang — panel gelap immersive (footer, reader chrome, hero gelap) |
| `brand-ink` | `#780000` | Alias for `brand-primary` |

### Colors — CSS Variables (`src/index.css`)

| Variable | HSL | Maps to |
|----------|-----|---------|
| `--background` | `60 33% 96%` | Beige (shadcn `background`) |
| `--foreground` | `0 0% 13%` | Charcoal (shadcn `foreground`) |
| `--primary` | `45 68% 52%` | Gold (shadcn `primary`) |
| `--primary-foreground` | `0 0% 13%` | Charcoal on gold |
| `--ring` | `45 68% 52%` | Focus ring (gold) |
| `--radius` | `0.5rem` | Base border radius |
| `--muted` | `0 0% 96.1%` | Muted background |
| `--muted-foreground` | `0 0% 45.1%` | Muted text |
| `--border` | `0 0% 89.8%` | Border color |
| `--card` | `0 0% 100%` | Card background |
| `--destructive` | `0 84.2% 60.2%` | Error/destructive |

**Dark mode**: tidak dipakai — situs light-only (variabel `.dark` dan `ThemeToggle` dihapus).

### Typography

| Stack | Font Family | Usage |
|-------|-------------|-------|
| `font-sans` (body) | Lora, Georgia, Cambria, Times New Roman, serif | All body text, UI labels |
| `font-display` | Cormorant Garamond, Playfair Display, Georgia, serif | Headings, logo, section titles |
| `font-mono` | JetBrains Mono, Fira Code, Consolas, monospace | Code blocks only |

Body: `line-height: 1.6`, `font-feature-settings: "kern", "liga"`, `text-rendering: optimizeLegibility`.

### Custom Font Sizes

| Token | Size | Line Height | Letter Spacing |
|-------|------|-------------|----------------|
| `text-2xs` | 0.625rem | 0.75rem | — |
| `text-3xl` | 1.875rem | 2.25rem | -0.02em |
| `text-4xl` | 2.25rem | 2.5rem | -0.02em |
| `text-5xl` | 3rem | 1.1 | -0.02em |
| `text-6xl` | 3.75rem | 1.1 | -0.02em |
| `text-7xl` | 4.5rem | 1.1 | -0.02em |
| `text-8xl` | 6rem | 1 | -0.03em |
| `text-9xl` | 8rem | 1 | -0.03em |

### Radii

| Token | Value |
|-------|-------|
| `--radius` | `0.5rem` (shadcn base) |
| `rounded-sm` | `calc(var(--radius) - 4px)` |
| `rounded-md` | `calc(var(--radius) - 2px)` |
| `rounded-lg` | `var(--radius)` |
| `rounded-4xl` | `2rem` |
| `rounded-5xl` | `2.5rem` |

### Spacing

| Token | Value | Usage |
|-------|-------|-------|
| `spacing-18` | 4.5rem | Large section gap |
| `spacing-72` | 18rem | Max sidebar width |
| `spacing-84` | 21rem | |
| `spacing-96` | 24rem | |
| `spacing-128` | 32rem | |
| `spacing-touch` | 44px | Min touch target |
| `min-h-touch` | 44px | Button min height |
| `min-w-touch` | 44px | Button min width |

### Container

Single source: `src/components/Container.tsx`

```
px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48
```

Always use `<Container>` — never re-type padding per section.

### Background Treatment

Body uses layered radial gradients (gold + maroon) with `background-attachment: scroll` (not `fixed` — fixed attachment recomposites every scroll frame):

```css
background-image:
  radial-gradient(circle at 12% -8%, rgba(184, 138, 31, 0.14), transparent 40%),
  radial-gradient(circle at 92% 0%, rgba(120, 0, 0, 0.06), transparent 34%),
  linear-gradient(180deg, #fffdf8 0%, #f9f5ee 100%);
```

---

## Information Architecture

### Page Tree & Routes (`src/main.tsx`)

| Route | Page | Layout |
|-------|------|--------|
| `/` | HomePage | Public (header + footer) |
| `/blog` | BlogPage | Public |
| `/blog/:slug` | ArticlePage | Public |
| `/gallery` | GalleryPage | Public |
| `/buku` | BooksPage | Public |
| `/buku/offline` | OfflineBooksPage | Public |
| `/buku/:slug` | BookReaderPage | Immersive (no header/footer) |
| `/about` | AboutPage | Public |
| `/admin/login` | AdminLoginPage | Public |
| `/admin/` | AdminDashboardPage | Protected + admin shell |
| `/admin/dashboard` | AdminDashboardPage | Protected + admin shell |
| `/admin/new-article` | ArticleEditorPage | Protected + admin shell |
| `/admin/edit-article/:slug` | ArticleEditorPage | Protected + admin shell |
| `/admin/gallery` | AdminGalleryPage | Protected + admin shell |
| `/admin/books` | AdminBooksPage | Protected + admin shell |
| `/admin/analytics` | AdminAnalyticsPage | Protected + admin shell |
| `/admin/errors` | AdminErrorsPage | Protected + admin shell |
| `/admin/storage` | AdminStoragePage | Protected + admin shell — browse/hapus object R2 |

### Admin Shell

Semua route admin ter-proteksi dibungkus `AdminLayout` (`src/components/admin/AdminLayout.tsx`) — sidebar kiri 240px di desktop (sticky, `bg-brand-surface`, item aktif `bg-brand-accent/15`), drawer `Sheet` di mobile via top bar. Logout & link Beranda tinggal di footer sidebar. Header halaman distandarkan lewat `AdminPageHeader` (`src/components/admin/AdminPageHeader.tsx`): `title` + `description` + slot `actions` untuk CTA.

```
AdminLayout (sidebar + <Outlet/>)
  └── <Container className="py-6"> … </Container>
```

- `ArticleEditorPage` memakai sticky action bar sendiri (`sticky top-0 z-30`) berisi judul + badge status + tombol Simpan Draft/Publikasikan — menggantikan `AdminPageHeader` agar aksi tetap terlihat saat scroll form panjang. Tombol submit memakai atribut `form="article-editor-form"`.
- `AdminLoginPage`: hybrid Ritual Soft + gate card. Desktop: panel kiri `bg-brand-deep` (vignette, lattice lotus gold, hairline accent, tagline lega). Form kanan: card `bg-brand-surface` mengambang (corner flourish gold, border accent, shadow soft), password + toggle lihat, blok Verifikasi reCAPTCHA. Mobile: logo di atas + card yang sama.
- Aksen warna: satu aksen `brand-accent` untuk semua ikon/stat; hijau/amber hanya untuk status semantik (mis. badge on/off penyimpanan, ikon peringatan).

Admin copy (labels, errors, form validation) is **Indonesian** — distinct from public-site voice (see § Copy Voice).

### Navigation Labels (`src/components/SiteHeader.tsx`)

These labels **must not change** without explicit approval:

| Label | Route |
|-------|-------|
| Home | `/` |
| Blog | `/blog` |
| Gallery | `/gallery` |
| Buku | `/buku` |
| About | `/about` |

### Header Behavior

- Sticky, hides on scroll-down, shows on scroll-up
- On scroll > 10px: background blur + border + shadow
- Mobile: Sheet (drawer) with `text-xl` nav links
- Active link: `bg-brand-accent/15 text-brand-text font-semibold`
- Site icon via Cloudflare Image Transform: `Icon-Site-Gold.png`

### Footer (`src/components/SiteFooter.tsx`)

- Logo + tagline: "Menjaga tradisi, merawat spiritualitas."
- Social: Twitter/X, Instagram, Facebook (inline SVG, no brand icon lib)
- Contact: address, `sekretariat@ngesti-dharma.com`, Google Maps link
- Copyright: dynamic year

### Immersive Mode

`/buku/:slug` and `/admin/*` bypass `SiteHeader` and `SiteFooter` (see `RootLayout.tsx` `isImmersive`).

### Conversion Paths

1. **Home -> About**: Hero CTA "Pelajari Lebih Lanjut" -> `/about`
2. **Home -> Article**: Section "Artikel & Wawasan" -> `/blog/:slug`
3. **Home -> Gallery**: Masonry preview -> lightbox -> "Lihat Galeri Selengkapnya" -> `/gallery`
4. **Home -> Location**: Map section -> "Buka Rute di Google Maps"
5. **Home -> Buku**: "Pustaka Digital" section (compact thumbnail grid) -> `/buku`

---

## Patterns to Preserve

### A. Padma (Lotus) Ornament

The 8-petal lotus motif is the **signature visual identity** of this site. It appears in:

- **`SectionHeading`** (`src/components/SectionHeading.tsx`): Small lotus SVG flanked by `bg-brand-saffron/50` lines under heading text
- **`OrnamentalDivider`** (`src/components/OrnamentalDivider.tsx`):
  - `variant="ornate"`: Full lotus mandala (32x32 viewBox) with outer 8 petals, inner diamond ring, centre circle
  - `variant="simple"`: Diamond + line pattern

### B. Hero (Homepage)

- Background: slideshow dari `GET /api/v1/hero-backgrounds` (R2 `body/hero-bgn/`); crossfade 5 detik via `<img loading="eager">` + opacity, tetap aktif saat OS memakai reduced motion
- Fallback: `HERO_IMAGE_URL` di `src/components/home/constants.ts` (`hero-pura-ngestidharma.avif`)
- Layout: `min-h-svh`, full-bleed, header transparan di `/` sampai scroll
- Konten: headline `font-display` `text-4xl..lg:text-7xl`, tanpa ornamen Padma (headline lebih atas)
- Tagline voice: puitis, formal Indonesian

### C. Gallery Patterns

- **Homepage:** custom 12-column grid with 7 asymmetric tile positions (`HOME_GALLERY_MASONRY` in `HomeGallerySection.tsx`); click -> lazy-loaded `HomeLightbox`.
- **Full Gallery desktop:** editorial header + five random top moments in `ExpandableGallery`; collection stays collapsed until “Lihat Semua Momen” is clicked.
- **Full Gallery collection:** visible immediately on mobile and revealed via CTA on desktop; use a regular square grid (2 columns mobile, 3 tablet, 4 desktop).
- **Pagination:** numbered pages, 10 photos per request; use a five-number window + ellipsis/first/last for large collections. Do not append all pages into memory.
- These asymmetric patterns are dynamic and non-generic — preserve.

### D. Copy Voice

- **Headings/taglines**: Formal-puitis Indonesian ("Menjaga Api Spiritualitas, Merawat Warisan Budaya")
- **Public UI labels**: Casual Indonesian ("Muat Lebih Banyak", "Pelajari Lebih Lanjut", "Coba Lagi")
- **Admin UI**: Practical Indonesian throughout (`src/pages/admin/*`, `src/components/admin/*`): form labels, validation messages, uploaders, analytics/errors dashboards
- **Cultural vocabulary**: "Dharma", "Ida Sang Hyang Widhi Wasa", "Satya", "Dana", "Bhakti", "gotong royong"
- **No em dash (`—`) in user-facing copy** (public, admin, SEO, toast, API error string). Prefer `.` / `,` / `:` / parentheses. Empty-cell placeholder `—` and range en-dash `–` (e.g. `1–3`) are OK.

### E. OptimizedImage + Cloudflare Transform

- All images through `OptimizedImage` (`src/components/OptimizedImage.tsx`)
- Auto format (AVIF/WebP), responsive srcset, lazy loading, skeleton placeholder while loading
- Load reveal: opacity fade only (no CSS `filter: blur` / scale — cheaper during scroll decode)
- Priority images: eager load + `fetchpriority="high"` (lowercase for React 18)
- Fallback timeout: 3s (priority) / 8s (lazy)
- Max retries: 2

### F. Section Heading Pattern

```tsx
<SectionHeading as="h2" center decorated>
  Heading Text
</SectionHeading>
```

- Default: `text-4xl md:text-5xl font-display text-brand-text mb-3 tracking-tight leading-[1.06]`
- Padma ornament auto-appended when `decorated=true`
- **Eyebrow restraint (homepage)**: maks ~1 Padma per 3 section — Gallery & Location pakai `decorated={false}`; Pustaka Digital pakai heading kiri custom (tanpa `SectionHeading`)

### G. Home — Artikel & Pustaka (redesign)

**Artikel & Wawasan** (`HomeArticlesSection.tsx`):
- Layout 2-kolom: featured kiri (gambar besar + badge Featured + judul overlay) + daftar kanan (thumbnail + judul + tanggal + “Baca →”)
- Eyebrow emas “Artikel & Wawasan”, H2 “Renungan & Wawasan”, CTA underline “Lihat semua artikel”
- 1 featured + sisa list (limit default 4)

**Pustaka Digital** (`HomeBooksSection.tsx`):
- Copy kiri (pill label, H2 “Buku & Naskah Suci”, CTA full “Buka Pustaka” + outline “Baca Offline”)
- Kanan: cascade cover miring (max 4), tiap cover link ke `/buku/:slug`

**Hari Suci** (`UpcomingEventsSection.tsx`):
- Bukan carousel kartu padat — **timeline peziarah** horizontal
- Kiri: eyebrow emas “Hari Suci”, H2 “Langkah Ritual Selanjutnya”, panel detail aktif (nama + deskripsi + chip status)
- Kanan: Embla snap (`align: center`); waypoint (dot + tanggal + nama); garis progress **ujungnya = pusat node aktif** (measure `getBoundingClientRect` + interpolasi antar snap saat drag); node aktif membesar + bar maroon
- Interaksi: swipe, ketuk node, prev/next, dots; drag = progress instant, settle/click = transition 300ms; hormati `motion-reduce`
- **Panel detail bertukar pada event `select`, bukan `settle`** (`use-timeline-rails.ts`). `settle` menunggu pegas Embla berhenti, jadi kartu tertinggal di belakang node. `settle` tetap dipasang untuk kasus snap-back (drag dilepas sebelum ambang, tidak pernah memicu `select`).
- Animasi tukar: `animate-detail-swap` (200ms, `translateY(6px)`), bukan `animate-fade-in-up` (800ms). Ini pertukaran konten frekuensi tinggi yang harus mengikuti kecepatan swipe, bukan entrance sekali jalan.
- Wrapper beranimasi berada **di dalam** elemen `aria-live="polite"`; region-nya sendiri tidak pernah di-remount, karena live region yang ikut diganti tidak diumumkan dengan andal. Diikat tes di `__tests__/UpcomingEventsSection.test.tsx`.

---

## Motion Language

Shared entrance motion is defined in `src/lib/motion.ts`. Component-specific exceptions must be documented below.

| Export | Type | Details |
|--------|------|---------|
| `entranceTransition` | `Transition` | `{ duration: 0.6, ease: 'easeOut' }` — global standard |
| `fadeUp` | Variants | `opacity 0->1, y 20->0, viewport once, amount 0.25` |
| `fadeDown` | Variants | `opacity 0->1, y -20->0, viewport once, amount 0.3` |
| `staggerContainer` | Variants | `staggerChildren: 0.1` |
| `staggerItem` | Variants | `y 20->0, opacity 0->1, duration 0.5, easeOut` |

### Interactive state changes (hover, press, focus)

Entrance motion (above) and interactive state motion are separate systems. Interactive changes use CSS transitions, never keyframes, so they can be interrupted mid-flight.

| Rule | Value |
|------|-------|
| Easing | `ease-smooth` = `cubic-bezier(0.2, 0, 0, 1)` (`tailwind.config.js` → `transitionTimingFunction`) |
| Duration | 200ms color/border, 300ms hover lift, 500ms image zoom & progress bars |
| Press feedback | `active:scale-[0.96]` — never below `0.95` |
| Properties | Always explicit (`transition-[transform,box-shadow]`). **Never `transition-all`** |
| Numbers | Any dynamically updating digit gets `tabular-nums` |

Elevation on hover: `shadow-soft` → `shadow-elegant`. Do not use raw `shadow-lg` / `shadow-xl` on brand surfaces.

Images carry a `1px` hairline via `.image-edge` (`src/index.css`), applied by `OptimizedImage` and `.prose img`. The colour is pure black at 10% opacity, never a tinted neutral.

### Rules

- Duration: always 600ms for entrances, 500ms for stagger items
- Easing: `easeOut` for entrances; `ease-smooth` for interactive state changes (no spring)
- Viewport: `once: true` — animations do not replay on scroll-back
- Header hide-on-scroll is the only complex motion (framer-motion `motion.header`)
- Hero slideshow tetap berotasi setiap 5 detik meski OS mengaktifkan reduced motion
- **Gallery exception:** `gallery-animation.tsx` directly interpolates numeric `flexGrow` targets with Motion for 500ms using `easeInOut`; keyboard focus mirrors hover and `useReducedMotion()` disables panel/overlay transitions.
- **Toast exception:** app notifications use `goey-toast` morph (spring presets). Prefer global `preset="smooth"`. Do not reintroduce raw `sonner` Toaster.

### Custom Animations (`tailwind.config.js`)

| Name | Duration | Usage |
|------|----------|-------|
| `fade-in` | 0.6s ease-out | Generic |
| `fade-in-up` | 0.8s cubic-bezier(0.16,1,0.3,1) | Hero entrance |
| `slide-up` | 0.4s ease-out | |
| `scale-in` | 0.3s ease-out | |
| `shimmer` | 2s infinite | Skeleton loaders |
| `glow` | 2s ease-in-out infinite | Widget accent |
| `float` | 4s ease-in-out infinite | Widget accent |
| `marquee` | 30s linear infinite | (if used) |

---

## SEO Baseline

### Configuration (`src/lib/seo-config.ts` + `worker/lib/seo-meta.ts`)

| Constant | Value |
|----------|-------|
| `SITE_URL` | `https://ngesti-dharma.com` |
| `SITE_NAME` | `Pura Ngesti Dharma` |
| `TITLE_SUFFIX` | ` - Pura Ngesti Dharma` (hyphen; keep client + SSR in sync) |
| `DEFAULT_DESCRIPTION` | "Pura Ngesti Dharma Sumberjo - Tempat suci umat Hindu di Banyuwangi, Jawa Timur. Temukan kedamaian, pelajari tradisi, dan jadilah bagian dari komunitas kami." |
| `DEFAULT_OG_IMAGE` | `https://img.ngesti-dharma.com/body/Sunrise-NgestiDharma.webp` |
| `DEFAULT_LOCALE` | `id_ID` |
| Title clamp | ≤60 chars (SSR `clampMetaText` / `buildPageTitle`) |
| Description clamp | ≤160 chars (SSR) |

### Title Pattern

```
{Page Title} - Pura Ngesti Dharma
```

Home uses absolute title: `Pura Ngesti Dharma - Tempat Suci Spiritual`. Home H1: **Pura Ngesti Dharma** (tagline “Keheningan Dalam Dharma” is subtitle).

### Canonical URLs

- Built via `buildCanonical(path)` in `src/lib/seo-config.ts`
- Root `/` stays as `/`
- All other paths: trailing slashes stripped

### Structured Data (JSON-LD)

| Schema | Client factory | SSR (`worker/lib/json-ld.ts`) |
|--------|----------------|------------------------------|
| Organization + PlaceOfWorship | `organizationSchema()` on HomePage | home `/` |
| BlogPosting | `articleSchema()` on ArticlePage | `/blog/:slug` |
| Book | `bookSchema()` on BookReaderPage | `/buku/:slug` |
| BreadcrumbList | `breadcrumbSchema()` on Article/Book pages | article + book routes |

SSR injects `<script type="application/ld+json">` via `injectSeoMeta` so bots that skip JS still see schema.

### Crawlable shell (bots without JS)

`injectSeoMeta` (`worker/lib/inject-seo.ts`) also fills `#root` with a short HTML main: **H1**, meta description + one paragraph, internal nav (Home / Blog / Gallery / Buku / About), and OG image with **alt**. React `createRoot` replaces `#root` on mount. Static fallback lives in `index.html`. `hero-lcp` gets a real `alt` (not empty).

### Ranking Routes (must not change URL structure)

| Route | Primary Keywords |
|-------|-----------------|
| `/` | "Pura Ngesti Dharma", "pura Banyuwangi" |
| `/blog` | Blog landing, artikel kategori |
| `/blog/:slug` | Long-tail artikel (kegiatan, budaya, renungan) |
| `/gallery` | Image search, galeri pura |
| `/buku` | Koleksi buku Hindu |
| `/buku/:slug` | Individual book SEO |
| `/about` | Entity info, E-E-A-T signal |

### Anchor Text (must not change)

- Nav: "Home", "Blog", "Gallery", "Buku", "About"
- CTA: "Pelajari Lebih Lanjut", "Muat Lebih Banyak", "Muat Lebih Banyak Artikel", "Buka Rute di Google Maps", "Lihat Galeri Selengkapnya", "Coba Lagi"
- Footer tagline: "Menjaga tradisi, merawat spiritualitas."
- Skip link: "Lompat ke konten utama"

### Robots

- Default: `index, follow`
- Offline page (`/buku/offline`): `noindex, nofollow`

### `<SEO>` Component (`src/components/SEO.tsx`)

Drop-in usage at top of any page:

```tsx
<SEO
  title="Page Title"
  description="Page description"
  canonical="/page-path"
  ogImage="https://..."
  ogType="website"
/>
```

---

## Dial Readings

Inferred from current codebase state. Use as baseline for design decisions.

| Dial | Reading | Notes |
|------|---------|-------|
| `DESIGN_VARIANCE` | 6/10 (Moderate-High) | Strong unique identity (Padma, cultural tokens, serif stack) but mixed with unaligned shadcn defaults |
| `MOTION_INTENSITY` | 4/10 (Low-Moderate) | Fade-up/down + stagger + scroll-reveal applied consistently across all public pages. Appropriate for religious/spiritual audience — do not increase further |
| `VISUAL_DENSITY` | 5/10 (Moderate) | Homepage has 6 sections (hero, articles, buku, gallery, location, lightbox) with consistent 3-tier spacing. Gallery masonry is visually dense but each tile breathes. Admin lebih rapat (6/10): sidebar + tabel padat |

---

## Known Issues

Issues identified during Section 11.B audit. Issues marked **[RESOLVED]** were fixed in Step 2.

| # | Issue | Severity | Location |
|---|-------|----------|----------|
| 1 | Token conflict: shadcn `primary` (gold `45 68% 52%`) vs Tailwind `brand-primary` (maroon `#780000`) — two different "primary" systems | High | `tailwind.config.js`, `src/index.css` |
| ~~2~~ | ~~`index.html` title uses hyphen (`-`), `seo-config.ts` TITLE_SUFFIX uses em-dash (`—`) — inconsistent~~ **[RESOLVED]** | ~~Medium~~ | `index.html`, `src/lib/seo-config.ts` |
| ~~3~~ | ~~AboutPage uses `text-gray-700` / `text-gray-200` instead of `brand-text-muted` / brand tokens~~ **[RESOLVED]** | ~~Medium~~ | `src/pages/AboutPage.tsx` |
| ~~4~~ | ~~Button default variant (`bg-primary`) and Card default (`rounded-xl`) not aligned with brand~~ **[RESOLVED]** — `button.tsx` pakai `bg-brand-accent`; `card.tsx` default `rounded-lg` | ~~Medium~~ | `src/components/ui/button.tsx`, `src/components/ui/card.tsx` |
| ~~5~~ | ~~Section spacing inconsistent: `py-20 md:py-28`, `py-16 sm:py-20 md:py-28`, `py-20 sm:py-28 md:py-40 lg:py-48` — no standard token~~ **[RESOLVED]** — Standardized ke 3-tier: hero `py-20 md:py-32`, standard `py-16 md:py-24`, compact `py-12 md:py-16` | ~~Low~~ | All pages |
| ~~6~~ | ~~Dark mode half-baked~~ **[RESOLVED]** — light-only; hapus `ThemeProvider`, `ThemeToggle`, `.dark` vars | ~~Low~~ | `src/main.tsx`, `src/index.css` |
| ~~7~~ | ~~Footer Google Maps URL `https://maps.app.goo.gl/YqKqH9JvJvVzJvJv7` looks like placeholder (repetitive `JvJvJv`)~~ **[RESOLVED]** — URL diperbaiki ke `https://maps.app.goo.gl/1EJ7Ut9sCFP8bN2YA` | ~~Medium~~ | `src/components/SiteFooter.tsx`, `src/pages/HomePage.tsx` |
| ~~8~~ | ~~No "Buku" section on homepage — gap in conversion path from home to books~~ **[RESOLVED]** — "Pustaka Digital" section ditambahkan ke HomePage | ~~Low~~ | `src/pages/HomePage.tsx` |
| ~~9~~ | ~~45 shadcn/ui components installed — many unused~~ **[RESOLVED]** — 28 komponen tidak terpakai dihapus; 18 tersisa | ~~Low~~ | `src/components/ui/` |
| ~~10~~ | ~~Admin pages used `stone-*` / `bg-stone-100` instead of brand tokens; no `<Container>`~~ **[RESOLVED]** — admin audit: `bg-brand-background`, brand text tokens, `<Container>` on 6 halaman + `MobilePreview` | ~~Medium~~ | `src/pages/admin/*`, `src/components/admin/MobilePreview.tsx` |

---

## Maintenance

**When to update this file:**
- Brand color, font, or token changes
- New page route added or route renamed
- Navigation labels changed
- Motion language modified (`src/lib/motion.ts`)
- SEO pattern changed (title suffix, canonical rules, structured data)
- Known issue resolved or new issue discovered

**Do not** create separate `DESIGN_*.md` files. This is the single source — update in place.
