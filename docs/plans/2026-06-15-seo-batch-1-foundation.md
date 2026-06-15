# SEO Batch 1 — Zero-Dependency Quick Wins Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix 8 SEO findings (SEO-C3, C4, H4, H5, H6, M1, I1, L1) without adding any new library.

**Architecture:** Static robots.txt + dynamic sitemap.xml worker route + SectionHeading `as` prop for configurable heading level + misc attribute fixes.

**Tech Stack:** Hono (worker route), D1 (sitemap query), React (component props), Tailwind (sr-only)

---

### Task 1: SectionHeading — Add Configurable Heading Level

**Files:**
- Modify: `src/components/SectionHeading.tsx`

**Step 1: Modify SectionHeading to accept `as` prop**

```tsx
import { memo } from 'react';
import { cn } from '@/lib/utils';

interface SectionHeadingProps {
  as?: 'h1' | 'h2' | 'h3';
  children: React.ReactNode;
  id?: string;
  className?: string;
  decorated?: boolean;
  center?: boolean;
}

function SectionHeading({ as: Tag = 'h2', children, id, className, decorated = true, center = false }: SectionHeadingProps) {
  return (
    <div className={cn(center && 'text-center')}>
      <Tag
        id={id}
        className={cn(
          'text-4xl md:text-5xl font-display text-brand-text mb-3 tracking-tight leading-[1.06]',
          className
        )}
      >
        {children}
      </Tag>
      {decorated && (
        <div className={cn('flex items-center gap-2 mb-7', center && 'justify-center')}>
          <span className="block h-0.5 w-10 bg-brand-accent rounded-full" />
          <span className="block h-1.5 w-1.5 bg-brand-accent rounded-full shadow-glow" />
          <span className="block h-0.5 w-10 bg-brand-accent rounded-full" />
        </div>
      )}
    </div>
  );
}

export default memo(SectionHeading);
```

**Step 2: Verify build passes**

Run: `bun build`
Expected: Success (no type errors, backward compatible — default is still 'h2')

**Step 3: Commit**

```bash
git add src/components/SectionHeading.tsx
git commit -m "fix(seo): add configurable heading level to SectionHeading"
```

---

### Task 2: Add robots.txt

**Files:**
- Create: `public/robots.txt`

**Step 1: Create robots.txt**

```
User-agent: *
Allow: /
Disallow: /admin
Disallow: /api

Sitemap: https://ngesti-dharma.com/sitemap.xml
```

**Step 2: Verify file is served by checking build output**

Run: `bun build`
Expected: Success (Vite copies public/ to dist/)

**Step 3: Commit**

```bash
git add public/robots.txt
git commit -m "fix(seo): add robots.txt"
```

---

### Task 3: GalleryPage — Add h1

**Files:**
- Modify: `src/pages/GalleryPage.tsx:157`

**Step 1: Change SectionHeading to use as="h1"**

Find (line 157):
```tsx
            <SectionHeading center className="text-4xl sm:text-5xl md:text-6xl">
```

Replace with:
```tsx
            <SectionHeading as="h1" center className="text-4xl sm:text-5xl md:text-6xl">
```

**Step 2: Verify build**

Run: `bun build`
Expected: Success

**Step 3: Commit**

```bash
git add src/pages/GalleryPage.tsx
git commit -m "fix(seo): add h1 to GalleryPage"
```

---

### Task 4: AboutPage — Add h1

**Files:**
- Modify: `src/pages/AboutPage.tsx:59`

**Step 1: Change first SectionHeading to use as="h1"**

Find (line 59):
```tsx
							<SectionHeading>Sejarah Singkat</SectionHeading>
```

Replace with:
```tsx
							<SectionHeading as="h1">Sejarah Singkat</SectionHeading>
```

**Note:** "Sejarah Singkat" is the first visible heading on the page. Alternatively, we could add a separate h1 "Tentang Pura Ngesti Dharma" but that would require layout changes. Using the first SectionHeading as h1 is the minimal fix.

**Step 2: Verify build**

Run: `bun build`
Expected: Success

**Step 3: Commit**

```bash
git add src/pages/AboutPage.tsx
git commit -m "fix(seo): add h1 to AboutPage"
```

---

### Task 5: BookReaderPage — Add h1

**Files:**
- Modify: `src/pages/BookReaderPage.tsx`

**Step 1: Add visually-hidden h1 with book title**

Find the toolbar section that shows `activeBook.title` (around line 239-245):
```tsx
				{activeBook && (
					<>
						<div className="h-4 w-px shrink-0 bg-white/20" />
						<BookOpen className="h-4 w-4 shrink-0 text-brand-accent" />
						<div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-sm">
							<span className="truncate font-medium text-stone-100">
								{activeBook.title}
							</span>
```

Add `<h1 className="sr-only">` right after the `{activeBook && (` opening:
```tsx
				{activeBook && (
					<>
						<h1 className="sr-only">{activeBook.title}</h1>
						<div className="h-4 w-px shrink-0 bg-white/20" />
						<BookOpen className="h-4 w-4 shrink-0 text-brand-accent" />
						<div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-sm">
							<span className="truncate font-medium text-stone-100">
								{activeBook.title}
							</span>
```

**Step 2: Verify build**

Run: `bun build`
Expected: Success

**Step 3: Commit**

```bash
git add src/pages/BookReaderPage.tsx
git commit -m "fix(seo): add h1 to BookReaderPage"
```

---

### Task 6: Dynamic sitemap.xml Worker Route

**Files:**
- Create: `worker/routes/sitemap.ts`
- Modify: `worker/index.ts`

**Step 1: Create sitemap route**

```ts
import { Hono } from "hono";
import type { Env } from "../core-utils";

const SITE_URL = "https://ngesti-dharma.com";

interface ArticleRow {
	slug: string;
	updated_at: string | null;
}

interface BookRow {
	slug: string;
	updated_at: string | null;
}

export function sitemapRoutes(app: Hono<{ Bindings: Env }>) {
	app.get("/sitemap.xml", async (c) => {
		try {
			const [articlesResult, booksResult] = await Promise.all([
				c.env.DB.prepare(
					"SELECT slug, updated_at FROM articles WHERE (status = 'published' OR status IS NULL)"
				).all<ArticleRow>(),
				c.env.DB.prepare(
					"SELECT slug, updated_at FROM books WHERE status = 'published'"
				).all<BookRow>(),
			]);

			const articles = articlesResult.results ?? [];
			const books = booksResult.results ?? [];
			const now = new Date().toISOString().split("T")[0];

			let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${SITE_URL}/blog</loc>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${SITE_URL}/buku</loc>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${SITE_URL}/gallery</loc>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>
  <url>
    <loc>${SITE_URL}/about</loc>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>`;

			for (const article of articles) {
				const lastmod = article.updated_at
					? article.updated_at.split("T")[0].split(" ")[0]
					: now;
				xml += `
  <url>
    <loc>${SITE_URL}/blog/${article.slug}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`;
			}

			for (const book of books) {
				const lastmod = book.updated_at
					? book.updated_at.split("T")[0].split(" ")[0]
					: now;
				xml += `
  <url>
    <loc>${SITE_URL}/buku/${book.slug}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`;
			}

			xml += `
</urlset>`;

			return new Response(xml, {
				headers: {
					"Content-Type": "application/xml; charset=utf-8",
					"Cache-Control": "public, max-age=3600",
				},
			});
		} catch (error) {
			console.error("[SITEMAP ERROR]", error);
			// Return a valid but empty sitemap on error
			const fallback = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
    <priority>1.0</priority>
  </url>
</urlset>`;
			return new Response(fallback, {
				headers: {
					"Content-Type": "application/xml; charset=utf-8",
					"Cache-Control": "public, max-age=300",
				},
			});
		}
	});
}
```

**Step 2: Mount sitemap route in worker/index.ts**

Add import after existing route imports (around line 15):
```ts
import { sitemapRoutes } from "./routes/sitemap";
```

Mount on `app` (NOT on `v1` — sitemap is at root `/sitemap.xml`). Add before the SPA fallback (before line ~407 `app.all("*")`):

Find:
```ts
// SPA fallback: serve static assets or index.html for client-side routes
app.all("*", async (c) => {
```

Add before it:
```ts
// SEO: Dynamic sitemap
sitemapRoutes(app);

// SPA fallback: serve static assets or index.html for client-side routes
app.all("*", async (c) => {
```

**Step 3: Verify build**

Run: `bun build`
Expected: Success

**Step 4: Verify lint**

Run: `bun lint`
Expected: Exit 0

**Step 5: Commit**

```bash
git add worker/routes/sitemap.ts worker/index.ts
git commit -m "feat(seo): add dynamic sitemap.xml worker route"
```

---

### Task 7: AdminBooksPage — Descriptive Alt Text

**Files:**
- Modify: `src/pages/admin/AdminBooksPage.tsx:333`

**Step 1: Fix alt attribute**

Find:
```tsx
                              <img src={book.coverUrl} alt="" className="h-full w-full object-cover" />
```

Replace with:
```tsx
                              <img src={book.coverUrl} alt={`Sampul buku ${book.title}`} className="h-full w-full object-cover" />
```

**Step 2: Verify build**

Run: `bun build`
Expected: Success

**Step 3: Commit**

```bash
git add src/pages/admin/AdminBooksPage.tsx
git commit -m "fix(seo): add descriptive alt to admin book covers"
```

---

### Task 8: manifest.webmanifest — Add id Field

**Files:**
- Modify: `public/manifest.webmanifest`

**Step 1: Add "id" field**

Add `"id": "/"` after `"dir": "ltr"` line:

Find:
```json
  "dir": "ltr",
  "start_url": "/",
```

Replace with:
```json
  "dir": "ltr",
  "id": "/",
  "start_url": "/",
```

**Step 2: Verify build**

Run: `bun build`
Expected: Success

**Step 3: Commit**

```bash
git add public/manifest.webmanifest
git commit -m "fix(seo): add PWA manifest id field"
```

---

### Task 9: HomePage — Improve Hero Alt Text

**Files:**
- Modify: `src/pages/HomePage.tsx:201`

**Step 1: Update alt text**

Find:
```tsx
						alt="Pura Ngesti Dharma"
```

Replace with:
```tsx
						alt="Pemandangan matahari terbit di Pura Ngesti Dharma Sumberjo, Banyuwangi"
```

**Step 2: Verify build**

Run: `bun build`
Expected: Success

**Step 3: Commit**

```bash
git add src/pages/HomePage.tsx
git commit -m "fix(seo): improve hero image alt text"
```

---

## Post-Flight Verification

After all tasks complete:

```bash
bun lint              # → exit 0, no errors
bun build             # → success
bun run test -- --run # → all tests pass
```

If all pass, the branch is ready for review.
