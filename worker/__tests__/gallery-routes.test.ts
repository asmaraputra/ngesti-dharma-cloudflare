// @vitest-environment node
// happy-dom drops Origin, Referer, and Cookie as forbidden header names, so the
// CSRF and session checks would see nothing and answer 403 for every mutation.
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import type { GalleryImage } from "@shared/types";
import { galleryRoutes } from "../routes/gallery";
import type {
	GalleryInsert,
	GalleryListQuery,
	GalleryPatch,
	GalleryStore,
} from "../stores/gallery";
import { issueSessionCookie } from "./route-test-fixtures";

/**
 * In-memory GalleryStore. Substituting the store is the point of the seam: these
 * assertions run against the store contract instead of a fake that re-implements
 * SQL string matching, which is why gallery routes had no tests before.
 */
function memoryGalleryStore(seed: GalleryImage[] = []) {
	let rows = seed.map((row) => ({ ...row }));

	const store: GalleryStore = {
		async list(query: GalleryListQuery) {
			return {
				total: rows.length,
				items: rows.slice(query.offset, query.offset + query.limit),
			};
		},
		async listRandom(limit: number) {
			return rows.slice(0, limit);
		},
		async findById(id: string) {
			return rows.find((row) => row.id === id) ?? null;
		},
		async insert(image: GalleryInsert) {
			const created: GalleryImage = { ...image };
			rows.push(created);
			return created;
		},
		async updateFields(id: string, patch: GalleryPatch) {
			const row = rows.find((candidate) => candidate.id === id);
			if (!row) return null;
			if (patch.src !== undefined) row.src = patch.src;
			if (patch.alt !== undefined) row.alt = patch.alt;
			if (patch.title !== undefined) row.title = patch.title;
			return { ...row };
		},
		async remove(id: string) {
			const row = rows.find((candidate) => candidate.id === id);
			if (!row) return null;
			rows = rows.filter((candidate) => candidate.id !== id);
			return { src: row.src };
		},
		async count() {
			return rows.length;
		},
		async listSrcRefs() {
			return rows.map((row) => row.src);
		},
	};

	return { store, snapshot: () => rows.map((row) => ({ ...row })) };
}

function makeEnv(seed: GalleryImage[] = []) {
	const gallery = memoryGalleryStore(seed);
	const r2Deletes: string[] = [];
	return {
		env: {
			DB: {
				prepare: () => {
					throw new Error("Route must go through the gallery store, not D1");
				},
			},
			R2_IMAGES: {
				delete: async (key: string) => {
					r2Deletes.push(key);
				},
			},
			SESSION_SECRET: "test-session-secret-value-long-enough",
			__stores: { gallery: gallery.store },
		} as unknown as Record<string, unknown>,
		gallery,
		r2Deletes,
	};
}

function makeApp() {
	const app = new Hono();
	galleryRoutes(app as never);
	return app;
}

const SEED: GalleryImage[] = [
	{ id: "a1", src: "/uploads/one.jpg", alt: "Satu", title: "Upacara" },
	{ id: "a2", src: "/uploads/two.jpg", alt: "Dua", title: "" },
];

describe("gallery routes", () => {
	it("lists images with pagination metadata", async () => {
		const { env } = makeEnv(SEED);
		const response = await makeApp().request(
			"http://localhost/gallery?page=1&limit=1",
			{},
			env,
		);

		expect(response.status).toBe(200);
		const body = (await response.json()) as {
			data: { items: GalleryImage[]; pagination: { total: number } };
		};
		expect(body.data.items).toHaveLength(1);
		expect(body.data.pagination.total).toBe(2);
	});

	it("clamps an oversized limit instead of trusting the query string", async () => {
		const { env } = makeEnv(SEED);
		const response = await makeApp().request(
			"http://localhost/gallery?limit=9999",
			{},
			env,
		);

		const body = (await response.json()) as {
			data: { pagination: { limit: number } };
		};
		expect(body.data.pagination.limit).toBe(100);
	});

	it("rejects a create with no Origin before it ever looks at the session", async () => {
		const { env } = makeEnv();
		const response = await makeApp().request(
			"http://localhost/gallery",
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ src: "/uploads/new.jpg", alt: "Baru" }),
			},
			env,
		);

		// CSRF guard runs first, so a missing Origin is 403 rather than 401.
		expect(response.status).toBe(403);
	});

	it("rejects a create from an origin outside the allowlist", async () => {
		const { env } = makeEnv();
		const cookie = await issueSessionCookie(env);
		const response = await makeApp().request(
			"http://localhost/gallery",
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Cookie: cookie,
					Origin: "https://evil-localhost.com",
				},
				body: JSON.stringify({ src: "/uploads/new.jpg", alt: "Baru" }),
			},
			env,
		);

		expect(response.status).toBe(403);
	});

	it("rejects a create with a valid Origin but no session", async () => {
		const { env } = makeEnv();
		const response = await makeApp().request(
			"http://localhost/gallery",
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Origin: "http://localhost",
				},
				body: JSON.stringify({ src: "/uploads/new.jpg", alt: "Baru" }),
			},
			env,
		);

		expect(response.status).toBe(401);
	});

	it("returns an empty-string title on create, matching what a later read returns", async () => {
		const { env, gallery } = makeEnv();
		const cookie = await issueSessionCookie(env);

		const created = await makeApp().request(
			"http://localhost/gallery",
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Cookie: cookie,
					Origin: "http://localhost",
				},
				body: JSON.stringify({ src: "/uploads/new.jpg", alt: "Baru" }),
			},
			env,
		);

		// The route answers 200 via ok(), not 201. Pinned rather than "fixed": the
		// frontend already reads this shape.
		expect(created.status).toBe(200);
		const body = (await created.json()) as { data: GalleryImage };
		// The drift this closes: POST used to answer "" while GET answered null.
		expect(body.data.title).toBe("");
		expect(gallery.snapshot()).toHaveLength(1);
	});

	it("rejects a create with a missing alt text", async () => {
		const { env } = makeEnv();
		const cookie = await issueSessionCookie(env);

		const response = await makeApp().request(
			"http://localhost/gallery",
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Cookie: cookie,
					Origin: "http://localhost",
				},
				body: JSON.stringify({ src: "/uploads/new.jpg" }),
			},
			env,
		);

		expect(response.status).toBe(400);
	});

	it("updates only the fields present in the patch", async () => {
		const { env, gallery } = makeEnv(SEED);
		const cookie = await issueSessionCookie(env);

		const response = await makeApp().request(
			"http://localhost/gallery/a1",
			{
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
					Cookie: cookie,
					Origin: "http://localhost",
				},
				body: JSON.stringify({ alt: "Satu diperbarui" }),
			},
			env,
		);

		expect(response.status).toBe(200);
		const row = gallery.snapshot().find((candidate) => candidate.id === "a1");
		expect(row?.alt).toBe("Satu diperbarui");
		expect(row?.src).toBe("/uploads/one.jpg");
		expect(row?.title).toBe("Upacara");
	});

	it("reports 404 when updating an id that is gone", async () => {
		const { env } = makeEnv(SEED);
		const cookie = await issueSessionCookie(env);

		const response = await makeApp().request(
			"http://localhost/gallery/missing",
			{
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
					Cookie: cookie,
					Origin: "http://localhost",
				},
				body: JSON.stringify({ alt: "Tidak ada" }),
			},
			env,
		);

		expect(response.status).toBe(404);
	});

	it("deletes a row and reports 404 on a second attempt", async () => {
		const { env, gallery } = makeEnv(SEED);
		const cookie = await issueSessionCookie(env);
		const app = makeApp();
		const request = () =>
			app.request(
				"http://localhost/gallery/a1",
				{
					method: "DELETE",
					headers: { Cookie: cookie, Origin: "http://localhost" },
				},
				env,
			);

		expect((await request()).status).toBe(200);
		expect(gallery.snapshot().map((row) => row.id)).toEqual(["a2"]);
		expect((await request()).status).toBe(404);
	});

	// Regresi: prefix publik pernah dieja ulang di route ini dan melewatkan
	// `/articles/`, jadi menghapus baris galeri meninggalkan objek R2 orphan.
	it("cleans up R2 for every public image prefix, not just uploads", async () => {
		const { env, r2Deletes } = makeEnv([
			{ id: "u1", src: "/uploads/one.jpg", alt: "Satu" },
			{ id: "b1", src: "/body/hero-bgn/two.avif", alt: "Dua" },
			{ id: "r1", src: "/articles/three.jpg", alt: "Tiga" },
		]);
		const cookie = await issueSessionCookie(env);
		const app = makeApp();

		for (const id of ["u1", "b1", "r1"]) {
			const response = await app.request(
				`http://localhost/gallery/${id}`,
				{
					method: "DELETE",
					headers: { Cookie: cookie, Origin: "http://localhost" },
				},
				env,
			);
			expect(response.status).toBe(200);
		}

		expect(r2Deletes).toEqual([
			"uploads/one.jpg",
			"body/hero-bgn/two.avif",
			"articles/three.jpg",
		]);
	});

	it("leaves R2 alone when the row points at an external URL", async () => {
		const { env, r2Deletes } = makeEnv([
			{ id: "x1", src: "https://example.com/remote.jpg", alt: "Luar" },
			{ id: "x2", src: "https://example.com/uploads/collide.jpg", alt: "Luar 2" },
			{ id: "x3", src: "https://ngestidharma.web.id/books/pdf/secret.pdf", alt: "Buku" },
		]);
		const cookie = await issueSessionCookie(env);
		const app = makeApp();

		for (const id of ["x1", "x2", "x3"]) {
			const response = await app.request(
				`http://localhost/gallery/${id}`,
				{
					method: "DELETE",
					headers: { Cookie: cookie, Origin: "http://localhost" },
				},
				env,
			);
			expect(response.status).toBe(200);
		}

		expect(r2Deletes).toEqual([]);
	});

	it("cleans up R2 for owned absolute and proxy gallery URLs", async () => {
		const { env, r2Deletes } = makeEnv([
			{ id: "p1", src: "https://ngestidharma.web.id/articles/apex.webp", alt: "Apex" },
			{ id: "p2", src: "https://img.ngestidharma.web.id/uploads/r2.webp", alt: "R2" },
			{ id: "p3", src: "/api/v1/images/uploads/proxy.webp", alt: "Proxy" },
		]);
		const cookie = await issueSessionCookie(env);
		const app = makeApp();

		for (const id of ["p1", "p2", "p3"]) {
			const response = await app.request(
				`http://localhost/gallery/${id}`,
				{
					method: "DELETE",
					headers: { Cookie: cookie, Origin: "http://localhost" },
				},
				env,
			);
			expect(response.status).toBe(200);
		}

		expect(r2Deletes).toEqual([
			"articles/apex.webp",
			"uploads/r2.webp",
			"uploads/proxy.webp",
		]);
	});
});
