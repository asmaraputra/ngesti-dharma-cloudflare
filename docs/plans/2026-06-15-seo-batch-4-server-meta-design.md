# SEO Batch 4 — Server-Side Meta Injection (Design)

**Tanggal**: 2026-06-15
**Branch**: fix/seo-batch-4-server-meta
**Findings**: SEO-C2, SEO-M2

## Scope

Inject per-route meta tags (title, description, OG, Twitter, canonical) di worker SPA fallback
sebelum response, sehingga crawler/social-card-scraper tanpa JS bisa melihat meta yang benar.

## Problem

- React SPA: `<title>` & meta hanya muncul setelah JS hydrate.
- WhatsApp/Telegram/Slack/Facebook scraper tidak menjalankan JS → mereka melihat meta default home untuk SEMUA URL.
- Googlebot modern menjalankan JS, tapi dengan delay; meta dari index.html dipakai untuk crawl awal.

## Solution

Pakai Cloudflare Workers `HTMLRewriter` API untuk modify HTML stream sebelum dikirim:

1. SPA fallback fetch `index.html` dari ASSETS.
2. Match URL pathname, build meta payload (statis untuk `/blog`, `/buku`, `/gallery`, `/about`, `/buku/offline`; dinamis dengan D1 query untuk `/blog/:slug`, `/buku/:slug`).
3. HTMLRewriter:
   - Replace `<title>` element text dengan title yang di-resolve.
   - Replace `<meta name="description">` content dengan description.
   - Inject `<meta property="og:*">`, `<meta name="twitter:*">`, `<link rel="canonical">` ke `<head>`.
4. Set `Cache-Control` per-route (5 min default, longer untuk static routes).

## Architecture

```
worker/lib/seo-meta.ts          ← NEW (resolveSeoMeta function: route → meta payload)
worker/lib/inject-seo.ts        ← NEW (HTMLRewriter logic to mutate index.html)
worker/index.ts                 ← EDIT (call inject in SPA fallback for matched routes)
src/lib/seo-config.ts           ← UNCHANGED (reused for site URL/name)
```

## Route Matching

| Route Pattern | Source | Cache |
|---------------|--------|-------|
| `/` | Static (default) | 1 hour |
| `/blog` | Static | 1 hour |
| `/blog/:slug` | D1 article query | 5 min, SWR 1 hour |
| `/buku` | Static | 1 hour |
| `/buku/:slug` | D1 book query | 5 min, SWR 1 hour |
| `/buku/offline` | Static (noindex) | 1 hour |
| `/gallery` | Static | 1 hour |
| `/about` | Static | 1 hour |
| `/admin/*` | No injection (passthrough) | existing |

## Coordination with Client-Side SEO Component

The `<SEO>` component (Batch 2) still runs and updates the head after hydration. This is **fine**:
- Server-injected meta = correct value at request time → social scrapers see it.
- Client `<SEO>` overrides on hydrate → user's browser tab updates as they navigate SPA-style.
- @unhead/react replaces existing tags by key (e.g. `name="description"`), so no duplicates.

## D1 Queries

Same pattern as sitemap (Batch 1):
- `SELECT title, excerpt, imageUrl FROM articles WHERE slug = ? AND (status = 'published' OR status IS NULL)`
- `SELECT title, description, coverUrl FROM books WHERE slug = ? AND status = 'published'`

If query returns null (article/book not found or unpublished) → fallback to default home meta.

## HTMLRewriter Approach

```ts
new HTMLRewriter()
  .on("title", { element(el) { el.setInnerContent(meta.title); } })
  .on('meta[name="description"]', { element(el) { el.setAttribute("content", meta.description); } })
  .on("head", { element(el) { el.append(`<meta property="og:title" ...>`, { html: true }); } })
  .transform(response);
```

## Risks

| Risk | Mitigation |
|------|------------|
| HTMLRewriter mutates wrong response | Only apply when content-type is text/html |
| D1 query fails | Try-catch; fallback to static default meta |
| Cache key conflict (same path → different meta?) | Path is the key; same path → same meta always (until 5min expiry) |
| CSP block injected meta | Meta tags don't violate script-src |
| Inject duplicates if @unhead also adds meta | Both use same `name`/`property` keys; browser dedups title; meta dups OK for scrapers |
| `_headers` file overrides Cache-Control | Worker response wins over `_headers` for routes the worker handles |
| Breaking SPA static asset fetch | Only inject for HTML responses, not for JS/CSS/images |

## Verification

```bash
bun lint
bun run build
bun run test -- --run
```

Manual after deploy: 
- `curl -A "facebookexternalhit/1.1" https://ngesti-dharma.com/blog/some-slug` → check meta in raw HTML
- https://developers.facebook.com/tools/debug/ for OG validation

## Out of Scope

- Sitemap pre-rendering (already in Batch 1).
- Server-side React rendering (massive change, not needed).
- HSTS/CSP enforcement.
