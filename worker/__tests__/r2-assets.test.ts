// @vitest-environment node
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { createSession } from "../middleware/auth";
import {
	publicImagePreviewUrl,
	resolveOwnedPublicImageKey,
} from "../r2-assets";
import { registerBookAdminAssetRoutes } from "../routes/book-admin-routes";

class FakeR2Bucket {
	public putKeys: string[] = [];

	constructor(private readonly objects = new Map<string, Uint8Array>()) {}

	async put(key: string, body: ArrayBuffer | Uint8Array) {
		this.putKeys.push(key);
		this.objects.set(
			key,
			body instanceof Uint8Array ? body : new Uint8Array(body),
		);
	}

	async get(key: string) {
		const data = this.objects.get(key);
		if (!data) return null;
		return {
			body: data,
			size: data.byteLength,
			httpMetadata: {
				contentType: key.endsWith(".pdf") ? "application/pdf" : "image/png",
			},
		};
	}
}

async function authHeaders(env: Record<string, unknown>) {
	const token = await createSession({ env } as never);
	return { Cookie: `session=${token}`, Origin: "http://localhost" };
}

describe("r2-assets helpers", () => {
	it("returns null preview URL for non-public objects", () => {
		expect(publicImagePreviewUrl("uploads/a.webp")).toBe(
			"/api/v1/images/uploads/a.webp",
		);
		expect(publicImagePreviewUrl("books/pdf/a.pdf")).toBeNull();
		expect(publicImagePreviewUrl("books/covers/a.webp")).toBeNull();
	});

	it("resolves owned public refs and rejects external or book refs", () => {
		expect(resolveOwnedPublicImageKey("/articles/a.webp")).toBe(
			"articles/a.webp",
		);
		expect(
			resolveOwnedPublicImageKey("https://ngestidharma.web.id/articles/a.webp"),
		).toBe("articles/a.webp");
		expect(
			resolveOwnedPublicImageKey(
				"https://img.ngesti-dharma.com/cdn-cgi/image/w=800/uploads/old.webp",
			),
		).toBe("uploads/old.webp");
		expect(resolveOwnedPublicImageKey("/api/images/uploads/legacy.jpg")).toBe(
			"uploads/legacy.jpg",
		);
		expect(
			resolveOwnedPublicImageKey("https://example.com/uploads/external.jpg"),
		).toBeNull();
		expect(
			resolveOwnedPublicImageKey("/api/v1/books/files/books/covers/c.webp"),
		).toBeNull();
		expect(resolveOwnedPublicImageKey("/uploads/../books/pdf/a.pdf")).toBeNull();
	});
});

describe("book admin asset routes", () => {
	it("derives book cover extension from verified MIME type, not filename", async () => {
		const r2 = new FakeR2Bucket();
		const app = new Hono();
		registerBookAdminAssetRoutes(app as never);
		const env = {
			SESSION_SECRET: "test-session-secret-for-book-assets",
			R2_IMAGES: r2,
		};
		const pngBytes = new Uint8Array([
			0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0,
		]);
		const formData = new FormData();
		formData.append(
			"file",
			new File([pngBytes], "cover.html", { type: "image/png" }),
		);

		const res = await app.request(
			"/books/upload/cover",
			{ method: "POST", headers: await authHeaders(env), body: formData },
			env,
		);
		expect(res.status).toBe(200);
		expect(r2.putKeys).toHaveLength(1);
		expect(r2.putKeys[0]).toMatch(/^books\/covers\/[^/]+\.png$/);
	});

	it("rejects traversal and non-book keys on /books/files/*", async () => {
		const r2 = new FakeR2Bucket(
			new Map([
				["uploads/public.png", new Uint8Array([1, 2, 3])],
				["books/covers/ok.png", new Uint8Array([4, 5, 6])],
			]),
		);
		const app = new Hono();
		registerBookAdminAssetRoutes(app as never);
		const env = {
			SESSION_SECRET: "test-session-secret-for-book-assets",
			R2_IMAGES: r2,
		};
		const headers = await authHeaders(env);

		const publicRes = await app.request(
			"/books/files/uploads/public.png",
			{ headers },
			env,
		);
		expect(publicRes.status).toBe(404);

		const traversalRes = await app.request(
			"/books/files/books/covers/..%2F..%2Fuploads/public.png",
			{ headers },
			env,
		);
		expect(traversalRes.status).toBe(404);

		const okRes = await app.request(
			"/books/files/books/covers/ok.png",
			{ headers },
			env,
		);
		expect(okRes.status).toBe(200);
	});
});
