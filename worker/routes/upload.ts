import { Hono } from "hono";
import { Env } from "../core-utils";
import { requireAuthCompat } from "../middleware/auth";
import {
	publicImagePreviewUrl,
	servePublicR2Image,
	uploadValidatedR2Object,
} from "../r2-assets";
import {
	buildR2UsageIndex,
	isPublicR2ImageKey,
	isSafeR2Key,
	usageForKey,
} from "../r2-usage";

export { isSafeR2Key } from "../r2-usage";

const PUBLIC_IMAGE_ALLOWED_TYPES = [
	"image/jpeg",
	"image/png",
	"image/gif",
	"image/webp",
	"image/avif",
] as const;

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

			const uploaded = await uploadValidatedR2Object({
				r2: c.env.R2_IMAGES,
				file,
				folder,
				allowedTypes: PUBLIC_IMAGE_ALLOWED_TYPES,
				maxSize: 5 * 1024 * 1024,
				cacheControl: "public, max-age=31536000, immutable",
				invalidTypeMessage:
					"Invalid file type. Allowed: JPEG, PNG, GIF, WebP, AVIF",
				fileTooLargeMessage: "File too large. Maximum size: 5MB",
			});
			if (!uploaded.ok) {
				return c.json(
					{ success: false, error: uploaded.error },
					uploaded.status,
				);
			}

			// Use R2 custom domain in production, fallback to Worker API route in dev
			// Check if request is from localhost (dev mode) - use local path for dev
			// Use exact hostname check to prevent substring attacks (e.g. evil-localhost.com)
			const hostname = new URL(c.req.url).hostname;
			const isLocalDev = hostname === "localhost" || hostname === "127.0.0.1";
			const r2PublicUrl = c.env.R2_PUBLIC_URL || "";
			const imageUrl =
				r2PublicUrl && !isLocalDev
					? `${r2PublicUrl}/${uploaded.key}`
					: `/api/v1/images/${uploaded.key}`;

			return c.json({
				success: true,
				data: {
					url: imageUrl,
					filename: uploaded.key,
					size: uploaded.size,
					type: uploaded.type,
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
			return await servePublicR2Image(c.env.R2_IMAGES, c.req.param("path"));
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
				url: publicImagePreviewUrl(obj.key),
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
				url: publicImagePreviewUrl(obj.key),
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
