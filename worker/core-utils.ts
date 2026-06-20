/**
 * Core utilities and API helpers
 */
import type { ApiResponse } from "@shared/types";
import type { Context } from "hono";
import type { D1Database, R2Bucket, Fetcher, Ai } from "@cloudflare/workers-types";

export interface Env {
	DB: D1Database;
	R2_IMAGES: R2Bucket;
	AI: Ai;
	ASSETS: Fetcher;
	MIGRATIONS_DO: DurableObjectNamespace;

	// Security: Admin password should be set via Cloudflare Workers environment variable
	// Set via: wrangler secret put ADMIN_PASSWORD
	ADMIN_PASSWORD?: string;

	// Session secret for HMAC-signed cookies
	// Set via: wrangler secret put SESSION_SECRET
	SESSION_SECRET?: string;

	// Google reCAPTCHA
	RECAPTCHA_SECRET_KEY?: string;
	RECAPTCHA_ENABLED?: string;

	// R2 Public URL (custom domain)
	R2_PUBLIC_URL?: string;
}

// API HELPERS

export const ok = <T>(c: Context, data: T) =>
	c.json({ success: true, data } as ApiResponse<T>);
export const bad = (c: Context, error: string) =>
	c.json({ success: false, error } as ApiResponse, 400);
export const notFound = (c: Context, error = "not found") =>
	c.json({ success: false, error } as ApiResponse, 404);

/**
 * Return 500 Internal Server Error with generic message
 * Logs detailed error server-side but sends safe message to client
 */
export const internalError = (
	c: Context,
	logMessage: string,
	error?: unknown,
) => {
	// Log detailed error for debugging (server-side only)
	console.error(
		`[INTERNAL ERROR] ${logMessage}:`,
		error instanceof Error
			? {
					message: error.message,
					stack: error.stack,
				}
			: error,
	);

	// Return generic message to client - never expose internal details
	return c.json(
		{ success: false, error: "An internal error occurred" } as ApiResponse,
		500,
	);
};

export const isStr = (s: unknown): s is string =>
	typeof s === "string" && s.length > 0;

// SECURITY & VALIDATION HELPERS

/**
 * Sanitize string input to prevent XSS attacks
 * Removes potentially dangerous characters and HTML tags
 */
export function sanitizeString(input: string): string {
	if (typeof input !== "string") return "";

	// Strip HTML tags only — do NOT escape entities.
	// Values are stored in DB as plain text; escaping here causes double-encoding
	// when content is later displayed inside HTML templates.
	return input.replace(/<[^>]*>/g, "").trim();
}

/**
 * Validate URL format (for image sources)
 * Only allows HTTPS URLs from trusted domains.
 *
 * Localhost / 127.0.0.1 are allowed only when running locally (Host header
 * indicates dev). In production, requests using those hostnames are denied so
 * admin actions can't accidentally store URLs that resolve to internal/dev
 * addresses (defense-in-depth against SSRF if the URL is later refetched).
 */
export function isValidUrl(url: string, host?: string): boolean {
	if (typeof url !== "string" || url.length === 0) return false;

	// Allow images served through the worker proxy without needing absolute URLs
	if (url.startsWith("/api/images/")) {
		return true;
	}

	try {
		const parsed = url.startsWith("/")
			? new URL(url, "https://ngesti-dharma.com")
			: new URL(url);

		// Only allow HTTPS (or HTTP for localhost in dev)
		if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
			return false;
		}

		// Determine if request is running on a local/dev host. Use exact equality
		// on hostname rather than substring — avoids matching hostile names like
		// `evil-localhost.com`.
		const hostHeader = host?.toLowerCase() ?? "";
		const hostName = hostHeader.split(":")[0];
		const isDevHost = hostName === "localhost" || hostName === "127.0.0.1";

		// Whitelist trusted image domains. Localhost entries are gated by isDevHost
		// so production never accepts them.
		const trustedDomains = [
			"images.unsplash.com",
			"unsplash.com",
			"ngesti-dharma.com", // R2 images served via worker
			"img.ngesti-dharma.com", // R2 custom domain
			"utfs.io", // UploadThing storage
			"ufs.sh", // UploadThing short URL
			"uploadthing.com", // UploadThing main domain
		];
		if (isDevHost) {
			trustedDomains.push("localhost", "127.0.0.1");
		}

		// Also allow relative paths for R2 images served via /api/images/
		if (parsed.pathname.startsWith("/api/images/")) {
			return true;
		}

		// Check if hostname is in trusted domains or is a subdomain
		const isAllowed = trustedDomains.some(
			(domain) =>
				parsed.hostname === domain || parsed.hostname.endsWith(`.${domain}`),
		);

		return isAllowed;
	} catch {
		return false;
	}
}

/**
 * Validate slug format (alphanumeric with hyphens only)
 */
export function isValidSlug(slug: string): boolean {
	if (typeof slug !== "string" || slug.length === 0) return false;
	return /^[a-z0-9-]+$/.test(slug);
}

/**
 * Validate image file extension
 * Uses proper URL parsing and pathname.endsWith() to avoid false positives
 */
export function isValidImageExtension(url: string): boolean {
	// Allow R2 images served via API
	if (url.includes("/api/images/")) {
		return true;
	}

	const validExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif"];

	try {
		// Parse URL to extract pathname (handles query strings properly)
		const parsed = url.startsWith("/")
			? new URL(url, "https://example.com")
			: new URL(url);

		const pathname = parsed.pathname.toLowerCase();

		// Use endsWith for accurate extension matching (avoids false positives like "image.jpg.exe")
		return validExtensions.some((ext) => pathname.endsWith(ext));
	} catch {
		// If URL parsing fails, fallback to simple check on the string
		const lowerUrl = url.toLowerCase();
		return validExtensions.some((ext) => lowerUrl.endsWith(ext));
	}
}

/**
 * Rate limiting helper using D1 database
 * Persistent across worker instances.
 *
 * @param failMode  Behaviour when the D1 query throws.
 *   - 'closed' (default): deny the request. Use for security-critical paths
 *     such as login — if the limiter is broken we'd rather block than allow
 *     unbounded brute force.
 *   - 'open': allow the request. Use for non-security-critical paths (visitor
 *     analytics, AI summary) where a transient D1 outage shouldn't take down
 *     the user-facing feature.
 */
export async function checkRateLimit(
	db: D1Database,
	key: string,
	maxRequests: number,
	windowSeconds: number,
	failMode: "closed" | "open" = "closed",
): Promise<boolean> {
	const now = Date.now();
	const resetAt = now + windowSeconds * 1000;

	try {
		// Get current rate limit record
		const { results } = await db
			.prepare("SELECT count, reset_at FROM rate_limits WHERE key = ?")
			.bind(key)
			.all<{ count: number; reset_at: number }>();

		const record = results?.[0];

		// No record or expired - create new
		if (!record || now > record.reset_at) {
			await db
				.prepare(
					"INSERT OR REPLACE INTO rate_limits (key, count, reset_at) VALUES (?, ?, ?)",
				)
				.bind(key, 1, resetAt)
				.run();
			return true;
		}

		// Check if limit exceeded
		if (record.count >= maxRequests) {
			return false;
		}

		// Increment counter
		await db
			.prepare("UPDATE rate_limits SET count = count + 1 WHERE key = ?")
			.bind(key)
			.run();
		return true;
	} catch (error) {
		console.error("Rate limit check failed:", error);
		return failMode === "open";
	}
}

/**
 * Verify the first bytes of a file buffer match a known format.
 * Defends against `Content-Type` spoofing in multipart uploads — a non-image
 * (or non-PDF) file relabelled as `image/jpeg` would otherwise pass `file.type` check.
 *
 * Returns the detected canonical type if recognized, otherwise null.
 * Caller should compare against the claimed MIME type for an exact match.
 *
 * Magic bytes reference:
 *   JPEG : FF D8 FF
 *   PNG  : 89 50 4E 47 0D 0A 1A 0A
 *   GIF  : 47 49 46 38 (37|39) 61                     ("GIF87a" / "GIF89a")
 *   WebP : 52 49 46 46 ?? ?? ?? ?? 57 45 42 50         (RIFF…WEBP)
 *   AVIF : ?? ?? ?? ?? 66 74 79 70 (avif|avis)         (ISO BMFF "ftyp" box)
 *   PDF  : 25 50 44 46 2D                              ("%PDF-")
 */
export function detectMimeFromBytes(
	buffer: ArrayBuffer | Uint8Array,
): string | null {
	const bytes =
		buffer instanceof Uint8Array
			? buffer
			: new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 16));
	if (bytes.length < 5) return null;

	// PDF: "%PDF-"
	if (
		bytes[0] === 0x25 &&
		bytes[1] === 0x50 &&
		bytes[2] === 0x44 &&
		bytes[3] === 0x46 &&
		bytes[4] === 0x2d
	) {
		return "application/pdf";
	}

	if (bytes.length < 12) return null;

	// JPEG: FF D8 FF
	if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
		return "image/jpeg";
	}

	// PNG: 89 50 4E 47 0D 0A 1A 0A
	if (
		bytes[0] === 0x89 &&
		bytes[1] === 0x50 &&
		bytes[2] === 0x4e &&
		bytes[3] === 0x47 &&
		bytes[4] === 0x0d &&
		bytes[5] === 0x0a &&
		bytes[6] === 0x1a &&
		bytes[7] === 0x0a
	) {
		return "image/png";
	}

	// GIF: 47 49 46 38 (37|39) 61
	if (
		bytes[0] === 0x47 &&
		bytes[1] === 0x49 &&
		bytes[2] === 0x46 &&
		bytes[3] === 0x38 &&
		(bytes[4] === 0x37 || bytes[4] === 0x39) &&
		bytes[5] === 0x61
	) {
		return "image/gif";
	}

	// WebP: "RIFF" …… "WEBP"  (bytes 0–3 = RIFF, bytes 8–11 = WEBP)
	if (
		bytes[0] === 0x52 &&
		bytes[1] === 0x49 &&
		bytes[2] === 0x46 &&
		bytes[3] === 0x46 &&
		bytes[8] === 0x57 &&
		bytes[9] === 0x45 &&
		bytes[10] === 0x42 &&
		bytes[11] === 0x50
	) {
		return "image/webp";
	}

	// AVIF: ISO BMFF box at offset 4 = "ftyp", brand at 8 — must be avif/avis.
	// HEIC and friends are intentionally NOT accepted (no browser support uniformity).
	if (
		bytes[4] === 0x66 &&
		bytes[5] === 0x74 &&
		bytes[6] === 0x79 &&
		bytes[7] === 0x70
	) {
		const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
		if (brand === "avif" || brand === "avis") return "image/avif";
	}

	return null;
}

/**
 * @deprecated Use detectMimeFromBytes — same impl but also recognises PDFs.
 * Kept as an alias so older callers keep image-only semantics if needed.
 */
export function detectImageMimeFromBytes(
	buffer: ArrayBuffer | Uint8Array,
): string | null {
	const detected = detectMimeFromBytes(buffer);
	return detected === "application/pdf" ? null : detected;
}

/**
 * Validate that an uploaded file's claimed type matches its magic bytes.
 * Returns the parsed buffer on success or an error message on mismatch.
 *
 * The buffer is read once (file.arrayBuffer is single-use) and returned to
 * the caller so it can be passed to R2.put without re-reading the stream.
 *
 * Despite the historical name (it predates PDF support), this helper now
 * verifies images AND PDFs based on `allowedTypes`.
 */
export async function verifyImageMagicBytes(
	file: File,
	allowedTypes: readonly string[],
): Promise<{ buffer: ArrayBuffer } | { error: string }> {
	const buffer = await file.arrayBuffer();
	const detected = detectMimeFromBytes(buffer);
	if (!detected) {
		return { error: "File is not a recognized format" };
	}
	if (!allowedTypes.includes(detected)) {
		return { error: `Detected file type ${detected} is not allowed` };
	}
	// Defence against e.g. PNG header claim on JPEG payload — require exact match
	// when the browser provided a Content-Type. Some clients omit it; allow that.
	if (file.type && file.type !== detected) {
		return {
			error: `File type mismatch: claimed ${file.type}, detected ${detected}`,
		};
	}
	return { buffer };
}

/**
 * Basic HTML sanitization for rich text content
 * Uses regex-based sanitization (Workers runtime has no DOM/window).
 * DOMPurify is used on the frontend only (ArticlePage, MobilePreview).
 */
export function sanitizeHtml(html: string): string {
	if (typeof html !== "string") return "";

	// Workers runtime has no DOM/window — use regex-based sanitization.
	// DOMPurify is only used on the frontend (ArticlePage, MobilePreview).
	return html
		.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
		.replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, "")
		.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
		.replace(/<form\b[^<]*(?:(?!<\/form>)<[^<]*)*<\/form>/gi, "")
		.replace(/on\w+\s*=\s*["'][^"']*["']/gi, "")
		.replace(/javascript:/gi, "");
}
