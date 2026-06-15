# SEO Batch 3 — Structured Data + Breadcrumb (Design)

**Tanggal**: 2026-06-15
**Branch**: fix/seo-batch-3-structured-data
**Findings**: SEO-H3, SEO-M5

## Scope

- Tambahkan JSON-LD structured data: Organization/PlaceOfWorship (site-wide via Home), Article (per artikel), Book (per buku), BreadcrumbList (artikel & buku).
- Render visual breadcrumb (`Beranda > Blog > Judul`) di ArticlePage dan BookReaderPage menggunakan komponen `src/components/ui/breadcrumb.tsx` yang sudah ada tapi tidak dipakai.

## Arsitektur

```
src/components/JsonLd.tsx          ← NEW (helper untuk useHead script)
src/lib/structured-data.ts          ← NEW (factory: organizationSchema, articleSchema, bookSchema, breadcrumbSchema)
src/pages/HomePage.tsx              ← EDIT (Organization + PlaceOfWorship JSON-LD)
src/pages/ArticlePage.tsx           ← EDIT (Article + BreadcrumbList JSON-LD + visual breadcrumb)
src/pages/BookReaderPage.tsx        ← EDIT (Book + BreadcrumbList JSON-LD)
src/pages/BlogPage.tsx              ← EDIT (BreadcrumbList opsional - skip, tidak perlu)
```

## Schemas

### 1. Organization (HomePage, root)
- `@type: ["Organization", "PlaceOfWorship"]`
- `name`, `url`, `logo`, `description`, `address` (Banyuwangi), `religion: "Hindu"`, `sameAs` (jika ada social media — kosong dulu)

### 2. Article (ArticlePage)
- `@type: "Article"` (atau `BlogPosting`)
- `headline`, `image`, `datePublished`, `dateModified`, `author.name`, `publisher` (referensi Organization), `mainEntityOfPage`

### 3. Book (BookReaderPage)
- `@type: "Book"`
- `name`, `author.name`, `image`, `description`, `inLanguage: "id"`, optional `numberOfPages`, optional `datePublished` (year)

### 4. BreadcrumbList
- `itemListElement: [{position: 1, name: "Beranda", item: "/"}, ...]`

## CSP Compatibility

`<script type="application/ld+json">` mengandung **data**, bukan executable JavaScript. Browser tidak menjalankannya — hanya parse sebagai JSON. CSP `script-src` tetap berlaku, tapi browsers modern memperlakukannya seperti `<script>` biasa untuk CSP purposes. Dengan CSP Report-Only saat ini aman, dan saat enforcement nanti perlu `'unsafe-inline'` untuk script-src ATAU pakai nonce.

**Mitigasi simpel:** JSON-LD tidak akan trigger inline-script CSP violations untuk `application/ld+json` mime type karena ditandai sebagai data block, bukan script. Akan diuji saat enforcement.

## Risiko

| Risiko | Mitigasi |
|--------|----------|
| Field `image` JSON-LD pakai relative URL | `seo-config.ts` punya `SITE_URL`; dapat absolute URLs |
| Article tanpa `excerpt` | Sudah required di schema D1, tidak ada null |
| Book tanpa `description` | Optional di schema; skip field jika null |

## Verification

```bash
bun lint
bun run build
bun run test -- --run
```

Test manual: Inspect `<head>` di built page, copy JSON-LD ke https://search.google.com/test/rich-results.

## Out of Scope

- Server-side JSON-LD injection → Batch 4
- LocalBusiness/Place schema penuh dengan `geo` coordinates → bisa ditambah nanti saat lokasi presisi tersedia
