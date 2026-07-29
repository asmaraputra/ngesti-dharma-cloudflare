// @vitest-environment node
// happy-dom drops Origin, Referer, and Cookie as forbidden header names, so the
// CSRF and session checks would see nothing and answer 403 for every mutation.
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import type { Category } from "@shared/types";
import { categoryRoutes } from "../routes/categories";
import type { ArticleStore } from "../stores/articles";
import type { CategoryStore } from "../stores/categories";
import { issueSessionCookie } from "./route-test-fixtures";

/**
 * These routes had no tests at all: the shared D1 fake only exposed `.bind()`,
 * and `listAll` reads with `.all()`, so the query could not even run. Going
 * through the store seam sidesteps SQL emulation entirely.
 */
function memoryCategoryStore(seed: Category[] = []) {
	let rows = seed.map((row) => ({ ...row }));

	const store: CategoryStore = {
		async listAll() {
			return [...rows].sort((a, b) => a.name.localeCompare(b.name));
		},
		async existsByName(name: string) {
			return rows.some((row) => row.name.toLowerCase() === name.toLowerCase());
		},
		async insert(category: { id: string; name: string }) {
			rows.push({ ...category });
		},
		async findNameById(id: string) {
			return rows.find((row) => row.id === id)?.name ?? null;
		},
		async remove(id: string) {
			const before = rows.length;
			rows = rows.filter((row) => row.id !== id);
			return rows.length < before;
		},
	};

	return { store, snapshot: () => rows.map((row) => ({ ...row })) };
}

/** Only the one method the delete guard calls; the rest would be dead weight. */
function articleStoreUsing(counts: Record<string, number>) {
	return {
		async countUsingCategory(name: string) {
			return counts[name] ?? 0;
		},
	} as unknown as ArticleStore;
}

function makeEnv(seed: Category[] = [], usage: Record<string, number> = {}) {
	const categories = memoryCategoryStore(seed);
	return {
		env: {
			DB: {
				prepare: () => {
					throw new Error("Route must go through the store, not D1");
				},
			},
			SESSION_SECRET: "test-session-secret-value-long-enough",
			__stores: {
				categories: categories.store,
				articles: articleStoreUsing(usage),
			},
		} as unknown as Record<string, unknown>,
		categories,
	};
}

function makeApp() {
	const app = new Hono();
	categoryRoutes(app as never);
	return app;
}

const SEED: Category[] = [
	{ id: "c2", name: "Upacara" },
	{ id: "c1", name: "Filosofi" },
];

const AUTH = {
	"Content-Type": "application/json",
	Origin: "http://localhost",
};

describe("category routes", () => {
	it("lists categories alphabetically without auth", async () => {
		const { env } = makeEnv(SEED);
		const response = await makeApp().request(
			"http://localhost/categories",
			{},
			env,
		);

		expect(response.status).toBe(200);
		const body = (await response.json()) as { data: Category[] };
		expect(body.data.map((row) => row.name)).toEqual(["Filosofi", "Upacara"]);
	});

	it("marks the public list as cacheable", async () => {
		const { env } = makeEnv(SEED);
		const response = await makeApp().request(
			"http://localhost/categories",
			{},
			env,
		);

		expect(response.headers.get("Cache-Control")).toContain("max-age=600");
	});

	it("rejects a create without a session", async () => {
		const { env } = makeEnv();
		const response = await makeApp().request(
			"http://localhost/categories",
			{ method: "POST", headers: AUTH, body: JSON.stringify({ name: "Baru" }) },
			env,
		);

		expect(response.status).toBe(401);
	});

	it("creates a category and returns its generated id", async () => {
		const { env, categories } = makeEnv();
		const cookie = await issueSessionCookie(env);

		const response = await makeApp().request(
			"http://localhost/categories",
			{
				method: "POST",
				headers: { ...AUTH, Cookie: cookie },
				body: JSON.stringify({ name: "  Sejarah  " }),
			},
			env,
		);

		expect(response.status).toBe(200);
		const body = (await response.json()) as { data: Category };
		expect(body.data.name).toBe("Sejarah");
		expect(body.data.id).toBeTruthy();
		expect(categories.snapshot()).toHaveLength(1);
	});

	it("rejects a name shorter than two characters", async () => {
		const { env, categories } = makeEnv();
		const cookie = await issueSessionCookie(env);

		const response = await makeApp().request(
			"http://localhost/categories",
			{
				method: "POST",
				headers: { ...AUTH, Cookie: cookie },
				body: JSON.stringify({ name: "A" }),
			},
			env,
		);

		expect(response.status).toBe(400);
		expect(categories.snapshot()).toHaveLength(0);
	});

	it("rejects a duplicate name regardless of case", async () => {
		const { env, categories } = makeEnv(SEED);
		const cookie = await issueSessionCookie(env);

		const response = await makeApp().request(
			"http://localhost/categories",
			{
				method: "POST",
				headers: { ...AUTH, Cookie: cookie },
				body: JSON.stringify({ name: "upacara" }),
			},
			env,
		);

		expect(response.status).toBe(400);
		expect(categories.snapshot()).toHaveLength(2);
	});

	it("deletes a category that no article references", async () => {
		const { env, categories } = makeEnv(SEED);
		const cookie = await issueSessionCookie(env);

		const response = await makeApp().request(
			"http://localhost/categories/c1",
			{ method: "DELETE", headers: { ...AUTH, Cookie: cookie } },
			env,
		);

		expect(response.status).toBe(200);
		expect(categories.snapshot().map((row) => row.id)).toEqual(["c2"]);
	});

	it("refuses to delete a category still used by an article", async () => {
		// The guard matches on NAME, not id: articles store the category as text.
		const { env, categories } = makeEnv(SEED, { Upacara: 3 });
		const cookie = await issueSessionCookie(env);

		const response = await makeApp().request(
			"http://localhost/categories/c2",
			{ method: "DELETE", headers: { ...AUTH, Cookie: cookie } },
			env,
		);

		expect(response.status).toBe(400);
		expect(categories.snapshot()).toHaveLength(2);
	});

	it("reports a missing category id as a bad request", async () => {
		const { env } = makeEnv(SEED);
		const cookie = await issueSessionCookie(env);

		const response = await makeApp().request(
			"http://localhost/categories/nope",
			{ method: "DELETE", headers: { ...AUTH, Cookie: cookie } },
			env,
		);

		expect(response.status).toBe(400);
	});
});
