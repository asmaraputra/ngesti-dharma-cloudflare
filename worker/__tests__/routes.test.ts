// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import worker from "../index";
import {
	createTestApp,
	FakeDb,
	FakeR2Bucket,
	issueSessionCookie,
} from "./route-test-fixtures";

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
