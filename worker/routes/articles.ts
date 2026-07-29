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
import { resolvePagination } from "../lib/query-helpers";
import { articleStore } from "../stores/articles";
import type { Article, ArticleStatus } from "@shared/types";

// Only two persisted states exist. Never trust a raw `status` from the request
// body — an arbitrary value silently hides the article from every public query
// (which matches only 'published' / NULL). Coerce to a known state.
function normalizeStatus(input: unknown): ArticleStatus {
	return input === "draft" ? "draft" : "published";
}

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const MAX_RELATED_LIMIT = 12;

// Cache TTL constants (seconds)
const CACHE_TTL_LIST = 300; // 5 min for article list — edge-cached to reduce D1 latency on HomePage (PERF-M15)
const CACHE_TTL_DETAIL = 300; // 5 min for article detail (rarely changes)

export function articleRoutes(app: Hono<{ Bindings: Env }>) {
	app.get("/articles", async (c) => {
		try {
			const { page, limit, offset } = resolvePagination(
				{ page: c.req.query("page"), limit: c.req.query("limit") },
				{ defaultLimit: DEFAULT_LIMIT, maxLimit: MAX_LIMIT },
			);
			const includeDrafts =
				c.req.query("include_drafts") === "true" && (await isAuthenticated(c));
			const search = c.req.query("search")?.trim() || "";
			const category = c.req.query("category")?.trim() || "";

			const { items, total } = await articleStore(c.env).list({
				limit,
				offset,
				includeDrafts,
				search,
				category,
			});

			const response = ok(c, {
				items,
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
			const store = articleStore(c.env);
			const source = await store.findPublicCategory(slug);

			if (!source) {
				return notFound(c, "Article not found");
			}

			const items = await store.listRelated(slug, source.category, limit);

			const response = ok(c, { items });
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
			const store = articleStore(c.env);
			// Source article's date drives the adjacency window.
			const date = await store.findPublicDate(slug);

			if (!date) {
				return notFound(c, "Article not found");
			}

			const response = ok(c, await store.findAdjacent(slug, date));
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
			const article = await articleStore(c.env).findBySlug(slug, {
				includeDrafts: authenticated,
			});

			if (!article) {
				return notFound(c, "Article not found");
			}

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
			const store = articleStore(c.env);
			if (await store.exists(articleData.slug)) {
				return bad(c, "Article with this slug already exists");
			}

			articleData.id = articleData.slug;
			const status = normalizeStatus(articleData.status);
			await store.insert({
				id: articleData.id,
				slug: articleData.slug,
				title: articleData.title,
				author: articleData.author,
				date: articleData.date,
				imageUrl: articleData.imageUrl,
				excerpt: articleData.excerpt,
				content: articleData.content,
				status,
				category: articleData.category ?? null,
			});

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
			const updated = await articleStore(c.env).updateFields(slug, {
				title: articleData.title,
				author: articleData.author,
				date: articleData.date,
				imageUrl: articleData.imageUrl,
				excerpt: articleData.excerpt,
				content:
					articleData.content === undefined
						? undefined
						: sanitizeHtml(articleData.content),
				status:
					articleData.status === undefined
						? undefined
						: normalizeStatus(articleData.status),
				category:
					articleData.category === undefined
						? undefined
						: (articleData.category ?? null),
			});

			if (!updated) {
				return notFound(c, "Article not found");
			}

			return ok(c, updated);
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
			const deleted = await articleStore(c.env).remove(slug);
			if (!deleted) {
				return notFound(c, "Article not found");
			}
			return ok(c, { slug, deleted: true });
		} catch (error) {
			return internalError(c, "Failed to delete article", error);
		}
	});
}
