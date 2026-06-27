// @vitest-environment node
import { Hono } from "hono";
import { describe, expect, it, vi } from "vitest";
import { createSession } from "../middleware/auth";
import { authRoutes } from "../routes/auth";
import { articleRoutes } from "../routes/articles";
import { bookRoutes } from "../routes/books";
import {
	BOOK_PDF_ENVELOPE,
	BOOK_PDF_READER_HEADER,
	BOOK_PDF_READER_HEADER_VALUE,
} from "@shared/book-pdf";

interface TestArticle {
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

interface TestBook {
	id: string;
	slug: string;
	title: string;
	coverKey: string;
	pdfKey: string;
	status: "published" | "private";
	pageImageManifestKey?: string | null;
	pageImageReady?: number | null;
	pageImageVersion?: number | null;
	category?: string | null;
	created_at: string;
	updated_at: string;
}

type RateLimitRecord = { count: number; reset_at: number };

class FakeDb {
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
						if (sql.includes("SELECT count, reset_at FROM rate_limits")) {
							const key = String(params[0]);
							const record = this.rateLimits.get(key);
							return { results: record ? [record] : ([] as T[]) };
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

						if (sql.includes("SELECT * FROM books WHERE slug = ?")) {
							const slug = String(params[0]);
							const results = this.books.filter((book) => book.slug === slug);
							return { results: results as T[] };
						}

						// Related books: SELECT category FROM books WHERE slug = ? AND status = 'published'
						if (sql.includes("SELECT category FROM books WHERE slug = ?")) {
							const slug = String(params[0]);
							const match = this.books.find(
								(book) => book.slug === slug && book.status === "published",
							);
							return {
								results: match
									? ([{ category: match.category ?? null }] as T[])
									: [],
							};
						}

						// Related books: SELECT * FROM books WHERE slug != ? AND status = 'published' ORDER BY CASE ... LIMIT ?
						if (
							sql.includes("FROM books") &&
							sql.includes("slug != ?") &&
							sql.includes("CASE WHEN")
						) {
							const [excludeSlug, sourceCategory, _categoryAgain, limit] =
								params as [string, string | null, string | null, number];
							const published = this.books.filter(
								(book) =>
									book.slug !== excludeSlug && book.status === "published",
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
								return b.created_at.localeCompare(a.created_at);
							});
							return { results: sorted.slice(0, limit) as T[] };
						}

						throw new Error(`Unhandled SQL all(): ${sql}`);
					},

					run: async () => {
						if (sql.includes("INSERT OR REPLACE INTO rate_limits")) {
							const [key, count, resetAt] = params as [string, number, number];
							this.rateLimits.set(key, { count, reset_at: resetAt });
							return { success: true, meta: { changes: 1 } };
						}

						if (
							sql.includes(
								"UPDATE rate_limits SET count = count + 1 WHERE key = ?",
							)
						) {
							const key = String(params[0]);
							const record = this.rateLimits.get(key);
							if (!record)
								throw new Error(`Missing rate limit record for ${key}`);
							this.rateLimits.set(key, { ...record, count: record.count + 1 });
							return { success: true, meta: { changes: 1 } };
						}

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
				};
			},
		};
	}
}

type RangeShape = { offset?: number; length?: number; suffix?: number };

class FakeR2Bucket {
	public deletedKeys: string[] = [];

	constructor(private readonly objects = new Map<string, Uint8Array>()) {}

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

function createTestApp(env: Record<string, unknown>) {
	const app = new Hono();
	authRoutes(app as never);
	articleRoutes(app as never);
	bookRoutes(app as never);
	return {
		app,
		env,
	};
}

async function issueSessionCookie(env: Record<string, unknown>) {
	const token = await createSession({ env } as never);
	return `session=${token}`;
}

describe("worker routes regressions", () => {
	it("does not expose drafts publicly via include_drafts=true", async () => {
		const env = {
			DB: new FakeDb([
				{
					id: "published-post",
					slug: "published-post",
					title: "Published",
					author: "Admin",
					date: "2026-04-28",
					imageUrl: "/cover.webp",
					excerpt: "excerpt",
					content: "content",
					status: "published",
				},
				{
					id: "draft-post",
					slug: "draft-post",
					title: "Draft",
					author: "Admin",
					date: "2026-04-28",
					imageUrl: "/cover.webp",
					excerpt: "excerpt",
					content: "content",
					status: "draft",
				},
			]),
			R2_IMAGES: new FakeR2Bucket(),
			AI: { run: vi.fn() },
			ASSETS: {},
			ADMIN_PASSWORD: "secret-password",
			RECAPTCHA_ENABLED: "false",
			SESSION_SECRET: "session-secret",
		};

		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/articles?include_drafts=true",
			{},
			env,
		);
		const payload = (await response.json()) as {
			data: { items: TestArticle[] };
		};

		expect(response.status).toBe(200);
		expect(payload.data.items.map((item) => item.slug)).toEqual([
			"published-post",
		]);
	});

	it("allows authenticated admin to fetch draft article detail", async () => {
		const env = {
			DB: new FakeDb([
				{
					id: "draft-post",
					slug: "draft-post",
					title: "Draft",
					author: "Admin",
					date: "2026-04-28",
					imageUrl: "/cover.webp",
					excerpt: "excerpt",
					content: "content",
					status: "draft",
				},
			]),
			R2_IMAGES: new FakeR2Bucket(),
			AI: { run: vi.fn() },
			ASSETS: {},
			ADMIN_PASSWORD: "secret-password",
			RECAPTCHA_ENABLED: "false",
			SESSION_SECRET: "session-secret",
		};

		const { app } = createTestApp(env);
		const cookie = await issueSessionCookie(env);
		const response = await app.request(
			"http://localhost/articles/draft-post",
			{ headers: { Cookie: cookie } },
			env,
		);
		const payload = (await response.json()) as { data: TestArticle };

		expect(response.status).toBe(200);
		expect(payload.data.slug).toBe("draft-post");
	});

	it("keeps the login rate limit active for more than one second", async () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date("2026-04-28T00:00:00Z"));

		const env = {
			DB: new FakeDb(),
			R2_IMAGES: new FakeR2Bucket(),
			AI: { run: vi.fn() },
			ASSETS: {},
			ADMIN_PASSWORD: "secret-password",
			RECAPTCHA_ENABLED: "false",
			SESSION_SECRET: "session-secret",
		};

		const { app } = createTestApp(env);

		for (let attempt = 0; attempt < 5; attempt += 1) {
			const response = await app.request(
				"http://localhost/admin/login",
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ password: "wrong-password" }),
				},
				env,
			);

			expect(response.status).toBe(401);
		}

		const blocked = await app.request(
			"http://localhost/admin/login",
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ password: "wrong-password" }),
			},
			env,
		);

		expect(blocked.status).toBe(429);

		vi.advanceTimersByTime(1000);

		const stillBlocked = await app.request(
			"http://localhost/admin/login",
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ password: "wrong-password" }),
			},
			env,
		);

		expect(stillBlocked.status).toBe(429);

		vi.useRealTimers();
	});

	it("redirects legacy /pdf URLs to the SPA reader", async () => {
		const env = {
			DB: new FakeDb([], []),
			R2_IMAGES: new FakeR2Bucket(new Map()),
			AI: { run: vi.fn() },
			ASSETS: {},
			ADMIN_PASSWORD: "secret-password",
			RECAPTCHA_ENABLED: "false",
			SESSION_SECRET: "session-secret",
		};

		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/books/sample-book/pdf",
			{},
			env,
		);

		expect(response.status).toBe(302);
		expect(response.headers.get("Location")).toBe("/buku/sample-book");
	});

	it("serves enveloped PDF bytes via POST /read with reader header", async () => {
		const pdfBytes = new TextEncoder().encode("%PDF-1.4 sample");
		const env = {
			DB: new FakeDb(
				[],
				[
					{
						id: "sample-book",
						slug: "sample-book",
						title: "Sample Book",
						coverKey: "books/covers/sample.webp",
						pdfKey: "books/pdf/sample.pdf",
						status: "published",
						created_at: "2026-04-28 10:00:00",
						updated_at: "2026-04-28 10:00:00",
					},
				],
			),
			R2_IMAGES: new FakeR2Bucket(
				new Map([["books/pdf/sample.pdf", pdfBytes]]),
			),
			AI: { run: vi.fn() },
			ASSETS: {},
			ADMIN_PASSWORD: "secret-password",
			RECAPTCHA_ENABLED: "false",
			SESSION_SECRET: "session-secret",
		};

		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/books/sample-book/read",
			{
				method: "POST",
				headers: {
					[BOOK_PDF_READER_HEADER]: BOOK_PDF_READER_HEADER_VALUE,
				},
			},
			env,
		);

		expect(response.status).toBe(200);
		expect(response.headers.get("Content-Type")).toBe("application/octet-stream");
		const body = new Uint8Array(await response.arrayBuffer());
		expect(body.subarray(0, BOOK_PDF_ENVELOPE.byteLength)).toEqual(
			BOOK_PDF_ENVELOPE,
		);
		expect(new TextDecoder().decode(body.subarray(BOOK_PDF_ENVELOPE.byteLength))).toBe(
			"%PDF-1.4 sample",
		);
	});

	it("rejects POST /read without the reader header", async () => {
		const env = {
			DB: new FakeDb(
				[],
				[
					{
						id: "sample-book",
						slug: "sample-book",
						title: "Sample Book",
						coverKey: "books/covers/sample.webp",
						pdfKey: "books/pdf/sample.pdf",
						status: "published",
						created_at: "2026-04-28 10:00:00",
						updated_at: "2026-04-28 10:00:00",
					},
				],
			),
			R2_IMAGES: new FakeR2Bucket(
				new Map([["books/pdf/sample.pdf", new TextEncoder().encode("%PDF-1.4")]]),
			),
			AI: { run: vi.fn() },
			ASSETS: {},
			ADMIN_PASSWORD: "secret-password",
			RECAPTCHA_ENABLED: "false",
			SESSION_SECRET: "session-secret",
		};

		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/books/sample-book/read",
			{ method: "POST" },
			env,
		);

		expect(response.status).toBe(403);
	});

	it("serves PDF byte ranges with 206 responses", async () => {
		const env = {
			DB: new FakeDb(
				[],
				[
					{
						id: "sample-book",
						slug: "sample-book",
						title: "Sample Book",
						coverKey: "books/covers/sample.webp",
						pdfKey: "books/pdf/sample.pdf",
						status: "published",
						created_at: "2026-04-28 10:00:00",
						updated_at: "2026-04-28 10:00:00",
					},
				],
			),
			R2_IMAGES: new FakeR2Bucket(
				new Map([["books/pdf/sample.pdf", new TextEncoder().encode("abcdef")]]),
			),
			AI: { run: vi.fn() },
			ASSETS: {},
			ADMIN_PASSWORD: "secret-password",
			RECAPTCHA_ENABLED: "false",
			SESSION_SECRET: "session-secret",
		};

		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/books/sample-book/read",
			{ headers: { Range: "bytes=0-2" } },
			env,
		);

		expect(response.status).toBe(206);
		expect(response.headers.get("Content-Type")).toBe("application/octet-stream");
		expect(response.headers.get("Content-Range")).toBe("bytes 0-2/6");
		expect(response.headers.get("Accept-Ranges")).toBe("bytes");
		expect(await response.text()).toBe("abc");
	});

	it("serves published page image manifests publicly", async () => {
		const manifest = JSON.stringify({
			version: 1,
			pages: [
				{
					index: 0,
					key: "books/pages/sample-book/v1/page-1.webp",
					thumbKey: "books/pages/sample-book/v1/thumb-1.webp",
					width: 1200,
					height: 1600,
					size: 1234,
					contentType: "image/webp",
				},
			],
		});
		const env = {
			DB: new FakeDb(
				[],
				[
					{
						id: "sample-book",
						slug: "sample-book",
						title: "Sample Book",
						coverKey: "books/covers/sample.webp",
						pdfKey: "books/pdf/sample.pdf",
						status: "published",
						pageImageManifestKey: "books/pages/sample-book/v1/manifest.json",
						pageImageReady: 1,
						pageImageVersion: 1,
						created_at: "2026-04-28 10:00:00",
						updated_at: "2026-04-28 10:00:00",
					},
				],
			),
			R2_IMAGES: new FakeR2Bucket(
				new Map([
					[
						"books/pages/sample-book/v1/manifest.json",
						new TextEncoder().encode(manifest),
					],
				]),
			),
			AI: { run: vi.fn() },
			ASSETS: {},
			ADMIN_PASSWORD: "secret-password",
			RECAPTCHA_ENABLED: "false",
			SESSION_SECRET: "session-secret",
		};

		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/books/sample-book/pages",
			{},
			env,
		);
		const payload = (await response.json()) as {
			data: { pages: Array<{ imageUrl: string; thumbUrl: string }> };
		};

		expect(response.status).toBe(200);
		expect(response.headers.get("Cache-Control")).toContain("public");
		expect(payload.data.pages[0].imageUrl).toBe(
			"/api/v1/books/sample-book/pages/1",
		);
		expect(payload.data.pages[0].thumbUrl).toBe(
			"/api/v1/books/sample-book/pages/1?thumb=true",
		);
	});

	it("does not expose private page image manifests publicly", async () => {
		const env = {
			DB: new FakeDb(
				[],
				[
					{
						id: "private-book",
						slug: "private-book",
						title: "Private Book",
						coverKey: "books/covers/private.webp",
						pdfKey: "books/pdf/private.pdf",
						status: "private",
						pageImageManifestKey: "books/pages/private-book/v1/manifest.json",
						pageImageReady: 1,
						pageImageVersion: 1,
						created_at: "2026-04-28 10:00:00",
						updated_at: "2026-04-28 10:00:00",
					},
				],
			),
			R2_IMAGES: new FakeR2Bucket(),
			AI: { run: vi.fn() },
			ASSETS: {},
			ADMIN_PASSWORD: "secret-password",
			RECAPTCHA_ENABLED: "false",
			SESSION_SECRET: "session-secret",
		};

		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/books/private-book/pages",
			{},
			env,
		);

		expect(response.status).toBe(404);
	});

	it("serves published page images with image headers", async () => {
		const manifest = JSON.stringify({
			version: 1,
			pages: [
				{
					index: 0,
					key: "books/pages/sample-book/v1/page-1.webp",
					thumbKey: "books/pages/sample-book/v1/thumb-1.webp",
					width: 1200,
					height: 1600,
					size: 3,
					contentType: "image/webp",
				},
			],
		});
		const env = {
			DB: new FakeDb(
				[],
				[
					{
						id: "sample-book",
						slug: "sample-book",
						title: "Sample Book",
						coverKey: "books/covers/sample.webp",
						pdfKey: "books/pdf/sample.pdf",
						status: "published",
						pageImageManifestKey: "books/pages/sample-book/v1/manifest.json",
						pageImageReady: 1,
						pageImageVersion: 1,
						created_at: "2026-04-28 10:00:00",
						updated_at: "2026-04-28 10:00:00",
					},
				],
			),
			R2_IMAGES: new FakeR2Bucket(
				new Map([
					[
						"books/pages/sample-book/v1/manifest.json",
						new TextEncoder().encode(manifest),
					],
					[
						"books/pages/sample-book/v1/page-1.webp",
						new TextEncoder().encode("img"),
					],
				]),
			),
			AI: { run: vi.fn() },
			ASSETS: {},
			ADMIN_PASSWORD: "secret-password",
			RECAPTCHA_ENABLED: "false",
			SESSION_SECRET: "session-secret",
		};

		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/books/sample-book/pages/1",
			{},
			env,
		);

		expect(response.status).toBe(200);
		expect(response.headers.get("Content-Type")).toBe("image/webp");
		expect(response.headers.get("Cache-Control")).toContain("public");
		expect(await response.text()).toBe("img");
	});

	it("does not expose private page images publicly", async () => {
		const manifest = JSON.stringify({
			version: 1,
			pages: [
				{
					index: 0,
					key: "books/pages/private-book/v1/page-1.webp",
					thumbKey: "books/pages/private-book/v1/thumb-1.webp",
					width: 1200,
					height: 1600,
					size: 3,
					contentType: "image/webp",
				},
			],
		});
		const env = {
			DB: new FakeDb(
				[],
				[
					{
						id: "private-book",
						slug: "private-book",
						title: "Private Book",
						coverKey: "books/covers/private.webp",
						pdfKey: "books/pdf/private.pdf",
						status: "private",
						pageImageManifestKey: "books/pages/private-book/v1/manifest.json",
						pageImageReady: 1,
						pageImageVersion: 1,
						created_at: "2026-04-28 10:00:00",
						updated_at: "2026-04-28 10:00:00",
					},
				],
			),
			R2_IMAGES: new FakeR2Bucket(
				new Map([
					[
						"books/pages/private-book/v1/manifest.json",
						new TextEncoder().encode(manifest),
					],
					[
						"books/pages/private-book/v1/page-1.webp",
						new TextEncoder().encode("img"),
					],
				]),
			),
			AI: { run: vi.fn() },
			ASSETS: {},
			ADMIN_PASSWORD: "secret-password",
			RECAPTCHA_ENABLED: "false",
			SESSION_SECRET: "session-secret",
		};

		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/books/private-book/pages/1",
			{},
			env,
		);

		expect(response.status).toBe(404);
	});

	it("deletes page image assets when deleting a book", async () => {
		const manifest = JSON.stringify({
			version: 1,
			pages: [
				{
					index: 0,
					key: "books/pages/sample-book/v1/page-1.webp",
					thumbKey: "books/pages/sample-book/v1/thumb-1.webp",
					width: 1200,
					height: 1600,
					size: 3,
					contentType: "image/webp",
				},
			],
		});
		const r2 = new FakeR2Bucket(
			new Map([
				["books/covers/sample.webp", new TextEncoder().encode("cover")],
				["books/pdf/sample.pdf", new TextEncoder().encode("pdf")],
				[
					"books/pages/sample-book/v1/manifest.json",
					new TextEncoder().encode(manifest),
				],
				[
					"books/pages/sample-book/v1/page-1.webp",
					new TextEncoder().encode("page"),
				],
				[
					"books/pages/sample-book/v1/thumb-1.webp",
					new TextEncoder().encode("thumb"),
				],
			]),
		);
		const env = {
			DB: new FakeDb(
				[],
				[
					{
						id: "sample-book",
						slug: "sample-book",
						title: "Sample Book",
						coverKey: "books/covers/sample.webp",
						pdfKey: "books/pdf/sample.pdf",
						status: "published",
						pageImageManifestKey: "books/pages/sample-book/v1/manifest.json",
						pageImageReady: 1,
						pageImageVersion: 1,
						created_at: "2026-04-28 10:00:00",
						updated_at: "2026-04-28 10:00:00",
					},
				],
			),
			R2_IMAGES: r2,
			AI: { run: vi.fn() },
			ASSETS: {},
			ADMIN_PASSWORD: "secret-password",
			RECAPTCHA_ENABLED: "false",
			SESSION_SECRET: "session-secret",
		};

		const { app } = createTestApp(env);
		const cookie = await issueSessionCookie(env);
		const response = await app.request(
			"http://localhost/books/sample-book",
			{
				method: "DELETE",
				headers: {
					Cookie: cookie,
					Origin: "http://localhost",
				},
			},
			env,
		);

		expect(response.status).toBe(200);
		expect(r2.deletedKeys).toEqual(
			expect.arrayContaining([
				"books/covers/sample.webp",
				"books/pdf/sample.pdf",
				"books/pages/sample-book/v1/manifest.json",
				"books/pages/sample-book/v1/page-1.webp",
				"books/pages/sample-book/v1/thumb-1.webp",
			]),
		);
	});

	it("returns related articles ranked by category match, latest-first", async () => {
		const env = {
			DB: new FakeDb([
				{
					id: "source",
					slug: "source",
					title: "Source",
					author: "A",
					date: "2026-05-01",
					imageUrl: "/x.webp",
					excerpt: "e",
					content: "c",
					status: "published",
					category: "Filsafat",
				},
				{
					id: "a",
					slug: "a",
					title: "Same category, older",
					author: "A",
					date: "2026-04-01",
					imageUrl: "/x.webp",
					excerpt: "e",
					content: "c",
					status: "published",
					category: "Filsafat",
				},
				{
					id: "b",
					slug: "b",
					title: "Other category, newer",
					author: "A",
					date: "2026-04-15",
					imageUrl: "/x.webp",
					excerpt: "e",
					content: "c",
					status: "published",
					category: "Sejarah",
				},
				{
					id: "draft",
					slug: "draft-post",
					title: "Draft",
					author: "A",
					date: "2026-05-20",
					imageUrl: "/x.webp",
					excerpt: "e",
					content: "c",
					status: "draft",
					category: "Filsafat",
				},
			]),
		};

		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/articles/source/related?limit=3",
			undefined,
			env,
		);

		expect(response.status).toBe(200);
		const body = (await response.json()) as {
			data: { items: { slug: string }[] };
		};
		const slugs = body.data.items.map((item) => item.slug);
		// Same-category match comes first (a), then other category (b). Source itself excluded. Draft excluded.
		expect(slugs).toEqual(["a", "b"]);
	});

	it("returns 404 for related articles when source slug missing", async () => {
		const env = { DB: new FakeDb([]) };
		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/articles/no-such/related",
			undefined,
			env,
		);
		expect(response.status).toBe(404);
	});

	it("returns related books ranked by category match, latest-first", async () => {
		const env = {
			DB: new FakeDb(
				[],
				[
					{
						id: "source",
						slug: "source-book",
						title: "Source Book",
						coverKey: "x",
						pdfKey: "x",
						status: "published",
						category: "Mantra",
						created_at: "2026-05-01",
						updated_at: "2026-05-01",
					},
					{
						id: "alt-mantra",
						slug: "alt-mantra",
						title: "Other Mantra (older)",
						coverKey: "x",
						pdfKey: "x",
						status: "published",
						category: "Mantra",
						created_at: "2026-04-01",
						updated_at: "2026-04-01",
					},
					{
						id: "sejarah-newer",
						slug: "sejarah-newer",
						title: "Sejarah (newer)",
						coverKey: "x",
						pdfKey: "x",
						status: "published",
						category: "Sejarah",
						created_at: "2026-04-20",
						updated_at: "2026-04-20",
					},
					{
						id: "private-mantra",
						slug: "private-mantra",
						title: "Private (must not appear)",
						coverKey: "x",
						pdfKey: "x",
						status: "private",
						category: "Mantra",
						created_at: "2026-05-15",
						updated_at: "2026-05-15",
					},
				],
			),
		};

		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/books/source-book/related",
			undefined,
			env,
		);

		expect(response.status).toBe(200);
		const body = (await response.json()) as {
			data: { items: { slug: string }[] };
		};
		const slugs = body.data.items.map((item) => item.slug);
		expect(slugs).toEqual(["alt-mantra", "sejarah-newer"]);
	});

	it("returns 404 for related books when source slug missing or private", async () => {
		const env = {
			DB: new FakeDb(
				[],
				[
					{
						id: "private",
						slug: "private-book",
						title: "Private",
						coverKey: "x",
						pdfKey: "x",
						status: "private",
						created_at: "2026-05-01",
						updated_at: "2026-05-01",
					},
				],
			),
		};
		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/books/private-book/related",
			undefined,
			env,
		);
		expect(response.status).toBe(404);
	});
});
