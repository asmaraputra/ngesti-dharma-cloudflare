### KONTEKS PROJECT

**Project**: Pura Ngesti Dharma — Website pura Hindu di Banyuwangi
**Stack**: React (Vite) on Cloudflare Workers (Hono) + Tailwind CSS v3 + shadcn/ui + framer-motion + TanStack Query
**Location**: `D:\coding\ngesti-dharma-cloudflare`
**Repo root reference docs**: `AGENTS.md`, `ARCHITECTURE.md`, `SCHEMA.md`, `DESIGN.md`, `CHANGELOG.md`

### WAJIB BACA SEBELUM MULAI

1. **`DESIGN.md`** — Single source of truth untuk brand tokens, IA, patterns, motion, SEO baseline, dial readings, known issues. Baca seluruh file ini terlebih dahulu.
2. **`AGENTS.md`** — Coding rules, constraints, exceptions. Perhatikan: NO documentation files (kecuali 4 root-level docs), NO dev server, verification commands: `bun lint`, `bun build`.
3. **`src/lib/motion.ts`** — Motion language (fadeUp, fadeDown, staggerContainer, staggerItem, entranceTransition).
4. **`src/components/SectionHeading.tsx`** — Padma ornament component (signature cultural identity, PRESERVE).
5. **`src/components/OrnamentalDivider.tsx`** — Ornamental divider dengan Padma motif (PRESERVE).

### STATUS WORKFLOW SEBELUMNYA

**Step 1 (Audit)**: SELESAI. Brand tokens, IA, patterns, dial readings, SEO baseline terdokumentasi di `DESIGN.md`.

**Step 2 (Preserve Mode + Modernization Levers)**: SELESAI. 4 lever diterapkan:
1. Gold accent unification — `brand-accent` #B88A1F sebagai accent tunggal, shadcn `--primary` sudah gold (HSL 45 68% 52%). Maroon `brand-primary` #780000 tetap untuk penggunaan eksplisit (hero overlay, footer, map icon).
2. Buku section ditambahkan di HomePage setelah Articles section (compact thumbnail grid, link ke `/buku`).
3. Google Maps URL diperbaiki: placeholder → `https://maps.app.goo.gl/1EJ7Ut9sCFP8bN2YA` (HomePage + SiteFooter).
4. Border-radius standardization: BlogPage `rounded-none sm:rounded-2xl md:rounded-3xl` → `rounded-xl`.

**Issues yang sudah RESOLVED di Step 2**: #2 (em-dash consistency), #3 (AboutPage gray tokens), #7 (Google Maps URL), #8 (Buku section di homepage).

### STEP 3: TARGETED EVOLUTION (LEVERS 1-4)

Berdasarkan Section 11.E, project ini masuk kategori **targeted evolution** (IA, content, dan SEO sound). Fokus pada Levers 1-4 dari Section 11.D:

#### Lever 1: Typography Refresh
- Audit semua pages untuk konsistensi typography. Pastikan:
  - `font-display` (Cormorant Garamond/Playfair Display) digunakan untuk ALL headings (h1-h3)
  - `font-sans` (Lora) digunakan untuk body text
  - Heading sizes konsisten: `text-4xl md:text-5xl` untuk section headings, `text-5xl md:text-6xl` untuk hero
  - Periksa apakah ada halaman yang masih menggunakan default sans-serif untuk heading

#### Lever 2: Spacing & Rhythm
- Standardisasi section spacing. Current state (dari DESIGN.md issue #5):
  - `py-20 md:py-28` (beberapa sections)
  - `py-16 sm:py-20 md:py-28` (beberapa sections)  
  - `py-20 sm:py-28 md:py-40 lg:py-48` (hero/gallery)
- Proposal: standarkan ke **3 tier**:
  - Hero/featured: `py-20 md:py-32`
  - Standard section: `py-16 md:py-24`
  - Compact section: `py-12 md:py-16`
- Audit semua page files dan terapkan konsisten

#### Lever 3: Color Recalibration
- Issue #1 (token conflict) sudah resolved by decision — gold adalah primary, maroon untuk explicit uses
- Audit: pastikan tidak ada `text-gray-*` atau `bg-gray-*` yang tersisa di komponen non-admin
- Pastikan `brand-text-muted` digunakan konsisten untuk secondary text
- Periksa apakah ada warna yang tidak berasal dari brand palette

#### Lever 4: Motion Layer
- Current MOTION_INTENSITY: 4/10 (Low-Moderate)
- Tambahkan scroll-reveal halus pada sections yang belum punya:
  - GalleryPage: tambah `fadeUp` pada gallery items
  - BooksPage: tambah `fadeUp` pada book cards
  - AboutPage: tambah `fadeUp` pada content blocks
  - ArticlePage: tambah `fadeUp` pada article body sections
- Gunakan pattern yang sudah ada di `src/lib/motion.ts` (fadeUp, staggerContainer, staggerItem)
- JANGAN tambahkan motion pada admin pages (admin sudah functional, tidak perlu decorative motion)
- Honor `prefers-reduced-motion` — framer-motion `whileInView` sudah handle ini jika menggunakan `viewport: { once: true }`

### RULES KHUSUS

1. **PRESERVE Padma ornament** — jangan modifikasi `SectionHeading.tsx` atau `OrnamentalDivider.tsx`
2. **PRESERVE copy voice** — formal-poetic Indonesian untuk headings, casual untuk UI. Jangan rewrite copy.
3. **PRESERVE SEO** — jangan ubah route slugs, nav labels, anchor IDs, meta tags, structured data
4. **PRESERVE admin pages** — tidak ada perubahan di `src/pages/Admin*` atau `src/components/admin/*`
5. **PRESERVE immersive mode** — `/buku/:slug` dan `/admin/*` skip header+footer
6. **NO new dependencies** — gunakan framer-motion yang sudah ada, jangan install GSAP atau library baru
7. **Build verification** — jalankan `bun build` setelah semua perubahan. Harus sukses tanpa error.
8. **Tailwind v3** — project menggunakan Tailwind v3, BUKAN v4. Jangan gunakan `@tailwindcss/postcss`.
9. **Em-dash BAN** — skill melarang em-dash (`—`) di visible text. Gunakan `-` (hyphen) atau `:` atau restruktur kalimat. Periksa `DESIGN.md` untuk konteks. **TAPI**: `seo-config.ts` TITLE_SUFFIX menggunakan em-dash `—` untuk meta title pattern `{Page} — Pura Ngesti Dharma` — ini TIDAK visible di page body, hanya di browser tab. Pertahankan ini untuk SEO consistency.
10. **Pre-Flight Check** — sebelum selesai, jalankan checklist dari Section 14 skill `design-taste-frontend`

### DIAL VALUES (FINAL, dari Step 2)

```
DESIGN_VARIANCE: 6/10  (offset — asymmetric masonry, varied aspect ratios)
MOTION_INTENSITY: 4/10  (low-moderate — fade-up/down + stagger + scroll-reveal)
VISUAL_DENSITY: 5/10    (daily app — standard web app spacing)
```

### FILE STRUCTURE REFERENCE

```
src/
  pages/
    HomePage.tsx       (654 lines — hero, articles, buku, gallery, location)
    BlogPage.tsx       (406 lines — blog list with featured article)
    ArticlePage.tsx    (article detail with sidebar, comments, related)
    GalleryPage.tsx    (gallery grid with lightbox)
    BooksPage.tsx      (375 lines — book cards grid)
    BookReaderPage.tsx (immersive PDF reader)
    AboutPage.tsx      (200 lines — about content)
    OfflineBooksPage.tsx
  components/
    SectionHeading.tsx      (Padma ornament — PRESERVE)
    OrnamentalDivider.tsx   (Padma divider — PRESERVE)
    SiteHeader.tsx          (sticky, hide-on-scroll-down)
    SiteFooter.tsx          (logo, links, map, contact)
    Container.tsx           (max-w wrapper)
    SEO.tsx                 (meta tags)
    JsonLd.tsx              (structured data)
    OptimizedImage.tsx      (Cloudflare Image Transformations)
    LazyGoogleMap.tsx       (lazy-loaded map)
    home/
      HomeLightbox.tsx
      UpcomingEventsSection.tsx
    ui/                     (45 shadcn/ui components)
  lib/
    motion.ts           (fadeUp, fadeDown, staggerContainer, staggerItem)
    seo-config.ts       (SITE_URL, TITLE_SUFFIX, etc.)
    query-keys.ts       (TanStack Query keys)
    api-client.ts       (fetch wrapper)
    structured-data.ts  (JSON-LD schemas)
```

### EKSEKUSI

1. Load skill `design-taste-frontend` terlebih dahulu
2. Baca `DESIGN.md`, `AGENTS.md`, `src/lib/motion.ts`
3. Audit typography (Lever 1) — scan semua page files untuk heading inconsistencies
4. Standardisasi spacing (Lever 2) — terapkan 3-tier spacing pattern
5. Color recalibration (Lever 3) — scan untuk non-brand colors
6. Motion layer (Lever 4) — tambah scroll-reveal pada pages yang belum punya
7. Jalankan `bun build` — verify no errors
8. Update `DESIGN.md` Known Issues table — tandai issues yang resolved
9. Update `CHANGELOG.md` — tambah entry under `[Unreleased]`
10. Pre-Flight Check (Section 14 skill)
11. Laporkan ringkasan perubahan

### BATASAN

- **Jangan** ubah route structure atau nav labels
- **Jangan** ubah SEO meta tags atau structured data
- **Jangan** ubah admin pages
- **Jangan** install dependency baru
- **Jangan** ubah Padma ornament atau cultural motifs
- **Jangan** rewrite copy/content
- **Jangan** jalankan dev server (`bun dev` / `vite`)
- **Jangan** buat file dokumentasi baru (kecuali update `DESIGN.md` dan `CHANGELOG.md`)