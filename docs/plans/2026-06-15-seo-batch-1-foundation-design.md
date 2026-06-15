# SEO Batch 1 — Zero-Dependency Quick Wins (Design)

**Tanggal**: 2026-06-15
**Branch**: fix/seo-batch-1-foundation
**Findings covered**: SEO-C3, SEO-C4, SEO-H4, SEO-H5, SEO-H6, SEO-M1, SEO-I1, SEO-L1

## Scope

8 findings SEO yang bisa diselesaikan tanpa library baru. Pendekatan: per sub-tema
(crawlability + headings + misc quick-wins) dalam satu batch kohesif.

## Arsitektur

```
public/robots.txt              ← NEW (statik)
public/manifest.webmanifest    ← EDIT (tambah "id": "/")
worker/routes/sitemap.ts       ← NEW (dynamic sitemap dari D1)
worker/index.ts                ← EDIT (mount sitemap route)
src/components/SectionHeading.tsx ← EDIT (tambah prop `as`)
src/pages/GalleryPage.tsx      ← EDIT (SectionHeading as="h1")
src/pages/AboutPage.tsx        ← EDIT (SectionHeading as="h1")
src/pages/BookReaderPage.tsx   ← EDIT (tambah <h1> judul buku, visually-hidden)
src/pages/HomePage.tsx         ← EDIT (hero alt text)
src/pages/admin/AdminBooksPage.tsx ← EDIT (book cover alt)
```

**Tidak ada library baru.** Tidak ada perubahan build config. Tidak ada breaking change.

### Sitemap Worker Route

- Path: `GET /sitemap.xml`
- Query D1: `SELECT slug, updated_at FROM articles WHERE status='published'` +
  `SELECT slug, updated_at FROM books WHERE is_published=1`
- Response: XML dengan `Content-Type: application/xml`
- Cache: `Cache-Control: public, max-age=3600`
- Didaftarkan sebelum SPA fallback `app.all("*")`

### SectionHeading Prop

```tsx
interface SectionHeadingProps {
  as?: 'h1' | 'h2' | 'h3';  // default 'h2'
  children: React.ReactNode;
  id?: string;
  className?: string;
  decorated?: boolean;
  center?: boolean;
}
```

## Daftar Fix

| # | Finding | File | Perubahan |
|---|---------|------|-----------|
| 1 | SEO-C3 | `public/robots.txt` | Buat file: User-agent *, Disallow /admin + /api, Sitemap URL |
| 2 | SEO-C4 | `worker/routes/sitemap.ts` + `worker/index.ts` | Route GET /sitemap.xml, query D1, generate XML, cache 1h |
| 3 | SEO-H4 | `src/pages/GalleryPage.tsx` | SectionHeading pertama → `as="h1"` |
| 4 | SEO-H5 | `src/pages/AboutPage.tsx` | SectionHeading pertama → `as="h1"` |
| 5 | SEO-H6 | `src/pages/BookReaderPage.tsx` | Tambah `<h1 className="sr-only">{activeBook.title}</h1>` |
| 6 | SEO-M1 | `src/pages/admin/AdminBooksPage.tsx` | `alt=""` → `` alt={`Sampul buku ${book.title}`} `` |
| 7 | SEO-I1 | `public/manifest.webmanifest` | Tambah `"id": "/"` |
| 8 | SEO-L1 | `src/pages/HomePage.tsx` | Alt hero → deskriptif dengan lokasi |

## Urutan Eksekusi

```
Task 1: SectionHeading — tambah prop `as` (prerequisite Task 3 & 4)
Task 2: robots.txt (standalone)
Task 3: GalleryPage h1 (depends Task 1)
Task 4: AboutPage h1 (depends Task 1)
Task 5: BookReaderPage h1 (standalone)
Task 6: sitemap.xml worker route (standalone, paling kompleks)
Task 7: AdminBooksPage alt text (standalone)
Task 8: manifest.webmanifest id (standalone)
Task 9: HomePage hero alt (standalone)
```

Urutan pilihan: 1 → 3 → 4 → 5 → 2 → 8 → 9 → 7 → 6

## Risiko & Mitigasi

| Risiko | Mitigasi |
|--------|----------|
| SectionHeading `as` break existing usage | Default `as='h2'` — backward compatible |
| Sitemap D1 query gagal | Try-catch, return empty valid sitemap |
| Sitemap expose draft content | WHERE `status='published'` / `is_published=1` |
| Cache sitemap basi | 1 jam acceptable; konten update jarang |
| BookReaderPage h1 double announcement | Toolbar title bukan heading, hanya visual |

## Commit Strategy

Satu commit per task, atomic:

```
fix(seo): add configurable heading level to SectionHeading
fix(seo): add robots.txt
fix(seo): add h1 to GalleryPage
fix(seo): add h1 to AboutPage
fix(seo): add h1 to BookReaderPage
feat(seo): add dynamic sitemap.xml worker route
fix(seo): add descriptive alt to admin book covers
fix(seo): add PWA manifest id field
fix(seo): improve hero image alt text
```

## Out of Scope (batch berikutnya)

- **Batch 2**: SEO-C1, H1, H2, M4 (head manager @unhead/react, title/desc/OG/canonical per route)
- **Batch 3**: SEO-H3, M5 (JSON-LD structured data + breadcrumb)
- **Batch 4**: SEO-C2, M2 (server-side meta injection di worker SPA fallback)
- **Batch 5**: SEO-M3 (TinyMCE heading restriction)
- **Tidak perlu**: SEO-L2 (hreflang — single language site)

## Verification

```bash
bun lint              # → exit 0
bun build             # → success
bun run test -- --run # → all pass
```
