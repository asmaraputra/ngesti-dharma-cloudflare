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
import type { GalleryImage } from "@shared/types";

const DEFAULT_LIMIT = 24;
const MAX_LIMIT = 100;

// Cache TTL constants (seconds)
const CACHE_TTL_GALLERY = 120; // 2 min — gallery changes less frequently

export function galleryRoutes(app: Hono<{ Bindings: Env }>) {
	app.get("/gallery", async (c) => {
		try {
			const url = new URL(c.req.url);
			const limitRaw = url.searchParams.get("limit");
			const randomRaw = url.searchParams.get("random");
			const pageRaw = url.searchParams.get("page");

			// Always enforce a sane limit cap — never unbounded
			const limit = limitRaw
				? Math.min(
						Math.max(Number.parseInt(limitRaw, 10) || DEFAULT_LIMIT, 1),
						MAX_LIMIT,
					)
				: DEFAULT_LIMIT;
			const isRandom = randomRaw === "1" || randomRaw === "true";
			const page = pageRaw ? Math.max(Number.parseInt(pageRaw, 10) || 1, 1) : 1;
			const offset = (page - 1) * limit;

			let results: GalleryImage[];
			let total = 0;

			if (isRandom) {
				// Efficient random using ORDER BY RANDOM() instead of count+offset
				const { results: rows } = await c.env.DB.prepare(
					"SELECT * FROM gallery_images ORDER BY RANDOM() LIMIT ?",
				)
					.bind(limit)
					.all<GalleryImage>();
				results = rows ?? [];

				const response = ok(c, results);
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

			// Paginated query using window function for single round-trip
			const { results: rows } = await c.env.DB.prepare(
				"SELECT *, COUNT(*) OVER() as _total FROM gallery_images ORDER BY created_at DESC LIMIT ? OFFSET ?",
			)
				.bind(limit, offset)
				.all<GalleryImage & { _total: number }>();

			total = rows?.[0]?._total ?? 0;
			results = rows?.map(({ _total: _, ...rest }) => rest) ?? [];

			const response = ok(c, {
				items: results,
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

		const sanitizedTitle = imageData.title ? sanitizeString(imageData.title) : '';

		try {
			const newImageId = crypto.randomUUID();
			await c.env.DB.prepare(
				"INSERT INTO gallery_images (id, src, alt, title) VALUES (?, ?, ?, ?)",
			)
				.bind(newImageId, imageData.src, sanitizedAlt, sanitizedTitle)
				.run();

			const newImage: GalleryImage = {
				id: newImageId,
				src: imageData.src,
				alt: sanitizedAlt,
				title: sanitizedTitle,
			};
			return ok(c, newImage);
		} catch (error) {
			return internalError(c, "Failed to create gallery image", error);
		}
	});

	app.put("/gallery/:id", requireAuthCompat, async (c) => {
		const id = c.req.param("id");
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
			const updateFields: string[] = [];
			const bindValues: (string | number | boolean | null)[] = [];

			if (imageData.src !== undefined) {
				updateFields.push("src = ?");
				bindValues.push(imageData.src);
			}
			if (imageData.alt !== undefined) {
				updateFields.push("alt = ?");
				bindValues.push(imageData.alt);
			}
			if (imageData.title !== undefined) {
				updateFields.push("title = ?");
				bindValues.push(imageData.title);
			}

			if (updateFields.length === 0) {
				// Nothing to update — fetch current
				const { results: current } = await c.env.DB.prepare(
					"SELECT * FROM gallery_images WHERE id = ?",
				)
					.bind(id)
					.all<GalleryImage>();

				if (!current || current.length === 0) {
					return notFound(c, "Image not found");
				}
				return ok(c, current[0]);
			}

			updateFields.push("updated_at = CURRENT_TIMESTAMP");
			bindValues.push(id);

			// Single UPDATE — check affected rows instead of pre-SELECT
			const result = await c.env.DB.prepare(
				`UPDATE gallery_images SET ${updateFields.join(", ")} WHERE id = ?`,
			)
				.bind(...bindValues)
				.run();

			const changes = result.meta?.changes ?? 0;
			if (changes === 0) {
				return notFound(c, "Image not found");
			}

			// Re-fetch to return updated record
			const { results: updated } = await c.env.DB.prepare(
				"SELECT * FROM gallery_images WHERE id = ?",
			)
				.bind(id)
				.all<GalleryImage>();

			return ok(c, updated?.[0]);
		} catch (error) {
			return internalError(c, "Failed to update gallery image", error);
		}
	});

	app.delete("/gallery/:id", requireAuthCompat, async (c) => {
		const id = c.req.param("id");

		try {
			// Fetch src before deleting so we can clean up R2 object if it's a local upload
			const { results: existing } = await c.env.DB.prepare(
				"SELECT src FROM gallery_images WHERE id = ?",
			)
				.bind(id)
				.all<{ src: string }>();

			if (!existing || existing.length === 0) {
				return notFound(c, "Image not found");
			}

			const result = await c.env.DB.prepare(
				"DELETE FROM gallery_images WHERE id = ?",
			)
				.bind(id)
				.run();

			if (!result.success) {
				return internalError(
					c,
					"Database operation failed during gallery delete",
					result,
				);
			}

			const changes = result.meta?.changes ?? 0;
			if (changes === 0) {
				return notFound(c, "Image not found");
			}

			// Clean up R2 object if this is a locally uploaded file (not an external URL)
			const src = existing[0].src;
			const isLocalUpload =
				src.startsWith("/uploads/") || src.startsWith("/body/");
			if (isLocalUpload && c.env.R2_IMAGES) {
				// Extract the R2 key (strip leading slash)
				const r2Key = src.replace(/^\//, "");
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
