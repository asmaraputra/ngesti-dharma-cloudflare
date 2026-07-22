import { Hono } from "hono";
import type { Env } from "../core-utils";
import {
	ok,
	bad,
	notFound,
	internalError,
	sanitizeString,
	sanitizeHtml,
	isValidUrl,
	isValidSlug,
} from "../core-utils";
import { isAuthenticated, requireAuthCompat } from "../middleware/auth";
import type { Article, ArticleStatus, ArticleSummary } from "@shared/types";

// Only two persisted states exist. Never trust a raw `status` from the request
// body — an arbitrary value silently hides the article from every public query
// (which matches only 'published' / NULL). Coerce to a known state.
function normalizeStatus(input: unknown): ArticleStatus {
	return input === "draft" ? "draft" : "published";
}

// Explicit column list for list/card views — omits the heavy `content` HTML
// body that list consumers never render. Keeps D1 reads + payload small.
const ARTICLE_SUMMARY_COLUMNS =
	"id, slug, title, author, date, imageUrl, excerpt, category, status";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const MAX_RELATED_LIMIT = 12;

// Cache TTL constants (seconds)
const CACHE_TTL_LIST = 300; // 5 min for article list — edge-cached to reduce D1 latency on HomePage (PERF-M15)
const CACHE_TTL_DETAIL = 300; // 5 min for article detail (rarely changes)

export function articleRoutes(app: Hono<{ Bindings: Env }>) {
	app.get("/articles", async (c) => {
		try {
			const page = Math.max(
				Number.parseInt(c.req.query("page") || String(DEFAULT_PAGE), 10) ||
					DEFAULT_PAGE,
				1,
			);
			const limit = Math.min(
				Math.max(
					Number.parseInt(c.req.query("limit") || String(DEFAULT_LIMIT), 10) ||
						DEFAULT_LIMIT,
					1,
				),
				MAX_LIMIT,
			);
			const includeDrafts =
				c.req.query("include_drafts") === "true" && (await isAuthenticated(c));
			const search = c.req.query("search")?.trim() || "";
			const category = c.req.query("category")?.trim() || "";

			const offset = (page - 1) * limit;

			// Build WHERE conditions
			const conditions: string[] = [];
			const bindValues: (string | number)[] = [];

			if (!includeDrafts) {
				conditions.push("(status = 'published' OR status IS NULL)");
			}

			if (search) {
				// ponytail: content LIKE '%term%' full-scans — FTS5 if search latency matters
				conditions.push("(title LIKE ? OR excerpt LIKE ? OR content LIKE ?)");
				const searchPattern = `%${search}%`;
				bindValues.push(searchPattern, searchPattern, searchPattern);
			}

			if (category) {
				conditions.push("category = ?");
				bindValues.push(category);
			}

			const whereClause =
				conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

			// Single query using COUNT(*) OVER() window function to avoid second round-trip
			const queryBindValues = [...bindValues, limit, offset];
			const { results } = await c.env.DB.prepare(
				`SELECT ${ARTICLE_SUMMARY_COLUMNS}, COUNT(*) OVER() as _total FROM articles ${whereClause} ORDER BY date DESC LIMIT ? OFFSET ?`,
			)
				.bind(...queryBindValues)
				.all<ArticleSummary & { _total: number }>();

			const total = results?.[0]?._total ?? 0;
			// Strip _total from result objects before returning
			const articles = results?.map(({ _total: _, ...rest }) => rest) ?? [];

			const response = ok(c, {
				items: articles,
				pagination: {
					page,
					limit,
					total,
					pages: Math.ceil(total / limit),
				},
			});

			// Cache public article list (skip if drafts included or filtered — more dynamic)
			if (!includeDrafts && !search) {
				response.headers.set(
					"Cache-Control",
					`public, max-age=${CACHE_TTL_LIST}, stale-while-revalidate=120`,
				);
			}

			return response;
		} catch (error) {
			return internalError(c, "Failed to fetch articles", error);
		}
	});

	app.get("/articles/:slug/related", async (c) => {
		const slug = c.req.param("slug");

		if (!isValidSlug(slug)) {
			return bad(c, "Invalid slug format");
		}

		const limit = Math.min(
			Math.max(parseInt(c.req.query("limit") || "4", 10) || 4, 1),
			MAX_RELATED_LIMIT,
		);

		try {
			const { results: sourceRows } = await c.env.DB.prepare(
				"SELECT category FROM articles WHERE slug = ? AND (status = 'published' OR status IS NULL)",
			)
				.bind(slug)
				.all<{ category: string | null }>();

			if (!sourceRows || sourceRows.length === 0) {
				return notFound(c, "Article not found");
			}

			const category = sourceRows[0].category ?? null;

			// Single query: rank category matches first, then most recent.
			// When source has no category, the CASE collapses to one bucket and returns latest published.
			const { results } = await c.env.DB.prepare(
				`SELECT ${ARTICLE_SUMMARY_COLUMNS} FROM articles
				 WHERE slug != ?
				   AND (status = 'published' OR status IS NULL)
				 ORDER BY
				   CASE WHEN ? IS NOT NULL AND category = ? THEN 0 ELSE 1 END,
				   date DESC
				 LIMIT ?`,
			)
				.bind(slug, category, category, limit)
				.all<ArticleSummary>();

			const response = ok(c, { items: results ?? [] });
			response.headers.set(
				"Cache-Control",
				`public, max-age=${CACHE_TTL_DETAIL}, stale-while-revalidate=600`,
			);
			return response;
		} catch (error) {
			return internalError(c, "Failed to fetch related articles", error);
		}
	});

	// Prev/next adjacency for article navigation + a short "latest" sidebar list.
	// Replaces the client fetching up to 100 article summaries just to compute
	// neighbours. Registered BEFORE "/articles/:slug" so Hono matches the more
	// specific path first.
	app.get("/articles/:slug/adjacent", async (c) => {
		const slug = c.req.param("slug");

		if (!isValidSlug(slug)) {
			return bad(c, "Invalid slug format");
		}

		try {
			// Source article's date drives the adjacency window.
			const source = await c.env.DB.prepare(
				"SELECT date FROM articles WHERE slug = ? AND (status = 'published' OR status IS NULL)",
			)
				.bind(slug)
				.first<{ date: string }>();

			if (!source) {
				return notFound(c, "Article not found");
			}

			const listColumns = "slug, title, date, imageUrl, category";
			const publishedClause =
				"(status = 'published' OR status IS NULL)";

			const [previous, next, latestRows] = await Promise.all([
				// "previous" = the article just before this one in date-DESC order
				// (older or equal date; ties broken by slug for determinism).
				c.env.DB.prepare(
					`SELECT ${listColumns} FROM articles
					 WHERE ${publishedClause} AND slug != ?
					   AND (date < ? OR (date = ? AND slug > ?))
					 ORDER BY date DESC, slug ASC LIMIT 1`,
				)
					.bind(slug, source.date, source.date, slug)
					.first<ArticleSummary>(),
				// "next" = the article just after this one (newer date).
				c.env.DB.prepare(
					`SELECT ${listColumns} FROM articles
					 WHERE ${publishedClause} AND slug != ?
					   AND (date > ? OR (date = ? AND slug < ?))
					 ORDER BY date ASC, slug DESC LIMIT 1`,
				)
					.bind(slug, source.date, source.date, slug)
					.first<ArticleSummary>(),
				// Latest few for the sidebar, excluding the current article.
				c.env.DB.prepare(
					`SELECT ${listColumns} FROM articles
					 WHERE ${publishedClause} AND slug != ?
					 ORDER BY date DESC LIMIT 3`,
				)
					.bind(slug)
					.all<ArticleSummary>(),
			]);

			const response = ok(c, {
				previous: previous ?? null,
				next: next ?? null,
				latest: latestRows.results ?? [],
			});
			response.headers.set(
				"Cache-Control",
				`public, max-age=${CACHE_TTL_DETAIL}, stale-while-revalidate=600`,
			);
			return response;
		} catch (error) {
			return internalError(c, "Failed to fetch adjacent articles", error);
		}
	});

	app.get("/articles/:slug", async (c) => {
		const slug = c.req.param("slug");

		if (!isValidSlug(slug)) {
			return bad(
				c,
				"Invalid slug format. Use lowercase alphanumeric with hyphens only.",
			);
		}

		try {
			const authenticated = await isAuthenticated(c);
			const { results } = await c.env.DB.prepare(
				authenticated
					? "SELECT * FROM articles WHERE slug = ?"
					: "SELECT * FROM articles WHERE slug = ? AND (status = 'published' OR status IS NULL)",
			)
				.bind(slug)
				.all<Article>();

			if (!results || results.length === 0) {
				return notFound(c, "Article not found");
			}

			const article = results[0];
			const response = ok(c, article);
			if (authenticated) {
				response.headers.set("Cache-Control", "private, no-store");
			} else if (article.status !== "draft") {
				response.headers.set(
					"Cache-Control",
					`public, max-age=${CACHE_TTL_DETAIL}, stale-while-revalidate=600`,
				);
			}
			return response;
		} catch (error) {
			return internalError(c, "Failed to fetch article", error);
		}
	});

	app.post("/articles", requireAuthCompat, async (c) => {
		const articleData = await c.req.json<Article>();

		if (!articleData.slug || !articleData.title) {
			return bad(c, "Slug and title are required");
		}

		if (!isValidSlug(articleData.slug)) {
			return bad(
				c,
				"Invalid slug format. Use lowercase alphanumeric with hyphens only.",
			);
		}

		articleData.title = sanitizeString(articleData.title);
		articleData.author = sanitizeString(articleData.author || "");
		articleData.excerpt = sanitizeString(articleData.excerpt || "");
		// Sanitize content to prevent XSS (using DOMPurify via sanitizeHtml)
		articleData.content = sanitizeHtml(articleData.content || "");

		if (
			articleData.imageUrl &&
			!isValidUrl(articleData.imageUrl, c.req.header("Host"))
		) {
			return bad(c, "Invalid or untrusted image URL");
		}

		if (articleData.category) {
			articleData.category = sanitizeString(articleData.category);
		}

		try {
			const { results: existing } = await c.env.DB.prepare(
				"SELECT id FROM articles WHERE slug = ?",
			)
				.bind(articleData.slug)
				.all();

			if (existing && existing.length > 0) {
				return bad(c, "Article with this slug already exists");
			}

			articleData.id = articleData.slug;
			const status = normalizeStatus(articleData.status);
			await c.env.DB.prepare(
				`INSERT INTO articles (id, slug, title, author, date, imageUrl, excerpt, content, status, category)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			)
				.bind(
					articleData.id,
					articleData.slug,
					articleData.title,
					articleData.author,
					articleData.date,
					articleData.imageUrl,
					articleData.excerpt,
					articleData.content,
					status,
					articleData.category ?? null,
				)
				.run();

			return ok(c, articleData);
		} catch (error) {
			return internalError(c, "Failed to create article", error);
		}
	});

	app.put("/articles/:slug", requireAuthCompat, async (c) => {
		const slug = c.req.param("slug");

		if (!isValidSlug(slug)) {
			return bad(c, "Invalid slug format");
		}

		const articleData = await c.req.json<Partial<Article>>();

		if (articleData.title) {
			articleData.title = sanitizeString(articleData.title);
		}
		if (articleData.author) {
			articleData.author = sanitizeString(articleData.author);
		}
		if (articleData.excerpt) {
			articleData.excerpt = sanitizeString(articleData.excerpt);
		}
		if (
			articleData.imageUrl &&
			!isValidUrl(articleData.imageUrl, c.req.header("Host"))
		) {
			return bad(c, "Invalid or untrusted image URL");
		}
		if (articleData.category !== undefined && articleData.category !== null) {
			articleData.category = sanitizeString(articleData.category);
		}

		try {
			const updateFields: string[] = [];
			const bindValues: (string | number | boolean | null)[] = [];

			if (articleData.title !== undefined) {
				updateFields.push("title = ?");
				bindValues.push(articleData.title);
			}
			if (articleData.author !== undefined) {
				updateFields.push("author = ?");
				bindValues.push(articleData.author);
			}
			if (articleData.date !== undefined) {
				updateFields.push("date = ?");
				bindValues.push(articleData.date);
			}
			if (articleData.imageUrl !== undefined) {
				updateFields.push("imageUrl = ?");
				bindValues.push(articleData.imageUrl);
			}
			if (articleData.excerpt !== undefined) {
				updateFields.push("excerpt = ?");
				bindValues.push(articleData.excerpt);
			}
			if (articleData.content !== undefined) {
				updateFields.push("content = ?");
				// Sanitize content updates
				bindValues.push(sanitizeHtml(articleData.content));
			}
			if (articleData.status !== undefined) {
				updateFields.push("status = ?");
				bindValues.push(normalizeStatus(articleData.status));
			}
			if (articleData.category !== undefined) {
				updateFields.push("category = ?");
				bindValues.push(articleData.category ?? null);
			}

			if (updateFields.length === 0) {
				// Nothing to update — fetch and return current state
				const { results: current } = await c.env.DB.prepare(
					"SELECT * FROM articles WHERE slug = ?",
				)
					.bind(slug)
					.all<Article>();

				if (!current || current.length === 0) {
					return notFound(c, "Article not found");
				}
				return ok(c, current[0]);
			}

			updateFields.push("updated_at = CURRENT_TIMESTAMP");
			bindValues.push(slug);

			// Single UPDATE — check affected rows instead of pre-SELECT
			const result = await c.env.DB.prepare(
				`UPDATE articles SET ${updateFields.join(", ")} WHERE slug = ?`,
			)
				.bind(...bindValues)
				.run();

			const changes = result.meta?.changes ?? 0;
			if (changes === 0) {
				return notFound(c, "Article not found");
			}

			// Re-fetch to return updated record (one query instead of two)
			const { results: updated } = await c.env.DB.prepare(
				"SELECT * FROM articles WHERE slug = ?",
			)
				.bind(slug)
				.all<Article>();

			return ok(c, updated?.[0]);
		} catch (error) {
			return internalError(c, "Failed to update article", error);
		}
	});

	app.delete("/articles/:slug", requireAuthCompat, async (c) => {
		const slug = c.req.param("slug");

		if (!isValidSlug(slug)) {
			return bad(c, "Invalid slug format");
		}

		try {
			const result = await c.env.DB.prepare(
				"DELETE FROM articles WHERE slug = ?",
			)
				.bind(slug)
				.run();

			const changes = result.meta?.changes ?? 0;
			if (changes === 0) {
				return notFound(c, "Article not found");
			}
			return ok(c, { slug, deleted: true });
		} catch (error) {
			return internalError(c, "Failed to delete article", error);
		}
	});
}
