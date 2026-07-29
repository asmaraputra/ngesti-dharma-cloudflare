import type { D1Database } from "@cloudflare/workers-types";
import type { BookStatus, DigitalBook, DigitalBookAdmin } from "@shared/types";
import type { BookRecord } from "../book-utils";
import { toAdminBook, toPublicBook } from "../book-utils";
import type { Env } from "../core-utils";
import { buildUpdateSet, type D1BindValue } from "../lib/query-helpers";
import { pickStore } from "./registry";

/**
 * Public visibility for books: published only. Unlike articles, a NULL status is
 * NOT public (books always ship with an explicit status). Keep the two rules apart.
 */
export const BOOK_PUBLIC_PREDICATE = "status = 'published'";

export interface BookListQuery {
	limit: number;
	offset: number;
	includePrivate: boolean;
}

export interface BookListResult {
	items: (DigitalBook | DigitalBookAdmin)[];
	total: number;
}

export interface BookSitemapRow {
	slug: string;
	updated_at: string | null;
}

export interface BookSeoRow {
	title: string;
	description: string | null;
	coverKey: string | null;
	author: string | null;
	pageCount: number | null;
	year: number | null;
}

export interface BookAssetRefRow {
	coverKey: string;
	pdfKey: string;
	pageImageManifestKey: string | null;
}

export interface BookInsert {
	id: string;
	slug: string;
	title: string;
	coverKey: string;
	pdfKey: string;
	status: BookStatus;
	pageCount: number | null;
	author: string | null;
	description: string | null;
	category: string | null;
	year: number | null;
}

export interface BookPatch {
	title?: string;
	coverKey?: string;
	pdfKey?: string;
	status?: BookStatus;
	pageCount?: number | null;
	author?: string | null;
	description?: string | null;
	category?: string | null;
	year?: number | null;
}

export interface BookStore {
	list(query: BookListQuery): Promise<BookListResult>;
	/** Raw row by slug, no visibility filter. Callers gate with isBookVisibleToPublic. */
	findBySlug(slug: string): Promise<BookRecord | null>;
	exists(slug: string): Promise<boolean>;
	insert(book: BookInsert): Promise<void>;
	/** Applies the patch and returns the fresh row, or null when the slug is gone. */
	updateFields(slug: string, patch: BookPatch): Promise<BookRecord | null>;
	remove(slug: string): Promise<boolean>;
	listPublicSitemapRows(): Promise<BookSitemapRow[]>;
	findPublicSeoRow(slug: string): Promise<BookSeoRow | null>;
	publicSlugExists(slug: string): Promise<boolean>;
	listAssetRefs(): Promise<BookAssetRefRow[]>;
}

function d1BookStore(db: D1Database): BookStore {
	return {
		async list(query) {
			const conditions: string[] = [];
			const bindValues: D1BindValue[] = [];

			if (!query.includePrivate) {
				conditions.push(BOOK_PUBLIC_PREDICATE);
			}

			const whereClause =
				conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

			const { results } = await db
				.prepare(
					`SELECT *, COUNT(*) OVER() as _total FROM books ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
				)
				.bind(...bindValues, query.limit, query.offset)
				.all<BookRecord & { _total: number }>();

			return {
				total: results?.[0]?._total ?? 0,
				items: (results ?? []).map(({ _total: _, ...record }) =>
					query.includePrivate ? toAdminBook(record) : toPublicBook(record),
				),
			};
		},

		async findBySlug(slug) {
			const row = await db
				.prepare("SELECT * FROM books WHERE slug = ?")
				.bind(slug)
				.first<BookRecord>();
			return row ?? null;
		},

		async exists(slug) {
			const row = await db
				.prepare("SELECT id FROM books WHERE slug = ?")
				.bind(slug)
				.first<{ id: string }>();
			return row != null;
		},

		async insert(book) {
			await db
				.prepare(
					`INSERT INTO books (id, slug, title, coverKey, pdfKey, status, pageCount, pageImageManifestKey, pageImageReady, pageImageVersion, author, description, category, year)
         VALUES (?, ?, ?, ?, ?, ?, ?, null, 0, 0, ?, ?, ?, ?)`,
				)
				.bind(
					book.id,
					book.slug,
					book.title,
					book.coverKey,
					book.pdfKey,
					book.status,
					book.pageCount,
					book.author,
					book.description,
					book.category,
					book.year,
				)
				.run();
		},

		async updateFields(slug, patch) {
			const update = buildUpdateSet({
				title: patch.title,
				coverKey: patch.coverKey,
				pdfKey: patch.pdfKey,
				status: patch.status,
				pageCount: patch.pageCount,
				author: patch.author,
				description: patch.description,
				category: patch.category,
				year: patch.year,
			});

			if (update) {
				const result = await db
					.prepare(`UPDATE books SET ${update.assignments} WHERE slug = ?`)
					.bind(...update.values, slug)
					.run();
				if ((result.meta?.changes ?? 0) === 0) return null;
			}

			return this.findBySlug(slug);
		},

		async remove(slug) {
			const result = await db
				.prepare("DELETE FROM books WHERE slug = ?")
				.bind(slug)
				.run();
			return (result.meta?.changes ?? 0) > 0;
		},

		async listPublicSitemapRows() {
			const { results } = await db
				.prepare(
					`SELECT slug, updated_at FROM books WHERE ${BOOK_PUBLIC_PREDICATE}`,
				)
				.all<BookSitemapRow>();
			return results ?? [];
		},

		async findPublicSeoRow(slug) {
			const row = await db
				.prepare(
					`SELECT title, description, coverKey, author, pageCount, year FROM books WHERE slug = ? AND ${BOOK_PUBLIC_PREDICATE}`,
				)
				.bind(slug)
				.first<BookSeoRow>();
			return row ?? null;
		},

		async publicSlugExists(slug) {
			const row = await db
				.prepare(
					`SELECT slug FROM books WHERE slug = ? AND ${BOOK_PUBLIC_PREDICATE}`,
				)
				.bind(slug)
				.first<{ slug: string }>();
			return row != null;
		},

		async listAssetRefs() {
			const { results } = await db
				.prepare("SELECT coverKey, pdfKey, pageImageManifestKey FROM books")
				.all<BookAssetRefRow>();
			return results ?? [];
		},
	};
}

export function bookStore(env: Env): BookStore {
	return pickStore(env, "books", () => d1BookStore(env.DB));
}
