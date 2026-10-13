// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
	BOOK_PDF_ENVELOPE,
	BOOK_PDF_READER_HEADER,
	BOOK_PDF_READER_HEADER_VALUE,
} from "@shared/book-pdf";
import {
	createTestApp,
	FakeDb,
	FakeR2Bucket,
	issueSessionCookie,
} from "./route-test-fixtures";

describe("book routes regressions", () => {
	it("marks authenticated published book detail as private", async () => {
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
			SESSION_SECRET: "session-secret",
		};
		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/books/sample-book",
			{ headers: { Cookie: await issueSessionCookie(env) } },
			env,
		);

		expect(response.headers.get("Cache-Control")).toBe("private, no-store");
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

	// Regression: the reader-header gate used to live in the POST handler only, so
	// `GET /read` with `Range: bytes=0-` returned the raw PDF with no envelope —
	// exactly what a download manager issues. The gate now sits in
	// resolveBookPdfAccess, shared by POST and GET/HEAD.
	it.each([
		["GET", undefined],
		["HEAD", undefined],
		["GET", "bytes=0-"],
		["GET", "bytes=0-2"],
	])("rejects %s /read without the reader header (Range: %s)", async (
		method,
		range,
	) => {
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
			{ method, headers: range ? { Range: range } : undefined },
			env,
		);

		expect(response.status).toBe(403);
		// No PDF bytes may leak, with or without the envelope.
		const body = await response.text();
		expect(body).not.toContain("abcdef");
		expect(body).not.toContain("%PDF-");
	});

	it("answers an unsatisfiable Range with 416, not 500", async () => {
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
			R2_IMAGES: {
				// Mirrors R2: throws when the range starts past the object end.
				get: vi.fn(async (_key: string, options?: { range?: unknown }) => {
					if (options?.range) throw new Error("Range Not Satisfiable");
					return null;
				}),
			},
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
				headers: { Range: "bytes=99999999-", "X-Dharma-Reader": "1" },
			},
			env,
		);

		expect(response.status).toBe(416);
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
			{ headers: { Range: "bytes=0-2", "X-Dharma-Reader": "1" } },
			env,
		);

		expect(response.status).toBe(206);
		expect(response.headers.get("Content-Type")).toBe("application/octet-stream");
		expect(response.headers.get("Content-Range")).toBe("bytes 0-2/6");
		expect(response.headers.get("Accept-Ranges")).toBe("bytes");
		expect(await response.text()).toBe("abc");
	});

	it("uses SQLite UTC revisions in HEAD regardless of the runtime timezone", async () => {
		const timezone = process.env.TZ;
		process.env.TZ = "Asia/Jakarta";
		try {
			const env = {
				DB: new FakeDb([], [{
					id: "sample-book",
					slug: "sample-book",
					title: "Sample",
					coverKey: "books/covers/sample.webp",
					pdfKey: "books/pdf/sample.pdf",
					status: "published",
					created_at: "2026-04-28 10:00:00",
					updated_at: "2026-04-28 10:00:00",
				}]),
				R2_IMAGES: new FakeR2Bucket(new Map([["books/pdf/sample.pdf", new TextEncoder().encode("abcdef")]])),
			};
			const { app } = createTestApp(env);
			const response = await app.request("http://localhost/books/sample-book/read", {
				method: "HEAD",
				headers: { "X-Dharma-Reader": "1" },
			}, env);
			expect(response.status).toBe(200);
			expect(response.headers.get("Last-Modified")).toBe("Tue, 28 Apr 2026 10:00:00 GMT");
			expect(response.headers.get("Content-Length")).toBe("6");
			expect(await response.text()).toBe("");
		} finally {
			if (timezone === undefined) delete process.env.TZ;
			else process.env.TZ = timezone;
		}
	});
});
