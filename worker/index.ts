import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { cache } from "hono/cache";
import { Env } from "./core-utils";
import { checkRateLimit } from "./core-utils";
import { setupApiDocs } from "./api-docs";
import { authRoutes } from "./routes/auth";
import { articleRoutes } from "./routes/articles";
import { galleryRoutes } from "./routes/gallery";
import { uploadRoutes } from "./routes/upload";
import { aiRoutes } from "./routes/ai";
import { categoryRoutes } from "./routes/categories";
import { analyticsRoutes } from "./routes/analytics";
import { bookRoutes } from "./routes/books";
import { sitemapRoutes } from "./routes/sitemap";
import { resolveSeoMeta } from "./lib/seo-meta";
import { injectSeoMeta } from "./lib/inject-seo";
// Re-export Durable Object class (required by Cloudflare Workers)
export { GlobalDurableObject } from "./migrations";
export interface ClientErrorReport {
	message: string;
	url: string;
	userAgent: string;
	timestamp: string;
	stack?: string;
	componentStack?: string;
	errorBoundary?: boolean;
	errorBoundaryProps?: Record<string, unknown>;
	source?: string;
	lineno?: number;
	colno?: number;
	error?: unknown;
}
const app = new Hono<{ Bindings: Env }>();

// Global error handler - ensures all errors return JSON format
// SECURITY: Never expose internal error details to clients
app.onError((err, c) => {
	console.error("[GLOBAL ERROR]", {
		path: c.req.path,
		method: c.req.method,
		error: err.message,
		stack: err.stack,
	});

	// Determine if this is a "not found" type error
	const isNotFound = err.message?.toLowerCase().includes("not found");
	const statusCode = isNotFound ? 404 : 500;

	// Return generic message for 500 errors - never expose internal details
	const clientMessage = isNotFound
		? "Resource not found"
		: "An internal error occurred";

	return c.json(
		{
			success: false,
			error: clientMessage,
		},
		statusCode,
	);
});

// Logger middleware: dev-only to avoid production overhead
if (import.meta.env?.DEV ?? process.env.NODE_ENV === "development") {
	app.use("*", logger());
}

// Serve files directly from R2 at /uploads/* and /body/* paths (MUST be before other routes)
app.get("/uploads/*", async (c) => {
	try {
		if (!c.env.R2_IMAGES) {
			return c.json({ success: false, error: "Storage not configured" }, 503);
		}
		const path = c.req.path.replace("/uploads/", "uploads/");
		const object = await c.env.R2_IMAGES.get(path);
		if (!object) {
			return c.json({ success: false, error: "File not found" }, 404);
		}
		const headers = new Headers();
		headers.set(
			"Content-Type",
			object.httpMetadata?.contentType || "application/octet-stream",
		);
		// Cache-Control for browser cache (1 year, immutable for hashed assets)
		headers.set("Cache-Control", "public, max-age=31536000, immutable");
		// CDN-Cache-Control specifically for Cloudflare edge cache
		headers.set("CDN-Cache-Control", "public, max-age=31536000, immutable");
		headers.set("Access-Control-Allow-Origin", "https://ngesti-dharma.com");
		headers.set("Vary", "Accept");
		return new Response(object.body, { headers });
	} catch (error) {
		console.error("[R2 UPLOADS ERROR]", error);
		return c.json({ success: false, error: "Failed to serve file" }, 500);
	}
});

app.get("/body/*", async (c) => {
	try {
		if (!c.env.R2_IMAGES) {
			return c.json({ success: false, error: "Storage not configured" }, 503);
		}
		const path = c.req.path.replace("/body/", "body/");
		const object = await c.env.R2_IMAGES.get(path);
		if (!object) {
			return c.json({ success: false, error: "File not found" }, 404);
		}
		const headers = new Headers();
		headers.set(
			"Content-Type",
			object.httpMetadata?.contentType || "application/octet-stream",
		);
		// Cache-Control for browser cache (1 year, immutable for static assets)
		headers.set("Cache-Control", "public, max-age=31536000, immutable");
		// CDN-Cache-Control specifically for Cloudflare edge cache
		headers.set("CDN-Cache-Control", "public, max-age=31536000, immutable");
		headers.set("Access-Control-Allow-Origin", "https://ngesti-dharma.com");
		headers.set("Vary", "Accept");
		return new Response(object.body, { headers });
	} catch (error) {
		console.error("[R2 BODY ERROR]", error);
		return c.json({ success: false, error: "Failed to serve file" }, 500);
	}
});

// Serve article thumbnail images from R2 at /articles/* path.
// Articles use imageUrl values stored as "/articles/<filename>" in D1.
// Without this handler the request falls through to the SPA catchall which
// returns index.html — causing OptimizedImage to receive HTML, trigger its
// error fallback, and make 2-3 round-trips per image (degrading Speed Index).
app.get("/articles/*", async (c) => {
	try {
		if (!c.env.R2_IMAGES) {
			return c.json({ success: false, error: "Storage not configured" }, 503);
		}
		const path = c.req.path.replace("/articles/", "articles/");
		const object = await c.env.R2_IMAGES.get(path);
		if (!object) {
			return c.json({ success: false, error: "File not found" }, 404);
		}
		const headers = new Headers();
		headers.set(
			"Content-Type",
			object.httpMetadata?.contentType || "application/octet-stream",
		);
		// 1-year immutable cache — same policy as /body/* and /uploads/*
		headers.set("Cache-Control", "public, max-age=31536000, immutable");
		headers.set("CDN-Cache-Control", "public, max-age=31536000, immutable");
		headers.set("Access-Control-Allow-Origin", "https://ngesti-dharma.com");
		headers.set("Vary", "Accept");
		return new Response(object.body, { headers });
	} catch (error) {
		console.error("[R2 ARTICLES ERROR]", error);
		return c.json({ success: false, error: "Failed to serve file" }, 500);
	}
});

// CORS Configuration - Allow specific origins in production
// For development: localhost:3000, localhost:4173 (preview)
// For production: Add your custom domain here
const allowedOrigins = [
	"http://localhost:3000",
	"http://localhost:4173",
	"https://ngesti-dharma.workers.dev",
	"https://ngesti-dharma.com",
];

// Setup API documentation
setupApiDocs(app);

app.use(
	"/api/*",
	cors({
		origin: (origin) => {
			// Allow same-origin / non-CORS requests (no Origin header)
			if (!origin) return undefined;
			// Check if origin is in allowed list
			if (allowedOrigins.includes(origin)) return origin;
			// In development, allow any localhost origin
			if (
				origin.startsWith("http://localhost:") ||
				origin.startsWith("http://127.0.0.1:")
			) {
				return origin;
			}
			// Deny: return undefined so Hono cors does NOT emit Access-Control-Allow-Origin.
			// Returning null would emit `Access-Control-Allow-Origin: null`, which sandboxed
			// iframes / file:// origins can match — a known CORS misconfiguration.
			return undefined;
		},
		allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
		allowHeaders: ["Content-Type", "Authorization"],
		maxAge: 86400, // 24 hours
		credentials: false,
	}),
);

// Security Headers Middleware for API routes
app.use("/api/*", async (c, next) => {
	await next();

	// API responses should not be cached by default
	// Individual routes can override this by setting their own headers
	if (!c.res.headers.get("Cache-Control")) {
		c.res.headers.set(
			"Cache-Control",
			"no-store, no-cache, must-revalidate, proxy-revalidate",
		);
	}

	// Comprehensive Security Headers (OWASP recommended)

	// Prevent MIME type sniffing
	c.res.headers.set("X-Content-Type-Options", "nosniff");

	// Prevent clickjacking attacks
	c.res.headers.set("X-Frame-Options", "DENY");

	// Content Security Policy (CSP) for /api/* responses.
	// API responses are JSON, never executed by the browser as a document, so the
	// strict policy below is mostly defense-in-depth.
	const csp = [
		"default-src 'none'",
		"script-src 'none'",
		"style-src 'none'",
		"img-src 'none'",
		"connect-src 'self'",
		"frame-ancestors 'none'",
		"base-uri 'none'",
		"form-action 'none'",
		"object-src 'none'",
	].join("; ");
	c.res.headers.set("Content-Security-Policy", csp);

	// Referrer Policy - Control information sent in Referer header
	c.res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

	// Permissions Policy (formerly Feature-Policy)
	// Restrict access to browser features
	c.res.headers.set(
		"Permissions-Policy",
		"geolocation=(), microphone=(), camera=()",
	);

	// HTTP Strict Transport Security (HSTS)
	// Force HTTPS connections (only for production)
	// max-age=31536000 (1 year), includeSubDomains, preload
	c.res.headers.set(
		"Strict-Transport-Security",
		"max-age=31536000; includeSubDomains; preload",
	);

	// X-XSS-Protection (legacy but still useful for older browsers)
	c.res.headers.set("X-XSS-Protection", "1; mode=block");
});

// Create v1 router for API versioning
const v1 = new Hono<{ Bindings: Env }>();

// Mount all route modules under v1
authRoutes(v1);
articleRoutes(v1);
galleryRoutes(v1);
uploadRoutes(v1);
aiRoutes(v1);
categoryRoutes(v1);
analyticsRoutes(v1);
bookRoutes(v1);

// Mount v1 routes at /api/v1 prefix
app.route("/api/v1", v1);

// For backward compatibility, create a separate router instance
const legacyApi = new Hono<{ Bindings: Env }>();
authRoutes(legacyApi);
articleRoutes(legacyApi);
galleryRoutes(legacyApi);
uploadRoutes(legacyApi);
aiRoutes(legacyApi);
categoryRoutes(legacyApi);
analyticsRoutes(legacyApi);
bookRoutes(legacyApi);

// Mount legacy routes at /api prefix
app.route("/api", legacyApi);

// Health check endpoint with short cache (5 minutes)
app.get(
	"/api/health",
	cache({
		cacheName: "health-check",
		cacheControl: "public, max-age=300", // 5 minutes
	}),
	(c) =>
		c.json({
			success: true,
			data: { status: "healthy", timestamp: new Date().toISOString() },
		}),
);

app.post("/api/client-errors", async (c) => {
	try {
		// Rate-limit & size cap to prevent log-flood DoS. Public endpoint, anyone
		// can POST — attacker could otherwise spam Worker logs / billing.
		const ip = c.req.header("CF-Connecting-IP") || "unknown";
		const allowed = await checkRateLimit(
			c.env.DB,
			`client-error:${ip}`,
			30,
			60,
			"open",
		);
		if (!allowed) {
			return c.json({ success: false, error: "Too many error reports" }, 429);
		}

		// Cap request body to ~32KB. We don't read raw text first because that
		// would force buffering even for small bodies; instead we trim each field
		// after JSON parse below.
		const raw = await c.req.json<unknown>();
		const payload: Record<string, unknown> =
			raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

		const MAX_FIELD = 4000;
		const toNonEmptyStringOrNull = (value: unknown): string | null => {
			if (typeof value !== "string") return null;
			const trimmed = value.trim().slice(0, MAX_FIELD);
			return trimmed.length > 0 ? trimmed : null;
		};

		const message = toNonEmptyStringOrNull(payload.message);
		if (!message)
			return c.json({ success: false, error: "Missing required fields" }, 400);

		const stack = toNonEmptyStringOrNull(payload.stack);
		const url = toNonEmptyStringOrNull(payload.url);
		const userAgent =
			toNonEmptyStringOrNull(payload.userAgent) ??
			(c.req.header("user-agent")?.trim()?.slice(0, MAX_FIELD) || null);
		const componentStack = toNonEmptyStringOrNull(payload.componentStack);

		console.error("[CLIENT ERROR REPORT]", {
			message,
			stack,
			url,
			userAgent,
			componentStack,
		});

		return c.json({ success: true });
	} catch (error) {
		console.error("Failed to report client error:", error);
		return c.json({ success: false, error: "Processing failed" }, 500);
	}
});

// ---------------------------------------------------------------------------
// HTML CSP for SPA pages (index.html and any HTML response from ASSETS)
//
// Two distinct CSPs run in this worker:
//   1. Strict CSP on /api/* JSON responses (above) — enforce mode.
//   2. HTML CSP on SPA pages (below) — starts in REPORT-ONLY mode so we can
//      observe Disqus / TinyMCE / reCAPTCHA / Google Fonts violations in the
//      console without actually breaking the page. After QA, switch the
//      header name from 'Content-Security-Policy-Report-Only' to
//      'Content-Security-Policy' to enforce.
//
// Inline-script hashes:
//   - The error-reporter beacon in index.html is hashed.
//   - The font-stylesheet `onload="this.media='all'"` event handler is
//     hashed and 'unsafe-hashes' is set so the browser accepts it without
//     'unsafe-inline'. CSP3 requires 'unsafe-hashes' for inline event
//     handlers / style attrs even when an exact hash is provided.
// ---------------------------------------------------------------------------
const SPA_CSP = [
	"default-src 'self'",
	// Inline beacon hash + reCAPTCHA + Disqus + TinyMCE
	"script-src 'self' " +
		"'sha256-r5zd7dKjpw3Y7V0K0l0FjIdmhxKFKjXXcDEMjQl+6hs=' " +
		"https://www.google.com https://www.gstatic.com " +
		"https://disqus.com https://*.disqus.com https://*.disquscdn.com " +
		"https://cdn.tiny.cloud https://*.tiny.cloud",
	// Allow inline style attribute used by React/Radix + the link onload hash
	"style-src 'self' 'unsafe-inline' 'unsafe-hashes' " +
		"'sha256-MhtPZXr7+LpJUY5qtMutB+qWfQtMaPccfe7QXtCcEYc=' " +
		"https://fonts.googleapis.com https://*.disquscdn.com",
	// Same hash needs to live in script-src-attr too for the inline onload handler
	"script-src-attr 'unsafe-hashes' " +
		"'sha256-MhtPZXr7+LpJUY5qtMutB+qWfQtMaPccfe7QXtCcEYc='",
	"font-src 'self' https://fonts.gstatic.com",
	"img-src 'self' data: blob: https: https://ngesti-dharma.com https://img.ngesti-dharma.com",
	"worker-src 'self' blob:",
	// Disqus + reCAPTCHA need to call out; uploadthing kept for legacy uploads
	"connect-src 'self' blob: " +
		"https://images.unsplash.com " +
		"https://uploadthing.com https://*.uploadthing.com " +
		"https://utfs.io https://*.utfs.io https://ufs.sh https://*.ufs.sh " +
		"https://ngesti-dharma.com https://img.ngesti-dharma.com " +
		"https://disqus.com https://*.disqus.com https://*.disquscdn.com " +
		"https://www.google.com",
	// Disqus comments + reCAPTCHA challenge are iframes
	"frame-src 'self' https://disqus.com https://*.disqus.com " +
		"https://www.google.com https://recaptcha.google.com",
	"frame-ancestors 'none'",
	"base-uri 'self'",
	"form-action 'self'",
	"object-src 'none'",
	"upgrade-insecure-requests",
].join("; ");

function applyHtmlSecurityHeaders(response: Response): Response {
	// Only mutate HTML responses; static assets keep their existing headers.
	const contentType = response.headers.get("Content-Type") || "";
	if (!contentType.includes("text/html")) {
		return response;
	}

	// Clone headers because Cloudflare ASSETS responses can be immutable.
	const headers = new Headers(response.headers);
	headers.set("X-Content-Type-Options", "nosniff");
	headers.set("X-Frame-Options", "DENY");
	headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
	headers.set("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
	headers.set(
		"Strict-Transport-Security",
		"max-age=31536000; includeSubDomains; preload",
	);
	// REPORT-ONLY: violations are logged in the browser console but not blocked.
	// After running through admin (TinyMCE) + article page (Disqus) + login
	// (reCAPTCHA) and confirming there are no violations, swap the header name
	// to "Content-Security-Policy" to enforce.
	headers.set("Content-Security-Policy-Report-Only", SPA_CSP);

	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}

// SEO: Dynamic sitemap
sitemapRoutes(app);

// SPA fallback: serve static assets or index.html for client-side routes.
//
// For SPA navigation routes (paths without file extension), Cloudflare
// Workers Static Assets returns the SPA shell (index.html). We then
// rewrite that HTML to inject per-route meta (title, description, OG,
// Twitter, canonical) so social-card scrapers and crawlers without JS
// see the correct metadata.
app.all("*", async (c) => {
	if (!c.env.ASSETS) {
		return new Response("Not found", { status: 404 });
	}
	const response = await c.env.ASSETS.fetch(c.req.raw);

	const contentType = response.headers.get("content-type") ?? "";
	const isHtml = contentType.toLowerCase().includes("text/html");

	if (isHtml && response.ok) {
		const pathname = new URL(c.req.url).pathname;
		const meta = await resolveSeoMeta(
			pathname,
			c.env,
			c.env.R2_PUBLIC_URL,
		);
		if (meta) {
			const injected = injectSeoMeta(response, meta);
			const secured = applyHtmlSecurityHeaders(injected);
			secured.headers.set("Cache-Control", meta.cacheControl);
			return secured;
		}
	}

	return applyHtmlSecurityHeaders(response);
});

export default app;
