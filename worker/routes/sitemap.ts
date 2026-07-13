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
					"SELECT slug, updated_at FROM articles WHERE (status = 'published' OR status IS NULL)",
				).all<ArticleRow>(),
				c.env.DB.prepare(
					"SELECT slug, updated_at FROM books WHERE status = 'published'",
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
  </url>
  <url>
    <loc>${SITE_URL}/privacy</loc>
    <changefreq>yearly</changefreq>
    <priority>0.3</priority>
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
