import { Hono } from "hono";
import { Env, verifyImageMagicBytes } from "../core-utils";
import { requireAuthCompat } from "../middleware/auth";
import {
	buildR2UsageIndex,
	isPublicR2ImageKey,
	isSafeR2Key,
	usageForKey,
} from "../r2-usage";

export { isSafeR2Key } from "../r2-usage";

const IMAGE_MIME_TO_EXT = {
	"image/jpeg": "jpg",
	"image/png": "png",
	"image/gif": "gif",
	"image/webp": "webp",
	"image/avif": "avif",
} as const;

function normalizePrefix(raw: string): string {
	const trimmed = raw.trim().replace(/^\/+/, "");
	if (!trimmed) return "";
	// Allow folder prefixes without trailing slash; list() is prefix-based.
	return trimmed;
}

export function uploadRoutes(app: Hono<{ Bindings: Env }>) {
	// Auth middleware for upload routes - using secure signed session verification
	app.use("/upload/*", requireAuthCompat);

	// Upload image to R2 bucket
	app.post("/upload/image", async (c) => {
		try {
			if (!c.env.R2_IMAGES) {
				console.error("[UPLOAD ERROR] R2_IMAGES binding not available");
				return c.json(
					{
						success: false,
						error: "Storage not configured. Please check R2 binding.",
					},
					503,
				);
			}

			const formData = await c.req.formData();
			const file = formData.get("file") as File | null;
			const rawFolder = (formData.get("folder") as string) || "uploads";
			const folder = rawFolder.trim().replace(/^\/+|\/+$/g, "");

			if (!isPublicR2ImageKey(`${folder}/`)) {
				return c.json({ success: false, error: "Folder tidak valid" }, 400);
			}

			if (!file) {
				return c.json({ success: false, error: "No file provided" }, 400);
			}

			const allowedTypes = [
				"image/jpeg",
				"image/png",
				"image/gif",
				"image/webp",
				"image/avif",
			] as const;
			if (!allowedTypes.includes(file.type as (typeof allowedTypes)[number])) {
				return c.json(
					{
						success: false,
						error: "Invalid file type. Allowed: JPEG, PNG, GIF, WebP, AVIF",
					},
					400,
				);
			}

			const maxSize = 5 * 1024 * 1024;
			if (file.size > maxSize) {
				return c.json(
					{
						success: false,
						error: "File too large. Maximum size: 5MB",
					},
					400,
				);
			}

			// Defense against Content-Type spoofing: verify magic bytes match the
			// claimed MIME type. Reads the buffer once and reuses it for the R2
			// PUT below — file.arrayBuffer() is single-use.
			const verified = await verifyImageMagicBytes(file, allowedTypes);
			if ("error" in verified) {
				return c.json({ success: false, error: verified.error }, 400);
			}
			const arrayBuffer = verified.buffer;

			const ext = IMAGE_MIME_TO_EXT[file.type as (typeof allowedTypes)[number]];
			const timestamp = Date.now();
			const randomStr = crypto.randomUUID().replace(/-/g, "").substring(0, 8);
			const filename = `${folder}/${timestamp}-${randomStr}.${ext}`;

			await c.env.R2_IMAGES.put(filename, arrayBuffer, {
				httpMetadata: {
					contentType: file.type,
					// Browser cache: 1 year immutable
					cacheControl: "public, max-age=31536000, immutable",
				},
				customMetadata: {
					originalName: file.name,
					uploadedAt: new Date().toISOString(),
					// CDN cache hint (stored in metadata for reference)
					cdnCache: "public, max-age=31536000, immutable",
				},
			});

			// Use R2 custom domain in production, fallback to Worker API route in dev
			// Check if request is from localhost (dev mode) - use local path for dev
			// Use exact hostname check to prevent substring attacks (e.g. evil-localhost.com)
			const hostname = new URL(c.req.url).hostname;
			const isLocalDev = hostname === "localhost" || hostname === "127.0.0.1";
			const r2PublicUrl = c.env.R2_PUBLIC_URL || "";
			const imageUrl =
				r2PublicUrl && !isLocalDev
					? `${r2PublicUrl}/${filename}`
					: `/api/v1/images/${filename}`;

			return c.json({
				success: true,
				data: {
					url: imageUrl,
					filename,
					size: file.size,
					type: file.type,
				},
			});
		} catch (error) {
			console.error("[UPLOAD ERROR]", error);
			return c.json({ success: false, error: "Upload failed" }, 500);
		}
	});

	// Serve image from R2 - simplified without Image Resizing (requires paid plan)
	// In production, images should be served directly from R2 custom domain for best performance
	// This route is kept as fallback for development
	app.get("/images/:path{.+}", async (c) => {
		try {
			if (!c.env.R2_IMAGES) {
				return c.json({ success: false, error: "Storage not configured" }, 503);
			}

			const path = c.req.param("path");
			if (!isPublicR2ImageKey(path)) {
				return c.json({ success: false, error: "Image not found" }, 404);
			}

			const object = await c.env.R2_IMAGES.get(path);

			if (!object) {
				return c.json({ success: false, error: "Image not found" }, 404);
			}

			const headers = new Headers();
			const contentType = object.httpMetadata?.contentType;
			if (!contentType?.startsWith("image/")) {
				return c.json({ success: false, error: "Image not found" }, 404);
			}

			headers.set("Content-Type", contentType);
			headers.set("X-Content-Type-Options", "nosniff");
			headers.set("Cache-Control", "public, max-age=31536000, immutable");
			headers.set("CDN-Cache-Control", "public, max-age=31536000, immutable");
			headers.set("ETag", object.httpEtag);
			headers.set("X-R2-Size", object.size.toString());
			// CORS for static images: wildcard is intentional and safe here — these
			// are public, cookieless assets served from R2. We do NOT set
			// Access-Control-Allow-Credentials, so a wildcard origin cannot be used
			// to make credentialed cross-origin requests.
			headers.set("Access-Control-Allow-Origin", "*");
			headers.set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");

			// ponytail: edge CDN caches this response via Cache-Control/
			// CDN-Cache-Control: public, max-age=31536000, immutable below.
			// The Workers Cache API (caches.default) is intentionally not used:
			// R2 object bodies are single-shot streams and every attempt to
			// cache.put() a second Response off the same body (clone, arrayBuffer,
			// or otherwise) ends up serving a detached/corrupt body on cache HIT,
			// which the runtime turns into HTTP 500 "internal error". The edge
			// CDN layer already dedupes origin (R2) fetches for the same URL, so
			// the explicit cache API was redundant on top of being broken.
			return new Response(object.body, { headers });
		} catch (error) {
			console.error("[IMAGE SERVE ERROR]", error);
			if (error instanceof Error) {
				console.error("Error details:", error.message, error.stack);
			}
			return c.json({ success: false, error: "Failed to serve image" }, 500);
		}
	});

	// Delete image from R2 bucket
	app.delete("/upload/image/:path{.+}", async (c) => {
		try {
			if (!c.env.R2_IMAGES) {
				return c.json({ success: false, error: "Storage not configured" }, 503);
			}

			const path = c.req.param("path");

			if (!path || !isSafeR2Key(path)) {
				return c.json({ success: false, error: "Path tidak valid" }, 400);
			}

			await c.env.R2_IMAGES.delete(path);

			return c.json({ success: true, data: { key: path, deleted: true } });
		} catch (error) {
			console.error("[DELETE ERROR]", error);
			return c.json({ success: false, error: "Delete failed" }, 500);
		}
	});

	// List images in a folder (legacy single-segment folder name)
	app.get("/upload/list/:folder", async (c) => {
		try {
			if (!c.env.R2_IMAGES) {
				return c.json({ success: false, error: "Storage not configured" }, 503);
			}

			const folder = c.req.param("folder");
			if (!isSafeR2Key(folder)) {
				return c.json({ success: false, error: "Folder tidak valid" }, 400);
			}
			const listed = await c.env.R2_IMAGES.list({
				prefix: `${folder}/`,
				limit: 100,
			});

			const images = listed.objects.map((obj) => ({
				key: obj.key,
				url: `/api/v1/images/${obj.key}`,
				size: obj.size,
				uploaded: obj.uploaded,
			}));

			return c.json({ success: true, data: images });
		} catch (error) {
			console.error("[LIST ERROR]", error);
			return c.json({ success: false, error: "Failed to list images" }, 500);
		}
	});

	// Admin storage browser: prefix + cursor + folder prefixes
	app.get("/upload/objects", async (c) => {
		try {
			if (!c.env.R2_IMAGES) {
				return c.json({ success: false, error: "Storage not configured" }, 503);
			}

			const rawPrefix = c.req.query("prefix") ?? "";
			const prefix = normalizePrefix(rawPrefix);
			if (prefix && !isSafeR2Key(prefix.replace(/\/$/, ""))) {
				return c.json({ success: false, error: "Prefix tidak valid" }, 400);
			}

			const cursor = c.req.query("cursor") || undefined;
			const limitRaw = Number.parseInt(c.req.query("limit") ?? "50", 10);
			const limit = Number.isFinite(limitRaw)
				? Math.min(Math.max(limitRaw, 1), 100)
				: 50;

			const listPrefix = !prefix
				? ""
				: prefix.endsWith("/")
					? prefix
					: `${prefix}/`;

			const listed = await c.env.R2_IMAGES.list({
				prefix: listPrefix,
				limit,
				cursor,
				delimiter: "/",
			});

			// Mark each object used/orphan from D1 refs (books, gallery, articles, hero).
			const usageIndex = c.env.DB
				? await buildR2UsageIndex(c.env.DB)
				: { keys: new Set<string>(), prefixes: [] as string[] };

			const objects = listed.objects.map((obj) => ({
				key: obj.key,
				url: `/api/v1/images/${obj.key}`,
				size: obj.size,
				uploaded: obj.uploaded,
				usage: usageForKey(obj.key, usageIndex),
			}));

			const prefixes = (listed.delimitedPrefixes ?? []).map((p) =>
				p.endsWith("/") ? p : `${p}/`,
			);

			return c.json({
				success: true,
				data: {
					prefix: listPrefix,
					objects,
					prefixes,
					truncated: listed.truncated,
					cursor: listed.truncated ? listed.cursor : null,
				},
			});
		} catch (error) {
			console.error("[LIST OBJECTS ERROR]", error);
			return c.json({ success: false, error: "Failed to list objects" }, 500);
		}
	});
}
