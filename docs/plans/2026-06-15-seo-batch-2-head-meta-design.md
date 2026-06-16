# SEO Batch 2 — Head Manager + Per-Route Meta (Design)

**Tanggal**: 2026-06-15
**Branch**: fix/seo-batch-2-head-meta
**Findings**: SEO-C1, SEO-H1, SEO-H2, SEO-M4

## Scope

Pasang head manager (`@unhead/react`) dan setel title/description/OG/Twitter/canonical
per route, untuk 8 route publik (5 statik + 3 dinamis: ArticlePage, BookReaderPage, default).

## Library

`@unhead/react` v3 — modern, TS-native, lebih ringan dari react-helmet-async.

## Arsitektur

```
src/main.tsx                ← EDIT (wrap dengan UnheadProvider)
src/components/SEO.tsx      ← NEW (komponen wrapper untuk meta tags)
src/lib/seo-config.ts       ← NEW (default OG, site URL, OG image)
src/pages/HomePage.tsx      ← EDIT (<SEO ... />)
src/pages/BlogPage.tsx      ← EDIT
src/pages/ArticlePage.tsx   ← EDIT (dynamic title/desc dari article)
src/pages/GalleryPage.tsx   ← EDIT
src/pages/BooksPage.tsx     ← EDIT
src/pages/BookReaderPage.tsx ← EDIT (dynamic, replace document.title hack)
src/pages/OfflineBooksPage.tsx ← EDIT (replace document.title hack)
src/pages/AboutPage.tsx     ← EDIT
```

## SEO Component API

```tsx
<SEO
  title="Galeri Foto"        // appended with " — Pura Ngesti Dharma"
  description="..."
  canonical="/gallery"        // path only, prefixed with site URL
  ogImage="https://..."       // optional, default to hero
  ogType="website"            // or "article" for blog/book
/>
```

## Canonical Policy (SEO-M4)

- Site URL: `https://ngesti-dharma.com`
- Root: `/` (trailing slash kept)
- All other routes: NO trailing slash (`/blog`, `/buku/abc`)
- This standardizes the canonical and resolves trailing-slash duplication.

## CSP Compatibility

`@unhead/react` injects `<meta>` and `<link>` tags via React DOM mutation — no inline scripts. Safe with current CSP-Report-Only.

## Risiko

| Risiko | Mitigasi |
|--------|----------|
| Hydration mismatch | Use `createHead` with proper SSR-style API; not applicable for SPA |
| document.title hack di BookReaderPage konflik | Hapus `useEffect` yang set document.title; ganti dengan `<SEO>` |
| OG image absolute URL salah | Hardcode site URL di `seo-config.ts` |
| Default `<title>` dari index.html tetap di-render saat first paint | Diterima — hydration cepat, dan default home title cocok |

## Out of Scope (Batch berikutnya)
- JSON-LD structured data → Batch 3
- Server-side meta injection → Batch 4
- Meta caching strategy (SEO-M2) → Batch 4

## Verification

```bash
bun lint
bun run build
bun run test -- --run
```
