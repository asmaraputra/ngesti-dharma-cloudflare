/**
 * Core utilities and API helpers
 */
import type { ApiResponse } from "@shared/types";
import type { Context } from "hono";
import type { D1Database } from "@cloudflare/workers-types";

interface WorkersAIBinding {
	run(model: string, input: unknown): Promise<unknown>;
}

export interface Env {
	DB: D1Database;
	R2_IMAGES: R2Bucket;
	AI: WorkersAIBinding;
	ASSETS: Fetcher;
	// Security: Admin password should be set via Cloudflare Workers environment variable
	// Set via: wrangler secret put ADMIN_PASSWORD
	ADMIN_PASSWORD?: string;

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
