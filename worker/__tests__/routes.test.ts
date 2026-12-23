// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import worker from "../index";
import {
	createTestApp,
	FakeDb,
	FakeR2Bucket,
	issueSessionCookie,
} from "./route-test-fixtures";
import type { TestArticle } from "./route-test-fixtures";

describe("worker routes regressions", () => {
	it("rejects malformed JSON as a client error", async () => {
		const response = await worker.request(
			"http://localhost/api/admin/login",
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: "{",
			},
			{ ADMIN_PASSWORD: "secret-password" } as never,
		);

		expect(response.status).toBe(400);
	});

	it("rejects oversized declared and streaming login bodies", async () => {
		const oversized = JSON.stringify({ password: "x".repeat(9 * 1024) });
		const env = {
			ADMIN_PASSWORD: "secret-password",
			RECAPTCHA_ENABLED: "false",
			SESSION_SECRET: "session-secret",
			DB: new FakeDb(),
		};
		const declared = await worker.request(
			"http://localhost/api/admin/login",
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"Content-Length": String(oversized.length),
				},
				body: oversized,
			},
			env as never,
		);
		const understated = await worker.request(
			"http://localhost/api/admin/login",
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"Content-Length": "2",
				},
				body: oversized,
			},
			env as never,
		);

		const bytes = new TextEncoder().encode(oversized);
		const request = new Request("http://localhost/api/admin/login", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: new ReadableStream<Uint8Array>({
				start(controller) {
					controller.enqueue(bytes.subarray(0, 4096));
					controller.enqueue(bytes.subarray(4096));
					controller.close();
				},
			}),
			duplex: "half",
		} as RequestInit);
		const streaming = await worker.request(request, undefined, env as never);

		expect(declared.status).toBe(413);
		expect(understated.status).toBe(413);
		expect(streaming.status).toBe(413);
	});

	it.each([
		["/api/v1/analytics/visitor-count", 8 * 1024 + 1],
		["/api/v1/ai/summary", 32 * 1024 + 1],
		["/api/client-errors", 32 * 1024 + 1],
		["/api/v1/articles", 1024 * 1024 + 1],
		["/api/v1/upload/image", 5 * 1024 * 1024 + 1],
		["/api/v1/books/upload/cover", 5 * 1024 * 1024 + 1],
		["/api/v1/books/upload/pdf", 50 * 1024 * 1024 + 1],
		// `/books/:slug` matches one segment only, so the reader POST needed its
		// own limitedBody rule; it was the one mutation route without a cap.
		["/api/v1/books/sample-book/read", 8 * 1024 + 1],
	])("rejects an oversized body on %s", async (path, contentLength) => {
		const response = await worker.request(
			`http://localhost${path}`,
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"Content-Length": String(contentLength),
				},
				body: "{}",
			},
			{ DB: new FakeDb() } as never,
		);

		expect(response.status).toBe(413);
	});

	// Unregistered /api/* paths used to fall through to the SPA handler, which
	// called ASSETS.fetch with a non-GET method -> throw -> 500 + one error_logs
	// row. A client path typo then surfaced as "Unexpected end of JSON input".
	it.each([
		["POST", "/api/upload/image"],
		["GET", "/api/v1/nonexistent"],
		["PUT", "/api/v1/articles/slug/bogus"],
	])("answers %s %s with a JSON 404", async (method, path) => {
		const response = await worker.request(
			`http://localhost${path}`,
			{ method },
			{ DB: new FakeDb(), ASSETS: {} } as never,
		);

		expect(response.status).toBe(404);
		expect(response.headers.get("Content-Type")).toContain("application/json");
	});

	// The catch-all above must sit after the trailing-slash middleware, otherwise
	// it swallows /api/health/ instead of redirecting it.
	it("still redirects a trailing slash on a registered API path", async () => {
		const response = await worker.request(
			"http://localhost/api/health/",
			undefined,
			{ DB: new FakeDb(), ASSETS: {} } as never,
		);

		expect(response.status).toBe(301);
		expect(response.headers.get("Location")).toBe(
			"http://localhost/api/health",
		);
	});

	it("rejects a successful reCAPTCHA result from another hostname", async () => {
		const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
			Response.json({ success: true, hostname: "attacker.example" }),
		);
		const env = {
			ADMIN_PASSWORD: "secret-password",
			RECAPTCHA_SECRET_KEY: "recaptcha-secret",
			RECAPTCHA_ENABLED: "true",
			SESSION_SECRET: "session-secret",
			DB: new FakeDb(),
		};

		const response = await worker.request(
			"https://ngestidharma.web.id/api/admin/login",
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					password: "secret-password",
					recaptchaToken: "valid-token",
				}),
			},
			env as never,
		);

		fetchSpy.mockRestore();
		expect(response.status).toBe(400);
	});

	it("accepts a successful reCAPTCHA result from the request hostname", async () => {
		const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
			Response.json({ success: true, hostname: "ngestidharma.web.id" }),
		);
		const env = {
			ADMIN_PASSWORD: "secret-password",
			RECAPTCHA_SECRET_KEY: "recaptcha-secret",
			RECAPTCHA_ENABLED: "true",
			SESSION_SECRET: "session-secret",
			DB: new FakeDb(),
		};

		const response = await worker.request(
			"https://ngestidharma.web.id/api/admin/login",
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					password: "secret-password",
					recaptchaToken: "valid-token",
				}),
			},
			env as never,
		);

		fetchSpy.mockRestore();
		expect(response.status).toBe(200);
	});

	it("keeps CAPTCHA enabled on production hosts despite a stale false flag", async () => {
		const { app, env } = createTestApp({ RECAPTCHA_ENABLED: "false" });
		const response = await app.request(
			"https://ngestidharma.web.id/admin/login-config",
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

	it("serves SPA HTML with an enforced CSP", async () => {
		const response = await worker.request(
			"https://ngestidharma.web.id/admin/login",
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
		const policy = response.headers.get("Content-Security-Policy");
		const stylePolicy = policy
			?.split("; ")
			.find((directive) => directive.startsWith("style-src "));

		expect(policy).toContain("https://static.cloudflareinsights.com");
		expect(policy).toContain("https://cloudflareinsights.com");
		expect(policy).not.toContain("upgrade-insecure-requests");
		expect(response.headers.has("Content-Security-Policy-Report-Only")).toBe(
			false,
		);
		expect(stylePolicy).toBe(
			"style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.disquscdn.com https://cdn.tiny.cloud https://*.tiny.cloud",
		);

		// TinyMCE needs the CDN in style-src (skin CSS) AND connect-src (the
		// cdn-init API-key validation fetch). Missing either one disables the
		// article editor.
		const connectPolicy = policy
			?.split("; ")
			.find((directive) => directive.startsWith("connect-src "));
		expect(connectPolicy).toContain("https://cdn.tiny.cloud");
		expect(await response.text()).not.toContain("beacon.min.js");
	});

	it("injects the Cloudflare Web Analytics beacon when the token is set", async () => {
		const response = await worker.request(
			"https://ngestidharma.web.id/admin/login",
			{},
			{
				CF_ANALYTICS_TOKEN: "test-token",
				ASSETS: {
					fetch: () =>
						Promise.resolve(
							new Response("<!doctype html><html><head></head></html>", {
								headers: { "Content-Type": "text/html" },
							}),
						),
				},
			} as never,
		);

		expect(await response.text()).toContain(
			'https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon=\'{"token":"test-token"}\'',
		);
	});

	it("ignores an invalid Cloudflare Web Analytics token", async () => {
		const response = await worker.request(
			"https://ngestidharma.web.id/admin/login",
			{},
			{
				CF_ANALYTICS_TOKEN: "bad token'\"><script>",
				ASSETS: {
					fetch: () =>
						Promise.resolve(
							new Response("<!doctype html><html><head></head></html>", {
								headers: { "Content-Type": "text/html" },
							}),
						),
				},
			} as never,
		);

		expect(await response.text()).not.toContain("beacon.min.js");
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

	it("marks authenticated published article detail as private", async () => {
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
			]),
			SESSION_SECRET: "session-secret",
		};
		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/articles/published-post",
			{ headers: { Cookie: await issueSessionCookie(env) } },
			env,
		);

		expect(response.headers.get("Cache-Control")).toBe("private, no-store");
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

	it("returns prev/next adjacency and latest, excluding drafts", async () => {
		const make = (slug: string, date: string, status = "published") => ({
			id: slug,
			slug,
			title: slug,
			author: "A",
			date,
			imageUrl: "/x.webp",
			excerpt: "e",
			content: "c",
			status: status as "draft" | "published",
			category: "Umum",
		});
		const env = {
			DB: new FakeDb([
				make("oldest", "2026-01-01"),
				make("current", "2026-02-01"),
				make("newest", "2026-03-01"),
				make("draft-new", "2026-04-01", "draft"),
			]),
		};
		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/articles/current/adjacent",
			undefined,
			env,
		);

		expect(response.status).toBe(200);
		const body = (await response.json()) as {
			data: {
				previous: { slug: string } | null;
				next: { slug: string } | null;
				latest: { slug: string }[];
			};
		};
		expect(body.data.previous?.slug).toBe("oldest");
		expect(body.data.next?.slug).toBe("newest");
		// Latest excludes current + drafts, newest first.
		expect(body.data.latest.map((a) => a.slug)).toEqual(["newest", "oldest"]);
	});

	it("returns null neighbours for the only article", async () => {
		const env = {
			DB: new FakeDb([
				{
					id: "solo",
					slug: "solo",
					title: "Solo",
					author: "A",
					date: "2026-02-01",
					imageUrl: "/x.webp",
					excerpt: "e",
					content: "c",
					status: "published",
					category: null,
				},
			]),
		};
		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/articles/solo/adjacent",
			undefined,
			env,
		);
		const body = (await response.json()) as {
			data: { previous: unknown; next: unknown; latest: unknown[] };
		};
		expect(response.status).toBe(200);
		expect(body.data.previous).toBeNull();
		expect(body.data.next).toBeNull();
		expect(body.data.latest).toEqual([]);
	});

	it("returns 404 for adjacent when source slug missing", async () => {
		const env = { DB: new FakeDb([]) };
		const { app } = createTestApp(env);
		const response = await app.request(
			"http://localhost/articles/ghost/adjacent",
			undefined,
			env,
		);
		expect(response.status).toBe(404);
	});
});
