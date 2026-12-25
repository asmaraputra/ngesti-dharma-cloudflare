// @vitest-environment node
import { Hono } from "hono";
import { describe, expect, it, vi } from "vitest";
import { createSession } from "../middleware/auth";
import { isSafeR2Key, uploadRoutes } from "../routes/upload";

class FakeR2Bucket {
	public deletedKeys: string[] = [];
	public putKeys: string[] = [];

	constructor(
		private readonly objects = new Map<
			string,
			{ body: Uint8Array; uploaded: Date }
		>(),
	) {}

	async list(options: {
		prefix?: string;
		limit?: number;
		cursor?: string;
		delimiter?: string;
	}) {
		const prefix = options.prefix ?? "";
		const allKeys = [...this.objects.keys()]
			.filter((k) => k.startsWith(prefix))
			.sort();

		const folders = new Set<string>();
		const files: string[] = [];

		for (const key of allKeys) {
			const rest = key.slice(prefix.length);
			if (!rest) continue;
			if (options.delimiter === "/" && rest.includes("/")) {
				const folder = `${prefix}${rest.split("/")[0]}/`;
				folders.add(folder);
			} else {
				files.push(key);
			}
		}

		const limit = options.limit ?? 1000;
		const start = options.cursor
			? Number.parseInt(options.cursor, 10) || 0
			: 0;
		const page = files.slice(start, start + limit);
		const next = start + limit;
		const truncated = next < files.length;

		return {
			objects: page.map((key) => {
				const obj = this.objects.get(key)!;
				return {
					key,
					size: obj.body.byteLength,
					uploaded: obj.uploaded,
					httpEtag: `"${key}"`,
				};
			}),
			delimitedPrefixes: [...folders].sort(),
			truncated,
			cursor: truncated ? String(next) : undefined,
		};
	}

	async delete(key: string) {
		this.deletedKeys.push(key);
		this.objects.delete(key);
	}

	async get(key: string) {
		const object = this.objects.get(key);
		if (!object) return null;
		return {
			body: object.body,
			size: object.body.byteLength,
			arrayBuffer: async () =>
				object.body.buffer.slice(
					object.body.byteOffset,
					object.body.byteOffset + object.body.byteLength,
				) as ArrayBuffer,
			httpEtag: `"${key}"`,
			httpMetadata: {
				contentType: key.endsWith(".webp")
					? "image/webp"
					: key.endsWith(".html")
						? "text/html"
						: "application/pdf",
			},
		};
	}

	async put(key: string) {
		this.putKeys.push(key);
		return undefined;
	}
}

function createApp(r2: FakeR2Bucket) {
	const app = new Hono();
	uploadRoutes(app as never);
	return {
		app,
		env: {
			SESSION_SECRET: "test-session-secret-for-storage",
			R2_IMAGES: r2,
		},
	};
}

async function cookie(env: Record<string, unknown>) {
	const token = await createSession({ env } as never);
	return `session=${token}`;
}

describe("isSafeR2Key", () => {
	it("accepts normal keys", () => {
		expect(isSafeR2Key("books/covers/a.png")).toBe(true);
		expect(isSafeR2Key("uploads/x.webp")).toBe(true);
	});

	it("rejects traversal and empty", () => {
		expect(isSafeR2Key("")).toBe(false);
		expect(isSafeR2Key("../etc/passwd")).toBe(false);
		expect(isSafeR2Key("books/../x")).toBe(false);
		expect(isSafeR2Key("/absolute")).toBe(false);
		expect(isSafeR2Key("a\\b")).toBe(false);
	});
});

describe("upload storage routes", () => {
	it("serves only public-prefix image objects", async () => {
		const r2 = new FakeR2Bucket(
			new Map([
				[
					"uploads/public.webp",
					{ body: new Uint8Array([1, 2, 3]), uploaded: new Date() },
				],
				[
					"books/pdf/private.pdf",
					{ body: new Uint8Array([4, 5]), uploaded: new Date() },
				],
				[
					"body/active.html",
					{ body: new Uint8Array([6]), uploaded: new Date() },
				],
			]),
		);
		const { app, env } = createApp(r2);

		const publicImage = await app.request(
			"/images/uploads/public.webp",
			{},
			env,
		);
		const privatePdf = await app.request("/images/books/pdf/private.pdf", {}, env);
		const activeContent = await app.request("/images/body/active.html", {}, env);

		expect(publicImage.status).toBe(200);
		expect(publicImage.headers.get("X-Content-Type-Options")).toBe("nosniff");
		expect(publicImage.headers.get("Cross-Origin-Resource-Policy")).toBe(
			"cross-origin",
		);
		expect(publicImage.headers.get("Access-Control-Allow-Origin")).toBe("*");
		expect(publicImage.headers.get("ETag")).toBe('"uploads/public.webp"');
		expect(publicImage.headers.get("X-R2-Size")).toBe("3");
		expect(publicImage.headers.get("Cache-Control")).toBe(
			"public, max-age=31536000, immutable",
		);
		await expect(publicImage.arrayBuffer()).resolves.toEqual(
			new Uint8Array([1, 2, 3]).buffer,
		);
		expect(privatePdf.status).toBe(404);
		expect(activeContent.status).toBe(404);
	});

	it("requires auth for object list", async () => {
		const r2 = new FakeR2Bucket();
		const { app, env } = createApp(r2);
		const res = await app.request("/upload/objects", { method: "GET" }, env);
		expect(res.status).toBe(401);
	});

	it("lists folders and objects by prefix", async () => {
		const r2 = new FakeR2Bucket(
			new Map([
				[
					"books/covers/a.png",
					{ body: new Uint8Array([1, 2, 3]), uploaded: new Date("2026-01-01") },
				],
				[
					"books/pdf/b.pdf",
					{ body: new Uint8Array([4, 5]), uploaded: new Date("2026-01-02") },
				],
			]),
		);
		const { app, env } = createApp(r2);
		const res = await app.request(
			"/upload/objects?prefix=",
			{
				method: "GET",
				headers: { Cookie: await cookie(env) },
			},
			env,
		);
		expect(res.status).toBe(200);
		const json = (await res.json()) as {
			success: boolean;
			data: { prefixes: string[]; objects: { key: string }[] };
		};
		expect(json.success).toBe(true);
		expect(json.data.prefixes).toContain("books/");
	});

	it("returns null preview url for non-public book objects", async () => {
		const r2 = new FakeR2Bucket(
			new Map([
				[
					"books/pdf/b.pdf",
					{ body: new Uint8Array([4, 5]), uploaded: new Date("2026-01-02") },
				],
			]),
		);
		const { app, env } = createApp(r2);
		const res = await app.request(
			"/upload/objects?prefix=books/pdf/",
			{
				method: "GET",
				headers: { Cookie: await cookie(env) },
			},
			env,
		);
		expect(res.status).toBe(200);
		const json = (await res.json()) as {
			data: { objects: { key: string; url: string | null }[] };
		};
		expect(json.data.objects).toEqual([
			expect.objectContaining({ key: "books/pdf/b.pdf", url: null }),
		]);
	});

	it("deletes object with auth + CSRF origin", async () => {
		const r2 = new FakeR2Bucket(
			new Map([
				[
					"books/covers/a.png",
					{ body: new Uint8Array([1]), uploaded: new Date() },
				],
			]),
		);
		const { app, env } = createApp(r2);
		const headers = {
			Cookie: await cookie(env),
			Origin: "http://localhost",
		};

		const ok = await app.request("/upload/image/books/covers/a.png", {
			method: "DELETE",
			headers,
		}, env);
		expect(ok.status).toBe(200);
		const body = (await ok.json()) as {
			success: boolean;
			data: { deleted: boolean; key: string };
		};
		expect(body.success).toBe(true);
		expect(body.data.deleted).toBe(true);
		expect(r2.deletedKeys).toContain("books/covers/a.png");
	});

	it("rejects non-public or traversal upload folders", async () => {
		const r2 = new FakeR2Bucket();
		const { app, env } = createApp(r2);
		const headers = {
			Cookie: await cookie(env),
			Origin: "http://localhost",
		};
		const pngBytes = new Uint8Array([
			0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0,
		]);

		for (const folder of ["books/pdfs", "../etc", "uploads/../books", "   "]) {
			const formData = new FormData();
			formData.append(
				"file",
				new File([pngBytes], "test.png", { type: "image/png" }),
			);
			formData.append("folder", folder);

			const res = await app.request(
				"/upload/image",
				{ method: "POST", headers, body: formData },
				env,
			);
			expect(res.status).toBe(400);
			await expect(res.json()).resolves.toMatchObject({
				success: false,
				error: "Folder tidak valid",
			});
		}
		expect(r2.putKeys).toEqual([]);
	});

	it("derives uploaded extension from verified MIME type, not filename", async () => {
		const r2 = new FakeR2Bucket();
		const { app, env } = createApp(r2);
		const headers = {
			Cookie: await cookie(env),
			Origin: "http://localhost",
		};
		const pngBytes = new Uint8Array([
			0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0,
		]);
		const formData = new FormData();
		formData.append(
			"file",
			new File([pngBytes], "shell.html", { type: "image/png" }),
		);
		formData.append("folder", "articles");

		const res = await app.request(
			"/upload/image",
			{ method: "POST", headers, body: formData },
			env,
		);
		expect(res.status).toBe(200);
		expect(r2.putKeys).toHaveLength(1);
		expect(r2.putKeys[0]).toMatch(/^articles\/[^/]+\.png$/);
	});
});
