import type { D1Database } from "@cloudflare/workers-types";
import type { Article, ArticleStatus, ArticleSummary } from "@shared/types";
import type { Env } from "../core-utils";
import { buildUpdateSet, type D1BindValue } from "../lib/query-helpers";
import { pickStore } from "./registry";

/**
 * Public visibility for articles: rows written before migration 0006 have a NULL
 * status and must stay readable. This is deliberately MORE tolerant than the book
 * rule (books/stores/books.ts) - do not merge the two.
 */
export const ARTICLE_PUBLIC_PREDICATE =
	"(status = 'published' OR status IS NULL)";

export function isArticleVisibleToPublic(
	article: Pick<Article, "status">,
): boolean {
	return article.status === "published" || article.status == null;
}

/** List/card columns: omits the heavy `content` HTML body. */
const SUMMARY_COLUMNS =
	"id, slug, title, author, date, imageUrl, excerpt, category, status";
const NAV_COLUMNS = "slug, title, date, imageUrl, category";

export interface ArticleListQuery {
	limit: number;
	offset: number;
	includeDrafts: boolean;
	search?: string;
	category?: string;
}

export interface ArticleListResult {
	items: ArticleSummary[];
	total: number;
}

export interface ArticleAdjacency {
	previous: ArticleSummary | null;
	next: ArticleSummary | null;
	latest: ArticleSummary[];
}

export interface ArticleSeoRow {
	title: string;
	excerpt: string;
	imageUrl: string;
	author: string;
	date: string;
	updated_at: string | null;
}

export interface ArticleSitemapRow {
	slug: string;
	updated_at: string | null;
}

export interface ArticleInsert {
	id: string;
	slug: string;
	title: string;
	author: string;
	date: string;
	imageUrl: string;
	excerpt: string;
	content: string;
	status: ArticleStatus;
	category: string | null;
}

export interface ArticlePatch {
	title?: string;
	author?: string;
	date?: string;
	imageUrl?: string;
	excerpt?: string;
	content?: string;
	status?: ArticleStatus;
	category?: string | null;
}

export interface ArticleStore {
	list(query: ArticleListQuery): Promise<ArticleListResult>;
	/** Public category of a published article, or null when the slug is not visible. */
	findPublicCategory(slug: string): Promise<{ category: string | null } | null>;
	listRelated(
		slug: string,
		category: string | null,
		limit: number,
	): Promise<ArticleSummary[]>;
	findPublicDate(slug: string): Promise<string | null>;
	findAdjacent(slug: string, date: string): Promise<ArticleAdjacency>;
	findBySlug(
		slug: string,
		options: { includeDrafts: boolean },
	): Promise<Article | null>;
	exists(slug: string): Promise<boolean>;
	insert(article: ArticleInsert): Promise<void>;
	/** Applies the patch and returns the fresh row, or null when the slug is gone. */
	updateFields(slug: string, patch: ArticlePatch): Promise<Article | null>;
	remove(slug: string): Promise<boolean>;
	countUsingCategory(categoryName: string): Promise<number>;
	listPublicSitemapRows(): Promise<ArticleSitemapRow[]>;
	findPublicSeoRow(slug: string): Promise<ArticleSeoRow | null>;
	publicSlugExists(slug: string): Promise<boolean>;
	listImageRefs(): Promise<{ imageUrl: string; content: string | null }[]>;
}

function d1ArticleStore(db: D1Database): ArticleStore {
	return {
		async list(query) {
			const conditions: string[] = [];
			const bindValues: D1BindValue[] = [];

			if (!query.includeDrafts) {
				conditions.push(ARTICLE_PUBLIC_PREDICATE);
			}
			if (query.search) {
				// ponytail: content LIKE '%term%' full-scans - FTS5 if search latency matters
				conditions.push("(title LIKE ? OR excerpt LIKE ? OR content LIKE ?)");
				const pattern = `%${query.search}%`;
				bindValues.push(pattern, pattern, pattern);
			}
			if (query.category) {
				conditions.push("category = ?");
				bindValues.push(query.category);
			}

			const whereClause =
				conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

			const { results } = await db
				.prepare(
					`SELECT ${SUMMARY_COLUMNS}, COUNT(*) OVER() as _total FROM articles ${whereClause} ORDER BY date DESC LIMIT ? OFFSET ?`,
				)
				.bind(...bindValues, query.limit, query.offset)
				.all<ArticleSummary & { _total: number }>();

			return {
				total: results?.[0]?._total ?? 0,
				items: results?.map(({ _total: _, ...rest }) => rest) ?? [],
			};
		},

		async findPublicCategory(slug) {
			const row = await db
				.prepare(
					`SELECT category FROM articles WHERE slug = ? AND ${ARTICLE_PUBLIC_PREDICATE}`,
				)
				.bind(slug)
				.first<{ category: string | null }>();
			return row ? { category: row.category ?? null } : null;
		},

		async listRelated(slug, category, limit) {
			// Single query: rank category matches first, then most recent.
			// When source has no category, the CASE collapses to one bucket.
			const { results } = await db
				.prepare(
					`SELECT ${SUMMARY_COLUMNS} FROM articles
					 WHERE slug != ?
					   AND ${ARTICLE_PUBLIC_PREDICATE}
					 ORDER BY
					   CASE WHEN ? IS NOT NULL AND category = ? THEN 0 ELSE 1 END,
					   date DESC
					 LIMIT ?`,
				)
				.bind(slug, category, category, limit)
				.all<ArticleSummary>();
			return results ?? [];
		},

		async findPublicDate(slug) {
			const row = await db
				.prepare(
					`SELECT date FROM articles WHERE slug = ? AND ${ARTICLE_PUBLIC_PREDICATE}`,
				)
				.bind(slug)
				.first<{ date: string }>();
			return row?.date ?? null;
		},

		async findAdjacent(slug, date) {
			const [previous, next, latestRows] = await Promise.all([
				// "previous" = the article just before this one in date-DESC order
				// (older or equal date; ties broken by slug for determinism).
				db
					.prepare(
						`SELECT ${NAV_COLUMNS} FROM articles
						 WHERE ${ARTICLE_PUBLIC_PREDICATE} AND slug != ?
						   AND (date < ? OR (date = ? AND slug > ?))
						 ORDER BY date DESC, slug ASC LIMIT 1`,
					)
					.bind(slug, date, date, slug)
					.first<ArticleSummary>(),
				// "next" = the article just after this one (newer date).
				db
					.prepare(
						`SELECT ${NAV_COLUMNS} FROM articles
						 WHERE ${ARTICLE_PUBLIC_PREDICATE} AND slug != ?
						   AND (date > ? OR (date = ? AND slug < ?))
						 ORDER BY date ASC, slug DESC LIMIT 1`,
					)
					.bind(slug, date, date, slug)
					.first<ArticleSummary>(),
				// Latest few for the sidebar, excluding the current article.
				db
					.prepare(
						`SELECT ${NAV_COLUMNS} FROM articles
						 WHERE ${ARTICLE_PUBLIC_PREDICATE} AND slug != ?
						 ORDER BY date DESC LIMIT 3`,
					)
					.bind(slug)
					.all<ArticleSummary>(),
			]);

			return {
				previous: previous ?? null,
				next: next ?? null,
				latest: latestRows.results ?? [],
			};
		},

		async findBySlug(slug, options) {
			const row = await db
				.prepare(
					options.includeDrafts
						? "SELECT * FROM articles WHERE slug = ?"
						: `SELECT * FROM articles WHERE slug = ? AND ${ARTICLE_PUBLIC_PREDICATE}`,
				)
				.bind(slug)
				.first<Article>();
			return row ?? null;
		},

		async exists(slug) {
			const row = await db
				.prepare("SELECT id FROM articles WHERE slug = ?")
				.bind(slug)
				.first<{ id: string }>();
			return row != null;
		},

		async insert(article) {
			await db
				.prepare(
					`INSERT INTO articles (id, slug, title, author, date, imageUrl, excerpt, content, status, category)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
				)
				.bind(
					article.id,
					article.slug,
					article.title,
					article.author,
					article.date,
					article.imageUrl,
					article.excerpt,
					article.content,
					article.status,
					article.category,
				)
				.run();
		},

		async updateFields(slug, patch) {
			const update = buildUpdateSet({
				title: patch.title,
				author: patch.author,
				date: patch.date,
				imageUrl: patch.imageUrl,
				excerpt: patch.excerpt,
				content: patch.content,
				status: patch.status,
				category: patch.category === undefined ? undefined : patch.category,
			});

			if (update) {
				const result = await db
					.prepare(`UPDATE articles SET ${update.assignments} WHERE slug = ?`)
					.bind(...update.values, slug)
					.run();
				if ((result.meta?.changes ?? 0) === 0) return null;
			}

			return this.findBySlug(slug, { includeDrafts: true });
		},

		async remove(slug) {
			const result = await db
				.prepare("DELETE FROM articles WHERE slug = ?")
				.bind(slug)
				.run();
			return (result.meta?.changes ?? 0) > 0;
		},

		async countUsingCategory(categoryName) {
			const { results } = await db
				.prepare("SELECT id FROM articles WHERE category = ? LIMIT 1")
				.bind(categoryName)
				.all<{ id: string }>();
			return results?.length ?? 0;
		},

		async listPublicSitemapRows() {
			const { results } = await db
				.prepare(
					`SELECT slug, updated_at FROM articles WHERE ${ARTICLE_PUBLIC_PREDICATE}`,
				)
				.all<ArticleSitemapRow>();
			return results ?? [];
		},

		async findPublicSeoRow(slug) {
			const row = await db
				.prepare(
					`SELECT title, excerpt, imageUrl, author, date, updated_at FROM articles WHERE slug = ? AND ${ARTICLE_PUBLIC_PREDICATE}`,
				)
				.bind(slug)
				.first<ArticleSeoRow>();
			return row ?? null;
		},

		async publicSlugExists(slug) {
			const row = await db
				.prepare(
					`SELECT slug FROM articles WHERE slug = ? AND ${ARTICLE_PUBLIC_PREDICATE}`,
				)
				.bind(slug)
				.first<{ slug: string }>();
			return row != null;
		},

		async listImageRefs() {
			const { results } = await db
				.prepare("SELECT imageUrl, content FROM articles")
				.all<{ imageUrl: string; content: string | null }>();
			return results ?? [];
		},
	};
}

export function articleStore(env: Env): ArticleStore {
	return pickStore(env, "articles", () => d1ArticleStore(env.DB));
}
