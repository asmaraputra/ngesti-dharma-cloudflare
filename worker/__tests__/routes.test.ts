// @vitest-environment node
import { Hono } from "hono";
import { describe, expect, it, vi } from "vitest";
import worker from "../index";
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
						const all = await (async () => {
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
							throw new Error(`Unhandled SQL first(): ${sql}`);
						})();
						return all.results?.[0] ?? null;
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
	it("keeps CAPTCHA enabled on production hosts despite a stale false flag", async () => {
		const { app, env } = createTestApp({ RECAPTCHA_ENABLED: "false" });
		const response = await app.request(
			"https://ngesti-dharma.com/admin/login-config",
			{},
			env,
		);
		const payload = (await response.json()) as {
			data: { recaptchaEnabled: boolean };
		};

		expect(payload.data.recaptchaEnabled).toBe(true);
	});

	it("registers the admin login endpoint outside the v1 API prefix", async () => {
		const response = await worker.request(
			"http://localhost/api/admin/login",
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({}),
			},
			{ ADMIN_PASSWORD: "secret-password" } as never,
		);

		expect(response.status).toBe(400);
	});

	it("serves SPA HTML with a warning-free report-only CSP", async () => {
		const response = await worker.request(
			"https://ngesti-dharma.com/admin/login",
			{},
			{
				ASSETS: {
					fetch: () =>
						Promise.resolve(
							new Response("<!doctype html><html></html>", {
								headers: { "Content-Type": "text/html" },
							}),
						),
				},
			} as never,
		);
		const policy = response.headers.get(
			"Content-Security-Policy-Report-Only",
		);
		const stylePolicy = policy
			?.split("; ")
			.find((directive) => directive.startsWith("style-src "));

		expect(policy).toContain("https://static.cloudflareinsights.com");
		expect(policy).toContain("https://cloudflareinsights.com");
		expect(policy).not.toContain("upgrade-insecure-requests");
		expect(stylePolicy).toBe(
			"style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.disquscdn.com",
		);
	});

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

	it("keeps book creation protected by admin authentication", async () => {
		const { app, env } = createTestApp({});
		const response = await app.request(
			"http://localhost/books",
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Origin: "http://localhost",
				},
				body: JSON.stringify({ slug: "sample-book", title: "Sample Book" }),
			},
			env,
		);

		expect(response.status).toBe(401);
	});

	it("streams book covers without buffering the R2 object", async () => {
		const coverBytes = new TextEncoder().encode("cover-bytes");
		const arrayBuffer = vi.fn().mockResolvedValue(coverBytes.buffer);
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
						status: "published" as const,
						created_at: "2026-04-28 10:00:00",
						updated_at: "2026-04-28 10:00:00",
					},
				],
			),
			R2_IMAGES: {
				get: vi.fn().mockResolvedValue({
					body: new ReadableStream<Uint8Array>({
						start(controller) {
							controller.enqueue(coverBytes);
							controller.close();
						},
					}),
					arrayBuffer,
					httpMetadata: { contentType: "image/webp" },
				}),
			},
		};

		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/books/sample-book/cover",
			{},
			env,
		);

		expect(response.status).toBe(200);
		expect(response.headers.get("Content-Type")).toBe("image/webp");
		expect(new Uint8Array(await response.arrayBuffer())).toEqual(coverBytes);
		expect(arrayBuffer).not.toHaveBeenCalled();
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

});
