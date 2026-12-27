# Design System: Pura Ngesti Dharma

Single source of truth for identity, presentation, existing layouts, motion, and SEO.

## Approved direction

Reference: `ngesti-dharma.pen`, desktop/mobile screens and Design System v1.0. Montserrat, teal, lime details, white surfaces, restrained borders, and pill buttons replace maroon/gold, serif typography, parchment gradients, and repeated Padma ornaments.

This phase changes presentation. Preserve existing grids, content, routes, navigation labels, public features, admin workflows, and reader behavior except for the approved homepage additions below. Do not import extra navigation strips or new routes from the reference.

Approved layout updates are the split homepage hero, centered desktop navigation with a Maps action, compact agenda strip, quick-access cards after the agenda, and Pencil-style footer. The requested admin refresh also adopts the login and all post-login admin layouts described below. Other public page layouts remain unchanged. Hero uses text left/photo right on desktop, stacked below `lg`, and authentic Pura Ngesti Dharma documentation rather than the reference's stock photo.

## Brand tokens

Source: `tailwind.config.js`, Tailwind CSS v3.

| Token | Hex | Use |
|-------|-----|-----|
| `brand-background`, `brand-surface` | `#FFFFFF` | Pages, cards, fields, dialogs |
| `brand-surface-muted` | `#E6EDED` | Muted panels and secondary controls |
| `brand-soft` | `#F2F6F6` | Soft panels/login background |
| `brand-tint` | `#EAF3F3` | Alternate sections and selected items |
| `brand-hero` | `#F1F6F3` | Homepage hero |
| `brand-text` | `#262626` | Body and headings |
| `brand-text-muted` | `#5F6969` | Secondary copy |
| `brand-primary` | `#0A6160` | Buttons, links, header/footer |
| `brand-primary-hover`, `brand-deep` | `#134F4E` | Hover and immersive panels |
| `brand-highlight` | `#A5CF4C` | Decoration/foreground on dark teal |
| `brand-border` | `#D8E2E1` | Hairline borders |
| `brand-inverse-muted` | `#E4EEEE` | Secondary text on teal |

Compatibility aliases preserve component APIs: `brand-accent`, `brand-ink`, and `brand-saffron` map to teal `#0A6160`; `brand-accent-hover` maps to `#134F4E`. Their names no longer imply the old colors. Prefer primary/highlight names for new presentation work.

### Contrast and CSS variables

- Primary buttons use white text on teal, never charcoal on teal.
- Outline buttons use teal text/border on white or a pale tint.
- Lime is decorative on light surfaces; use it as foreground only on dark teal.
- Dark panels use white, inverse-muted, or lime foregrounds, never teal on teal.
- Preserve semantic success/warning/error colors and a visible focus ring with white offset.
- The site remains light-only.

Source: `src/index.css`. shadcn `primary` and Tailwind `brand-primary` share the refreshed identity.

| CSS variable | HSL |
|--------------|-----|
| `--background`, `--card`, `--popover`, `--primary-foreground` | `0 0% 100%` |
| `--foreground`, `--card-foreground`, `--popover-foreground` | `0 0% 15%` |
| `--primary`, `--ring`, `--secondary-foreground`, `--accent-foreground` | `179 81% 21%` |
| `--muted`, `--secondary`, `--accent` | `180 16% 92%` |
| `--muted-foreground` | `180 5% 39%` |
| `--border`, `--input` | `174 15% 87%` |
| `--destructive` | `0 60% 40%` |
| `--destructive-foreground` | `0 0% 98%` |

`--color-brand-*` variables expose matching colors to prose and editor preview. Critical CSS in `index.html`, Worker crawlable shell, and manifest colors must stay aligned.

## Typography

- `font-sans` and `font-display`: Montserrat, Arial, sans-serif. Body uses 400; labels 500/600; headings 700.
- `font-editorial`: zero-latency literary serif stack (`"Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, Cambria, "Times New Roman", serif`) reserved for long-form article prose (18px/1.85 desktop, 17px/1.8 mobile) and reflective quotes, paired with Montserrat headings and UI chrome.
- Variable normal/italic weights 400–700, Latin and Latin Extended, self-hosted in `public/fonts/`. License: `public/fonts/montserrat-OFL.txt`.
- Preload normal Latin only; body and headings share it. Use `font-display: swap`.
- Body: 16px/1.7 for UI and general pages; long-form article prose uses `font-editorial` at 18px/1.85 (`max-w-[68ch]`).
- Homepage hero: fluid 24–32px below `md`, 48px from `md`, line-height 1.22. Mobile description uses 14px with 1.625 line-height, 24px section padding, 20px block gaps, and two equal-width 44px action buttons. Photo height is capped at `clamp(9rem, 30svh, 15rem)` on mobile. Preserve comfortable spacing and allow scrolling on short screens. Shared section headings: 36px mobile/48px desktop, weight 700, line-height 1.22.
- Preserve responsive page-specific type scales. Balance headings and use pretty wrapping for copy.
- Buttons: 14px/600. Metadata typically 12–14px; do not use metadata sizing for reading copy.
- Dynamic numbers use `tabular-nums`; `font-mono` remains for code only.

## Components and surfaces

- Cards: white, 8px corners, pale teal borders, minimal elevation. Preserve content, ratios, grid placement, and reading order.
- Buttons: fully rounded, solid teal/white primary or teal outline. Default/icon height 44px, large 48px; coarse-pointer controls retain the existing 44px minimum target.
- Preserve loading, empty, error, disabled, selected, hover, press, and focus states.
- Inputs/selects: white surface, `brand-border`, muted placeholder, teal focus ring; preserve labels and validation.
- `SectionHeading`: shared heading API with short lime decoration, retaining its existing decoration space.
- `OrnamentalDivider`: existing API/placement with hairlines and a lime rule instead of lotus artwork.
- Keep the existing site logo/favicon assets. Footer uses the reference's text-only **Ngesti Dharma** wordmark; other existing logo placements remain. Logo asset redesign is outside this refresh.
- Flat surfaces replace wood grain, parchment, gold glow, and ornamental gradients. Photo overlays may retain gradients for legibility.
- Shadows `soft`, `elegant`, and `floating`: low-opacity teal, restrained elevation.

## Layout contract

Use `<Container>` from `src/components/Container.tsx`: `px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48`. Never duplicate these gutters per section. Keep standard `py-16 md:py-24`, compact `py-12 md:py-16`, and existing page-specific hero spacing.

### Homepage

Keep this order from `src/pages/HomePage.tsx`:

1. Hero: split at `lg`, stacked below, pale background/content-driven height. Preserve H1 **Pura Ngesti Dharma**, subtitle **Keheningan Dalam Dharma**, descriptive copy, **Agenda & Upacara** and **Lokasi Kami** anchor actions. No full-screen image backdrop or transparent header overlap.
2. Hari Suci: compact two-column agenda from `lg`, with the active date, event summary, previous/next controls, and an `.ics` calendar export action in the left column and the scrolling timeline/dots in the right column. Omit introductory eyebrow, heading, and tagline. Preserve the section's accessible name, Embla snap/drag progress, keyboard/touch controls, navigation dots, and the mounted live region. Below `md`, place the timeline first, a divider, then the summary/controls; from `md` to `lg`, keep the summary/controls above the timeline. Omit the timeline instruction on all screens; control targets remain at least 44px high.
3. Quick access: Pencil's **Ngesti Dharma untuk Anda**, four white cards on `brand-tint` for reading, agenda, gallery, and the pura. Hide the entire section below `md` (768px) to save mobile space; two columns from `md`, four from `xl`, and centered summaries from `lg`. Use existing routes, the Blog Renungan filter, shared agenda scrolling, and the shared Maps URL. Start below-fold loading before these cards so articles can load while users browse the shortcuts.
4. Articles: existing featured image left/recent list right and mobile stacking.
5. Pustaka Digital: existing copy/actions and cascading covers, including mobile order.
6. Gallery: existing seven-tile asymmetric masonry and lazy lightbox.
7. Location: existing information/map layout and Google Maps destination.

Hero photos retain `GET /api/v1/hero-backgrounds` (R2 `body/hero-bgn/`). Always show three unique photos, filling incomplete/empty local listings with the existing `hero-pura-ngestidharma.avif`, `Sunrise-NgestiDharma.webp`, and `sunrise2-ngestidharma.avif` assets. Preserve API alt text when a URL is already present. Reserve a 3:2 box; transform size 768×512. Keep the 5-second slideshow, including under reduced motion, with offscreen pause and interactive previous/next/pause controls beside the active slide caption. Only the active slide is exposed to assistive technology. First photo: eager/high priority; subsequent photos: lazy. Use responsive sources, meaningful alt, and contextual documentation caption.

Static `#hero-lcp` belongs inside the crawlable shell, never as a fixed full-screen backdrop. React replaces the shell on mount.

### Responsive behavior

Use Tailwind v3 breakpoints: `md` = 768px, `lg` = 1024px, `xl` = 1280px.

| Area | Below 768px | 768–1023px | From 1024px |
|------|-------------|------------|-------------|
| Header | Mobile Sheet, 4px lime rule | Mobile Sheet, 4px lime rule | Centered navigation, Maps button, 5px lime rule |
| Hero | Intro/description, photo/caption, actions/location | Stacked text/photo | Text left, photo right |
| Agenda | Timeline above divider and details/controls | Details/controls above timeline | Details/controls left, timeline right (1:2 columns) |
| Quick access | Hidden, no reserved height | Two columns | Two columns; four from 1280px |
| Footer | Identity, two navigation columns, social links below; 4px lime rule | Same stacked structure | Four columns; 6px lime rule |

### Quick-access destinations

The section heading is **Ngesti Dharma untuk Anda**. Reuse these existing
destinations; the cards do not introduce pages or data requests.

| Card | Primary action | Related action |
|------|----------------|----------------|
| Baca & renungkan | Jelajahi artikel → `/blog` | Renungan & filosofi → `/blog?category=Renungan` |
| Pustaka digital | Buka pustaka → `/buku` | Baca offline → `/buku/offline` |
| Galeri kegiatan | Lihat galeri → `/gallery` | Kabar kegiatan umat → `/blog?category=Kegiatan%20Umat` |
| Mengenal pura | Tentang pura → `/about` | Lokasi & petunjuk arah → `GOOGLE_MAPS_URL` |

Maps opens in a new tab with `noopener noreferrer`. The header, quick access, and footer share the same Maps URL from `src/components/home/constants.ts`.

### Public pages, navigation, admin

- Blog: retain photo hero, filters/search, article grid, pagination.
- Article: retain title/cover, content/sidebar, adjacent navigation, related content (2 cards on mobile, 4 on desktop), and comments. Include a top reading progress bar, clickable category badge, reading-time estimate, and copy-link / WhatsApp share actions. Body prose uses primary `brand-text` (`#262626`) at comfortable reading measure (`max-w-[68ch]`), synced across `.prose`, mobile preview, and TinyMCE.
- Gallery: retain editorial opening, five expandable moments, and always-visible square 2/3/4-column collection below on both desktop and mobile (with jump action from the desktop teaser), numbered pagination (10 photos/request), and neutral dark-teal lightbox backdrop.
- Books: use a distinct dark-teal editorial header (no duplicate Blog hero photo), a conditional "Lanjutkan Membaca" strip for in-progress books stored in `localStorage`, URL-synced filters/search, book grid, offline controls, and reader links.
- Public book search/category filters cover metadata from all API pages (50 books per request). Render cards in batches of 50 with **Muat lebih banyak buku** and a visible result count; changing a filter resets the displayed batch. A failed metadata page shows the retry state rather than an incomplete collection.
- Blog search text follows the URL through Back/Forward; typing replaces the current history entry. Selecting a category preserves scroll position near the filters/results.
- Public header becomes visible immediately when keyboard focus enters and stays visible while focus remains inside, including during scrolling.
- About: full-photo opening (without duplicate brand/numbered template headers), grounded 1980 history section with editorial quote, `brand-tint` Vision & Mission cards alongside temple photo, aligned three-column Bhakti/Sewa/Satya value cards (`rounded-lg`, no slanted clip-path), and a dark-teal closing Kunjungi Pura panel linking to Google Maps and Pustaka Digital. The split-hero exception applies only to home.
- Offline books, privacy, error pages inherit shared styling and retain their flows.
- Header: retain sticky hide-down/show-up behavior and 80px content row. At `lg`, use equal flexible outer columns: brand left, primary navigation at the page center, white **Kunjungi Pura** button right. The action links directly to the shared Google Maps URL in a new tab. Below `lg`, use the right-side Sheet with the same Maps action. Opaque teal with a 4px lime bottom rule on mobile and 5px at `lg`, matching Pencil, on all public routes; no extra navigation rows.
- Desktop active nav: white tint on teal. Mobile active nav: pale teal surface/teal text.
- Footer: use Pencil's teal surface, 4px lime top rule (6px desktop), text-only identity, and **Jelajahi**, **Mengenal Pura**, **Terhubung** groups. Desktop uses four columns; mobile places identity full-width, two navigation columns side by side, then wrapping social text links with external arrows. Remove the ornamental gap above the footer. Preserve existing route labels/destinations, contact address/email, Instagram/Facebook/Twitter, Maps, and dynamic copyright. Copyright is left-aligned and privacy right-aligned on desktop, stacked on mobile. Text links retain 44px touch targets. Tagline stays **Menjaga tradisi, merawat spiritualitas.**
- Admin: use the Pencil 224px desktop sidebar, text identity, 48px navigation items, pale-teal active surface, and account/access panel. Desktop breadcrumb header is 72px; mobile header is 80px with a left Sheet. Container gutters are 20px mobile, 24px tablet, and 32px desktop. Page headings are 28px mobile/32px desktop; preserve 44px minimum action targets. Gallery, logs, and storage use `brand-soft` behind white work areas; dashboard, books, and analytics remain white. The editor action bar sits below the 80px mobile header and stays at the viewport top on desktop.
- Login: Pencil split layout (5:7 desktop) with teal identity, lime right border, community statement, and authentic pura photograph; mobile uses a compact teal identity header with lime bottom rule. The white form has a visible welcome heading, return-to-website link, labelled password/visibility control, real conditional reCAPTCHA, inline failure alert, and contact link to the existing secretariat email. Preserve authentication and server-driven CAPTCHA configuration.
- Dasbor: dark-teal editorial invitation and new-article action; 318px publication summary beside it on desktop and a compact horizontal summary below it on mobile. An amber category-review notice filters actual uncategorized articles through `?review=category`. The full-width article workspace has title/author search, Semua/Terbit/Draf buttons, and date ordering. Below `md`, rows become stacked title/status/author/date cards with edit and disclosure actions. Counts derive from the existing response and shared visibility policy, never reference sample numbers.
- Galeri: search/count/completeness controls above a 1/2/3-column photo grid, 16:9 reserved photo boxes, title/alt text, visible Edit keterangan action, and disclosure delete action. Filter actual title completeness because the schema has no gallery category. Keep existing image loading and create/edit/delete dialogs.
- Buku Digital: pale-teal horizontal collection summary (stacks on mobile), collection heading with title/author search and access selector, then two desktop columns/one mobile column of real cover cards. Cover boxes are 256px mobile/288px from `sm`; metadata, access badge, Edit buku, public read/copy actions, and asset-management guidance follow the reference. Private books never show public reading/copy links. If the response is partial, distinguish the server collection total from loaded publication/page details and label search/filter scope.
- Analitik: dark-teal cumulative reach/today panel, three-column collection composition, catalog quality and publication panels, 30-day activity strip, and two recent-content lists. Mobile stacks the paired panels/lists while composition stays three columns. Category blocks are decorative and capped at 30 per category; numeric legends retain actual API counts. Publication excludes gallery and safely handles an empty collection. An absent uncategorized group is not interpreted as zero when the top-category response is incomplete. No sample KPI values or chart-library panels from the old layout.
- Log Kesalahan: four summary metrics (two columns mobile), white records area with search/severity, five logs per server page, highlighted selection, then a separate detail panel and amber confirmed-cleanup area. Rows stack on mobile; long paths and stacks wrap/scroll within their container. Show unavailable/error/empty states separately from a real zero count.
- Penyimpanan: amber safety notice, white folder/search/breadcrumb/browser area, then a white two-column usage explanation that stacks on mobile. Folder rows show Buka actions. File rows show actual usage/size/date, previews, and confirmed deletion. UI disables deletion for used or unknown status; book assets open management guidance rather than raw file links. Preserve cursor pagination and label the scope of search when more pages exist.
- TinyMCE and mobile preview adopt the refreshed typography/palette.
- Reader: retain immersive PDF layout, topbar link-copy action, and neutral page canvas. Mobile has a persistent 44px-target navigation row with page/total and a numeric jump form above the collapsible zoom/offline toolbar. Offline confirmation opens immediately while its optional size/storage check runs; PDF load/render errors offer Coba Lagi. Preserve gestures, desktop paging/zoom, PDF delivery, offline storage, API/auth contracts, and D1/R2 schema.

## Information architecture

Preserve **Home**, **Blog**, **Gallery**, **Buku**, **About** labels unless explicitly approved. The reference's different labels do not authorize navigation changes.

| Route | Page/layout |
|-------|-------------|
| `/` | Home, public shell |
| `/blog`, `/blog/:slug` | Blog/article, public shell |
| `/gallery` | Gallery, public shell |
| `/buku`, `/buku/offline` | Collection/saved books, public shell |
| `/buku/:slug` | Immersive reader |
| `/about`, `/privacy` | About/privacy, public shell |
| `/admin/login` | Immersive login |
| `/admin`, `/admin/dashboard` | Protected dashboard/admin shell |
| `/admin/new-article`, `/admin/edit-article/:slug` | Protected editor |
| `/admin/gallery`, `/admin/books` | Protected content management |
| `/admin/analytics`, `/admin/errors`, `/admin/storage` | Protected operations |

Preserve URLs/conversion paths from home to About, articles, gallery, books, and location.

## Imagery and motion

Use authentic documentation/published assets. Do not substitute stock/generated temple imagery. Keep `OptimizedImage`, Cloudflare transforms, reserved parent dimensions, responsive sources, lazy skeletons, opacity reveal, and alt text. Hero retains its native-image slideshow. Image outlines remain neutral black at 10% opacity.

Shared viewport reveals use `src/components/FadeInView.tsx`, with keyframes and durations in `tailwind.config.js`. The component observes entry once (threshold 0.1, bottom root margin -8%), then applies the 600ms `fade-in`; optional `delayMs` controls stagger. Reduced motion disables the reveal animation. Hero entrance uses its separate 600ms `hero-enter` animation; the 5-second photo rotation remains active with reduced motion while transitions are suppressed by CSS.

Interactive changes use CSS `ease-smooth` (`cubic-bezier(0.2, 0, 0, 1)`): 200ms color/border, 300ms calm border/shadow card hover (avoiding repetitive vertical card lifts), 500ms image zoom/progress. Specify properties instead of `transition-all`. Press scale stays 0.96 or above. Keep motion focused on the site's two signature moments (Hari Suci timeline and Pustaka Digital cover cascade).

Hari Suci swaps remain 200ms/6px on Embla `select`; `settle` handles snap-back. Keep live region mounted while only inner content remounts. Gallery retains numeric `flexGrow`, 500ms/easeInOut, keyboard parity/reduced-motion support. Notifications retain `goey-toast` smooth preset.

## Copy voice and SEO

Formal, reflective Indonesian headings; concise everyday public actions; practical Indonesian admin labels/errors/forms. Preserve cultural vocabulary (Dharma, Ida Sang Hyang Widhi Wasa, Satya, Dana, Bhakti, gotong royong). No Unicode em dash (U+2014) in new UI copy, comments, or docs. Use periods, commas, colons, parentheses; en dashes are allowed for ranges.

Sources: `src/lib/seo-config.ts`, `src/lib/structured-data.ts`, `worker/lib/`.

- Origin `https://ngestidharma.web.id`, name **Pura Ngesti Dharma**, locale `id_ID`.
- Title `{Page Title} - Pura Ngesti Dharma`; home absolute title **Pura Ngesti Dharma - Tempat Suci Spiritual**. Home H1 stays **Pura Ngesti Dharma**.
- Default description: "Pura Ngesti Dharma Sumberjo - Tempat suci umat Hindu di Banyuwangi, Jawa Timur. Temukan kedamaian, pelajari tradisi, dan jadilah bagian dari komunitas kami."
- Default OG image `https://img.ngestidharma.web.id/body/Sunrise-NgestiDharma.webp`.
- Root canonical retains `/`; other paths have no trailing slash. Preserve route structures/anchor text. Worker limits: title 60 characters, description 160.
- JSON-LD: Organization/PlaceOfWorship on home, BlogPosting on articles, Book on readers, BreadcrumbList on details.
- Crawlable shell retains H1, copy, nav/image with alt before React mounts; its colors/font match `index.html`.
- Default `index, follow`; `/buku/offline` remains `noindex, nofollow`.
- Preserve established action labels including "Pelajari Lebih Lanjut", "Muat Lebih Banyak", "Muat Lebih Banyak Artikel", "Buka Rute di Google Maps", "Lihat Galeri Selengkapnya", "Coba Lagi" wherever their flows use them.
- Skip link stays **Lompat ke konten utama**.

## Validation and maintenance

Run lint, frontend/Worker production build, and existing tests. Follow `RULES.md`: agents must not start a dev server; developer performs device/browser runtime QA. Static renders can be inspected without a dev server but do not verify runtime interactions.

Update this file for tokens, patterns, motion, navigation, or SEO. Further layout restructuring beyond the approved hero, navigation, two-column agenda, quick access, footer, and the requested login/admin refresh requires a separate request. Do not create parallel design documentation.
