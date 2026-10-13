import { Hono } from "hono";
import { createSession } from "../middleware/auth";
import { authRoutes } from "../routes/auth";
import { articleRoutes } from "../routes/articles";
import { bookRoutes } from "../routes/books";

export interface TestArticle {
	id: string;
	slug: string;
	title: string;
	author: string;
	date: string;
	imageUrl: string;
	excerpt: string;
	content: string;
	status?: "draft" | "published";
	category?: string | null;
}
export interface TestBook {
	id: string;
	slug: string;
	title: string;
	coverKey: string;
	pdfKey: string;
	status: "published" | "private";
	category?: string | null;
	created_at: string;
	updated_at: string;
}

type RateLimitRecord = { count: number; reset_at: number };

export class FakeDb {
	constructor(
		public articles: TestArticle[] = [],
		public books: TestBook[] = [],
		public rateLimits = new Map<string, RateLimitRecord>(),
	) {}

	prepare(sql: string) {
		return {
			bind: (...params: unknown[]) => {
				return {
					all: async <T>() => {
						if (sql.includes("RETURNING count, reset_at")) {
							const key = String(params[0]);
							const resetAt = Number(params[1]);
							const now = Number(params[2]);
							const existing = this.rateLimits.get(key);
							if (!existing || now > existing.reset_at) {
								this.rateLimits.set(key, { count: 1, reset_at: resetAt });
							} else {
								this.rateLimits.set(key, {
									...existing,
									count: existing.count + 1,
								});
							}
							const record = this.rateLimits.get(key)!;
							return { results: [record as T] };
						}

						if (sql.includes("SELECT * FROM articles WHERE slug = ?")) {
							const slug = String(params[0]);
							const onlyPublished = sql.includes(
								"(status = 'published' OR status IS NULL)",
							);
							const results = this.articles.filter((article) => {
								if (article.slug !== slug) return false;
								if (!onlyPublished) return true;
								return article.status === "published" || article.status == null;
							});
							return { results: results as T[] };
						}

						// Related articles: SELECT category FROM articles WHERE slug = ? AND (status = 'published' OR status IS NULL)
						if (sql.includes("SELECT category FROM articles WHERE slug = ?")) {
							const slug = String(params[0]);
							const match = this.articles.find(
								(article) =>
									article.slug === slug &&
									(article.status === "published" || article.status == null),
							);
							return {
								results: match
									? ([{ category: match.category ?? null }] as T[])
									: [],
							};
						}

						// Related articles: SELECT * FROM articles WHERE slug != ? AND (status = ...) ORDER BY CASE ... LIMIT ?
						if (
							sql.includes("FROM articles") &&
							sql.includes("slug != ?") &&
							sql.includes("CASE WHEN")
						) {
							const [excludeSlug, sourceCategory, _categoryAgain, limit] =
								params as [string, string | null, string | null, number];
							const published = this.articles.filter(
								(article) =>
									article.slug !== excludeSlug &&
									(article.status === "published" || article.status == null),
							);
							const sorted = [...published].sort((a, b) => {
								const aMatch =
									sourceCategory != null && a.category === sourceCategory
										? 0
										: 1;
								const bMatch =
									sourceCategory != null && b.category === sourceCategory
										? 0
										: 1;
								if (aMatch !== bMatch) return aMatch - bMatch;
								return b.date.localeCompare(a.date);
							});
							return { results: sorted.slice(0, limit) as T[] };
						}

						if (
							sql.includes("FROM articles") &&
							sql.includes("COUNT(*) OVER() as _total")
						) {
							const onlyPublished = sql.includes(
								"(status = 'published' OR status IS NULL)",
							);
							const filtered = this.articles.filter((article) =>
								onlyPublished
									? article.status === "published" || article.status == null
									: true,
							);
							const mapped = filtered.map((article) => ({
								...article,
								_total: filtered.length,
							}));
							return { results: mapped as T[] };
						}

						// Adjacent: latest 3 — SELECT ... WHERE published AND slug != ?
						// ORDER BY date DESC LIMIT 3 (no date-comparison predicate).
						if (
							sql.includes("FROM articles") &&
							sql.includes("slug != ?") &&
							sql.includes("ORDER BY date DESC LIMIT 3")
						) {
							const excludeSlug = String(params[0]);
							const published = this.articles.filter(
								(article) =>
									article.slug !== excludeSlug &&
									(article.status === "published" || article.status == null),
							);
							const sorted = [...published].sort((a, b) =>
								b.date.localeCompare(a.date),
							);
							return { results: sorted.slice(0, 3) as T[] };
						}

						if (sql.includes("SELECT * FROM books WHERE slug = ?")) {
							const slug = String(params[0]);
							const results = this.books.filter((book) => book.slug === slug);
							return { results: results as T[] };
						}

						throw new Error(`Unhandled SQL all(): ${sql}`);
					},

					run: async () => {


						if (sql.includes("DELETE FROM books WHERE slug = ?")) {
							const slug = String(params[0]);
							const before = this.books.length;
							this.books = this.books.filter((book) => book.slug !== slug);
							return {
								success: true,
								meta: { changes: before - this.books.length },
							};
						}

						throw new Error(`Unhandled SQL run(): ${sql}`);
					},

					first: async <T>() => {
						// Adjacent: source article date lookup.
						if (sql.includes("SELECT date FROM articles WHERE slug = ?")) {
							const slug = String(params[0]);
							const match = this.articles.find(
								(article) =>
									article.slug === slug &&
									(article.status === "published" || article.status == null),
							);
							return (match ? { date: match.date } : null) as T;
						}

						// Adjacent: previous (date DESC) / next (date ASC) single row.
						if (
							sql.includes("FROM articles") &&
							sql.includes("slug != ?") &&
							sql.includes("date < ?")
						) {
							const [slug, date] = params as [string, string];
							const candidates = this.articles.filter(
								(article) =>
									article.slug !== slug &&
									(article.status === "published" || article.status == null) &&
									(article.date < date ||
										(article.date === date && article.slug > slug)),
							);
							const sorted = [...candidates].sort(
								(a, b) =>
									b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug),
							);
							return (sorted[0] ?? null) as T;
						}
						if (
							sql.includes("FROM articles") &&
							sql.includes("slug != ?") &&
							sql.includes("date > ?")
						) {
							const [slug, date] = params as [string, string];
							const candidates = this.articles.filter(
								(article) =>
									article.slug !== slug &&
									(article.status === "published" || article.status == null) &&
									(article.date > date ||
										(article.date === date && article.slug < slug)),
							);
							const sorted = [...candidates].sort(
								(a, b) =>
									a.date.localeCompare(b.date) || b.slug.localeCompare(a.slug),
							);
							return (sorted[0] ?? null) as T;
						}

						// Anything not special-cased above falls through to the all()
						// branches and takes the first row. Stores read single rows with
						// .first() and lists with .all() using the SAME query text, so
						// duplicating branches per method is what made this fake break
						// whenever a query moved between the two.
						const all = await this.prepare(sql)
							.bind(...params)
							.all<T>();
						return (all.results?.[0] ?? null) as T;
					},
				};
			},
		};
	}
}

type RangeShape = { offset?: number; length?: number; suffix?: number };

export class FakeR2Bucket {
	public deletedKeys: string[] = [];

	constructor(private readonly objects = new Map<string, Uint8Array>()) {}

	async head(key: string) {
		const source = this.objects.get(key);
		return source ? { size: source.byteLength } : null;
	}

	async get(key: string, options?: { range?: Headers | RangeShape }) {
		const source = this.objects.get(key);
		if (!source) return null;

		const resolved = this.resolveRange(source, options?.range);
		const slice = source.slice(resolved.offset, resolved.end + 1);
		const body = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.enqueue(slice);
				controller.close();
			},
		});

		return {
			size: source.byteLength,
			body,
			// Mirror R2Object.arrayBuffer(): the handler reads the body once into a
			// buffer and reuses it for both the cache.put() clone and the response.
			arrayBuffer: async () =>
				slice.buffer.slice(
					slice.byteOffset,
					slice.byteOffset + slice.byteLength,
				) as ArrayBuffer,
			range: { offset: resolved.offset, length: slice.byteLength },
			httpMetadata: {
				contentType: key.endsWith(".json")
					? "application/json"
					: key.endsWith(".webp")
						? "image/webp"
						: "application/pdf",
			},
		};
	}

	async delete(key: string) {
		this.deletedKeys.push(key);
		this.objects.delete(key);
	}

	private resolveRange(source: Uint8Array, input?: Headers | RangeShape) {
		const defaultRange = { offset: 0, end: source.byteLength - 1 };
		if (!input) return defaultRange;

		const rangeHeader = input instanceof Headers ? input.get("range") : null;
		if (rangeHeader) {
			const match = /^bytes=(\d+)-(\d+)?$/i.exec(rangeHeader.trim());
			if (match) {
				const offset = Number.parseInt(match[1], 10);
				const end = match[2]
					? Number.parseInt(match[2], 10)
					: source.byteLength - 1;
				return {
					offset: Math.min(offset, source.byteLength - 1),
					end: Math.min(end, source.byteLength - 1),
				};
			}
		}

		if (input instanceof Headers) return defaultRange;

		if (typeof input.suffix === "number") {
			const length = Math.min(input.suffix, source.byteLength);
			return { offset: source.byteLength - length, end: source.byteLength - 1 };
		}

		const offset = Math.max(0, input.offset ?? 0);
		const length = input.length ?? source.byteLength - offset;
		return {
			offset: Math.min(offset, source.byteLength - 1),
			end: Math.min(offset + length - 1, source.byteLength - 1),
		};
	}
}

export function createTestApp(env: Record<string, unknown>) {
	const app = new Hono();
	authRoutes(app as never);
	articleRoutes(app as never);
	bookRoutes(app as never);
	return {
		app,
		env,
	};
}

export async function issueSessionCookie(env: Record<string, unknown>) {
	const token = await createSession({ env } as never);
	return `session=${token}`;
}
