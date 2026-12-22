// @vitest-environment node
import { Hono } from "hono";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Category } from "@shared/types";
import type { Env } from "../core-utils";
import { aiRoutes } from "../routes/ai";
import type { CategoryStore } from "../stores/categories";
import { FakeR2Bucket, issueSessionCookie } from "./route-test-fixtures";

function createAiTestApp({
	apiKey,
	categories = [{ id: "c1", name: "Filosofi" }, { id: "c2", name: "Upacara" }],
	r2Objects = new Map<string, Uint8Array>(),
}: {
	apiKey?: string;
	categories?: Category[];
	r2Objects?: Map<string, Uint8Array>;
}) {
	const rateLimits = new Map<string, { count: number; reset_at: number }>();
	const db = {
		prepare: () => ({
			bind: (...params: unknown[]) => ({
				first: async () => {
					const key = String(params[0]);
					const resetAt = Number(params[1]);
					const now = Number(params[2]);
					const existing = rateLimits.get(key);
					const next =
						!existing || now > existing.reset_at
							? { count: 1, reset_at: resetAt }
							: { count: existing.count + 1, reset_at: existing.reset_at };
					rateLimits.set(key, next);
					return next;
				},
			}),
		}),
	};

	const categoryStore: CategoryStore = {
		listAll: async () => categories,
		existsByName: async () => false,
		insert: async () => undefined,
		findNameById: async () => null,
		remove: async () => false,
	};

	const env = {
		DB: db as unknown as Env["DB"],
		R2_IMAGES: new FakeR2Bucket(r2Objects) as unknown as Env["R2_IMAGES"],
		SESSION_SECRET: "test-session-secret-value-long-enough",
		GEMINI_API_KEY: apiKey,
		__stores: { categories: categoryStore },
	} as unknown as Record<string, unknown>;

	const app = new Hono();
	aiRoutes(app as never);
	return { app, env };
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe("ai decision routes", () => {
	it("requires admin auth for category suggestion", async () => {
		const { app, env } = createAiTestApp({ apiKey: "secret-key" });
		const res = await app.request(
			"http://localhost/ai/category-suggest",
			{
				method: "POST",
				headers: { "Content-Type": "application/json", Origin: "http://localhost" },
				body: JSON.stringify({ title: "Makna Purnama", content: "Isi panjang artikel." }),
			},
			env,
		);
		expect(res.status).toBe(401);
	});

	it("returns 503 when GEMINI_API_KEY is not configured", async () => {
		const { app, env } = createAiTestApp({ apiKey: undefined });
		const cookie = await issueSessionCookie(env);
		const res = await app.request(
			"http://localhost/ai/category-suggest",
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Origin: "http://localhost",
					Cookie: cookie,
				},
				body: JSON.stringify({ title: "Makna Purnama", content: "Isi panjang artikel." }),
			},
			env,
		);
		expect(res.status).toBe(503);
	});

	it("suggests category from stored categories table", async () => {
		const { app, env } = createAiTestApp({ apiKey: "secret-key" });
		const cookie = await issueSessionCookie(env);
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue(
				Response.json({
					answers: {
						category_choice: {
							type: "choice",
							choice: "cat_001",
							probabilities: { cat_000: 0.08, cat_001: 0.87, other: 0.05 },
							confidence: 0.9,
						},
						fits_existing: { type: "noul", noul: 0.91, confidence: 0.9 },
					},
				}),
			),
		);

		const res = await app.request(
			"http://localhost/ai/category-suggest",
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Origin: "http://localhost",
					Cookie: cookie,
				},
				body: JSON.stringify({
					title: "Upacara Piodalan",
					content: "Pelaksanaan piodalan di pura bersama umat.",
					contentKind: "artikel",
				}),
			},
			env,
		);

		expect(res.status).toBe(200);
		const json = (await res.json()) as {
			success: boolean;
			data: { status: string; suggestedCategory: string | null };
		};
		expect(json.success).toBe(true);
		expect(json.data.status).toBe("suggested");
		expect(json.data.suggestedCategory).toBe("Upacara");
	});

	it("evaluates article quality gate", async () => {
		const { app, env } = createAiTestApp({ apiKey: "secret-key" });
		const cookie = await issueSessionCookie(env);
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue(
				Response.json({
					answers: {
						is_complete: { type: "noul", noul: 0.92, confidence: 0.9 },
						excerpt_matches: { type: "noul", noul: 0.88, confidence: 0.85 },
						has_placeholder_text: { type: "noul", noul: 0.05, confidence: 0.95 },
						is_appropriate_tone: { type: "noul", noul: 0.96, confidence: 0.95 },
						readiness_score: { type: "score", score: 1.9 },
					},
				}),
			),
		);

		const res = await app.request(
			"http://localhost/ai/quality-check/article",
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Origin: "http://localhost",
					Cookie: cookie,
				},
				body: JSON.stringify({
					title: "Renungan Tri Hita Karana",
					excerpt: "Harmoni antara manusia, alam, dan Tuhan.",
					content: "<p>Tri Hita Karana mengajarkan keseimbangan hidup sehari-hari.</p>",
					hasImage: true,
				}),
			},
			env,
		);

		expect(res.status).toBe(200);
		const json = (await res.json()) as {
			success: boolean;
			data: { overall: string; score: number };
		};
		expect(json.data.overall).toBe("ready");
		expect(json.data.score).toBe(1.9);
	});

	it("reads book cover bytes directly from R2 and rejects untrusted external image URLs", async () => {
		const objects = new Map<string, Uint8Array>([
			["books/covers/sample.webp", new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0])],
		]);
		const { app, env } = createAiTestApp({ apiKey: "secret-key", r2Objects: objects });
		const cookie = await issueSessionCookie(env);

		const fetchMock = vi.fn().mockResolvedValue(
			Response.json({
				answers: {
					is_sharp: { type: "noul", noul: 0.85, confidence: 0.8 },
					is_oriented_correctly: { type: "noul", noul: 0.95, confidence: 0.9 },
					is_relevant: { type: "noul", noul: 0.82, confidence: 0.8 },
					visual_quality: { type: "score", score: 1.75 },
				},
			}),
		);
		vi.stubGlobal("fetch", fetchMock);

		const okRes = await app.request(
			"http://localhost/ai/quality-check/image",
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Origin: "http://localhost",
					Cookie: cookie,
				},
				body: JSON.stringify({
					coverKey: "books/covers/sample.webp",
					purpose: "book_cover",
					title: "Kidung Suci",
				}),
			},
			env,
		);
		expect(okRes.status).toBe(200);
		const sentBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
			input: Array<{ type: string; data?: string; mime_type?: string }>;
		};
		expect(sentBody.input[1]?.type).toBe("image");
		expect(sentBody.input[1]?.mime_type).toBe("image/webp");
		expect(sentBody.input[1]?.data).toBeTruthy();

		const badUrlRes = await app.request(
			"http://localhost/ai/quality-check/image",
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Origin: "http://localhost",
					Cookie: cookie,
				},
				body: JSON.stringify({
					imageUrl: "http://169.254.169.254/latest/meta-data.png",
					purpose: "gallery",
				}),
			},
			env,
		);
		expect(badUrlRes.status).toBe(400);
	});
});
