import { Hono } from "hono";
import type { Env } from "../core-utils";
import {
	ok,
	bad,
	notFound,
	internalError,
	sanitizeString,
	isValidUrl,
	isValidImageExtension,
} from "../core-utils";
import { requireAuthCompat } from "../middleware/auth";
import { resolvePagination } from "../lib/query-helpers";
import { galleryStore } from "../stores/gallery";
import type { GalleryImage } from "@shared/types";
import { isPublicImagePath } from "@shared/r2-keys";
import { isSafeR2Key } from "../r2-usage";

const DEFAULT_LIMIT = 24;
const MAX_LIMIT = 100;

// Cache TTL constants (seconds)
const CACHE_TTL_GALLERY = 120; // 2 min — gallery changes less frequently

export function galleryRoutes(app: Hono<{ Bindings: Env }>) {
	app.get("/gallery", async (c) => {
		try {
			const url = new URL(c.req.url);
			const randomRaw = url.searchParams.get("random");
			const { page, limit, offset } = resolvePagination(
				{
					page: url.searchParams.get("page"),
					limit: url.searchParams.get("limit"),
				},
				{ defaultLimit: DEFAULT_LIMIT, maxLimit: MAX_LIMIT },
			);
			const isRandom = randomRaw === "1" || randomRaw === "true";
			const store = galleryStore(c.env);

			if (isRandom) {
				// Efficient random using ORDER BY RANDOM() instead of count+offset
				const response = ok(c, await store.listRandom(limit));
				// Allow the Cloudflare edge to cache random gallery results for 5 min.
				// HomePage shows a masonry preview of up to 8 images; showing the
				// same set for 5 min is acceptable and halves the gallery API latency
				// for repeat visitors (edge hit vs D1 cold query ~600ms). (PERF-M15)
				response.headers.set(
					"Cache-Control",
					"public, max-age=300, stale-while-revalidate=60",
				);
				return response;
			}

			const { items, total } = await store.list({ limit, offset });

			const response = ok(c, {
				items,
				pagination: {
					page,
					limit,
					total,
					pages: Math.ceil(total / limit),
				},
			});
			response.headers.set(
				"Cache-Control",
				`public, max-age=${CACHE_TTL_GALLERY}, stale-while-revalidate=300`,
			);
			return response;
		} catch (error) {
			return internalError(c, "Failed to fetch gallery images", error);
		}
	});

	app.post("/gallery", requireAuthCompat, async (c) => {
		const imageData = await c.req.json<Omit<GalleryImage, "id">>();

		if (!imageData.src || !imageData.alt) {
			return bad(c, "Image source URL and alt text are required");
		}

		if (!isValidUrl(imageData.src, c.req.header("Host"))) {
			return bad(c, "Invalid or untrusted image URL");
		}

		if (!isValidImageExtension(imageData.src)) {
			return bad(
				c,
				"Invalid image file type. Allowed: jpg, jpeg, png, gif, webp",
			);
		}

		const sanitizedAlt = sanitizeString(imageData.alt);
		if (sanitizedAlt.length === 0) {
			return bad(c, "Alt text cannot be empty");
		}

		const sanitizedTitle = imageData.title ? sanitizeString(imageData.title) : "";

		try {
			const created = await galleryStore(c.env).insert({
				id: crypto.randomUUID(),
				src: imageData.src,
				alt: sanitizedAlt,
				title: sanitizedTitle,
			});
			return ok(c, created);
		} catch (error) {
			return internalError(c, "Failed to create gallery image", error);
		}
	});

	app.put("/gallery/:id", requireAuthCompat, async (c) => {
		const id = c.req.param("id");
		if (!id) return bad(c, "Image id is required");
		const imageData = await c.req.json<Partial<GalleryImage>>();

		if (imageData.src) {
			if (!isValidUrl(imageData.src, c.req.header("Host"))) {
				return bad(c, "Invalid or untrusted image URL");
			}
			if (!isValidImageExtension(imageData.src)) {
				return bad(
					c,
					"Invalid image file type. Allowed: jpg, jpeg, png, gif, webp",
				);
			}
		}

		if (imageData.alt) {
			imageData.alt = sanitizeString(imageData.alt);
			if (imageData.alt.length === 0) {
				return bad(c, "Alt text cannot be empty");
			}
		}

		if (imageData.title !== undefined) {
			imageData.title = sanitizeString(imageData.title);
		}

		try {
			const updated = await galleryStore(c.env).updateFields(id, {
				src: imageData.src,
				alt: imageData.alt,
				title: imageData.title,
			});

			if (!updated) {
				return notFound(c, "Image not found");
			}

			return ok(c, updated);
		} catch (error) {
			return internalError(c, "Failed to update gallery image", error);
		}
	});

	app.delete("/gallery/:id", requireAuthCompat, async (c) => {
		const id = c.req.param("id");
		if (!id) return bad(c, "Image id is required");

		try {
			// Store returns the deleted row's src so we can clean up R2 for local uploads.
			const deleted = await galleryStore(c.env).remove(id);
			if (!deleted) {
				return notFound(c, "Image not found");
			}

			// Clean up R2 object if this is a locally uploaded file (not an external URL).
			// Prefix publik dimiliki `@shared/r2-keys`: mengejanya di sini pernah
			// melewatkan `/articles/` dan meninggalkan objek orphan setelah hapus.
			const r2Key = isPublicImagePath(deleted.src)
				? deleted.src.replace(/^\//, "")
				: null;
			if (r2Key && isSafeR2Key(r2Key) && c.env.R2_IMAGES) {
				try {
					await c.env.R2_IMAGES.delete(r2Key);
				} catch {
					// Non-fatal: log but don't fail the request if R2 cleanup fails
					console.error("[GALLERY DELETE] Failed to delete R2 object:", r2Key);
				}
			}

			return ok(c, { id, deleted: true });
		} catch (error) {
			return internalError(c, "Failed to delete gallery image", error);
		}
	});
}
