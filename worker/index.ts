import { Hono, type Context, type MiddlewareHandler } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { cache } from "hono/cache";
import { bodyLimit } from "hono/body-limit";
import { Env } from "./core-utils";

import { authRoutes } from "./routes/auth";
import { articleRoutes } from "./routes/articles";
import { galleryRoutes } from "./routes/gallery";
import { uploadRoutes } from "./routes/upload";
import { aiRoutes } from "./routes/ai";
import { categoryRoutes } from "./routes/categories";
import { analyticsRoutes } from "./routes/analytics";
import { bookRoutes } from "./routes/books";
import { heroRoutes } from "./routes/hero";
import { sitemapRoutes } from "./routes/sitemap";
import { clientErrorRoutes, adminErrorRoutes } from "./routes/errors";
import {
	persistErrorLog,
	pruneErrorLogs,
	scheduleBackgroundTask,
} from "./lib/error-log";
import { resolveSeoMeta } from "./lib/seo-meta";
import { injectSeoMeta } from "./lib/inject-seo";
import { resolveSpaDocumentStatus } from "./lib/spa-route-status";
import {
	isPublicR2ImageKey,
	R2_PUBLIC_IMAGE_PREFIXES,
} from "./r2-usage";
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
	if (err instanceof SyntaxError) {
		return c.json({ success: false, error: "Invalid request body" }, 400);
	}

	console.error("[GLOBAL ERROR]", {
		path: c.req.path,
		method: c.req.method,
		error: err.message,
		stack: err.stack,
	});

	const persistPromise = (async () => {
		try {
			await persistErrorLog(c.env.DB, {
				message: err.message || "Unhandled server error",
				stack: err.stack ?? null,
				url: c.req.path,
				userAgent: c.req.header("user-agent") ?? null,
				severity: "error",
				source: "server",
			});
			await pruneErrorLogs(c.env.DB);
		} catch (persistErr) {
			console.error("[ERROR LOG PERSIST]", persistErr);
		}
	})();

	scheduleBackgroundTask(c, persistPromise);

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
// globalThis escape hatch: `process` only exists under vitest (node), not in
// workers-types. Avoids pulling @types/node into the worker project.
const nodeProcess = (globalThis as { process?: { env?: { NODE_ENV?: string } } })
	.process;
if (import.meta.env?.DEV ?? nodeProcess?.env?.NODE_ENV === "development") {
	app.use("*", logger());
}

// Serve files from R2 (path prefix = R2 key prefix)
for (const prefix of R2_PUBLIC_IMAGE_PREFIXES) {
	app.get(`/${prefix}/*`, async (c) => {
		try {
			if (!c.env.R2_IMAGES) {
				return c.json({ success: false, error: "Storage not configured" }, 503);
			}
			const path = c.req.path.replace(`/${prefix}/`, `${prefix}/`);
			if (!isPublicR2ImageKey(path)) {
				return c.json({ success: false, error: "File not found" }, 404);
			}
			const object = await c.env.R2_IMAGES.get(path);
			if (!object) {
				return c.json({ success: false, error: "File not found" }, 404);
			}
			const contentType = object.httpMetadata?.contentType;
			if (!contentType?.startsWith("image/")) {
				return c.json({ success: false, error: "File not found" }, 404);
			}
			const headers = new Headers({ "Content-Type": contentType });
			headers.set("X-Content-Type-Options", "nosniff");
			headers.set("Cache-Control", "public, max-age=31536000, immutable");
			headers.set("CDN-Cache-Control", "public, max-age=31536000, immutable");
			headers.set("Access-Control-Allow-Origin", "https://ngestidharma.web.id");
			headers.set("Cross-Origin-Resource-Policy", "cross-origin");
			return new Response(object.body, { headers });
		} catch (error) {
			console.error(`[R2 ${prefix.toUpperCase()} ERROR]`, error);
			return c.json({ success: false, error: "Failed to serve file" }, 500);
		}
	});
}


// CORS Configuration - Allow specific origins in production
// For development: localhost:3000, localhost:4173 (preview)
// For production: Add your custom domain here
const allowedOrigins = [
	"http://localhost:3000",
	"http://localhost:4173",
	"https://ngesti-dharma.workers.dev",
	"https://ngestidharma.web.id",
];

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

	c.res.headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
	c.res.headers.set("Cross-Origin-Resource-Policy", "same-origin");
});

// Create v1 router for API versioning
const v1 = new Hono<{ Bindings: Env }>();
const admin = new Hono<{ Bindings: Env }>();

const limitedBody = (
	maxSize: number,
): MiddlewareHandler<{ Bindings: Env }> => {
	const tooLarge = (c: Context<{ Bindings: Env }>) =>
		c.json({ success: false, error: "Request body too large" }, 413);
	const limit = bodyLimit({
		maxSize,
		onError: tooLarge,
	});
	return async (c, next) => {
		if (c.req.raw.body && c.req.raw.headers.has("Content-Length")) {
			const declaredSize = Number(c.req.raw.headers.get("Content-Length"));
			if (Number.isFinite(declaredSize) && declaredSize > maxSize) {
				return tooLarge(c);
			}
			const headers = new Headers(c.req.raw.headers);
			headers.delete("Content-Length");
			c.req.raw = new Request(c.req.raw, {
				headers,
				body: c.req.raw.body,
				duplex: "half",
			} as RequestInit);
		}
		return limit(c, next);
	};
};

app.use("/api/admin/login", limitedBody(8 * 1024));
app.use("/api/v1/analytics/*", limitedBody(8 * 1024));
app.use("/api/v1/ai/*", limitedBody(32 * 1024));
app.use("/api/v1/errors/:id/triage", limitedBody(8 * 1024));
app.use("/api/client-errors", limitedBody(32 * 1024));
app.use("/api/v1/articles", limitedBody(1024 * 1024));
app.use("/api/v1/articles/:slug", limitedBody(1024 * 1024));
app.use("/api/v1/books", limitedBody(1024 * 1024));
app.use("/api/v1/books/:slug", limitedBody(1024 * 1024));
// `/books/:slug` matches one segment only, so the reader POST needs its own
// rule. The handler never reads the body, but leaving the one mutation route
// in the table without a cap invites an unbounded upload.
app.use("/api/v1/books/:slug/read", limitedBody(8 * 1024));
app.use("/api/v1/gallery", limitedBody(1024 * 1024));
app.use("/api/v1/gallery/:id", limitedBody(1024 * 1024));
app.use("/api/v1/categories", limitedBody(1024 * 1024));
app.use("/api/v1/upload/image", limitedBody(5 * 1024 * 1024));
app.use("/api/v1/books/upload/cover", limitedBody(5 * 1024 * 1024));
app.use("/api/v1/books/upload/pdf", limitedBody(50 * 1024 * 1024));

// Admin auth uses the public /api/admin/* paths used by the frontend.
authRoutes(admin);
articleRoutes(v1);
galleryRoutes(v1);
uploadRoutes(v1);
aiRoutes(v1);
categoryRoutes(v1);
analyticsRoutes(v1);
bookRoutes(v1);
heroRoutes(v1);
adminErrorRoutes(v1);

// Mount v1 routes at /api/v1 prefix
app.route("/api/v1", v1);
app.route("/api", admin);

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

clientErrorRoutes(app);

// ---------------------------------------------------------------------------
// HTML CSP for SPA pages (index.html and any HTML response from ASSETS)
//
// Two enforced CSPs run in this worker:
//   1. Strict CSP on /api/* JSON responses (above).
//   2. SPA CSP below with the external origins required by Disqus, TinyMCE,
//      reCAPTCHA, Google Fonts, and Cloudflare Web Analytics.
//
// Inline-script hashes (production):
//   - The error-reporter beacon in index.html is hashed.
//   - The font-stylesheet `onload="this.media='all'"` event handler is
//     hashed and 'unsafe-hashes' lets script-src-attr accept it.
//
// Local dev (localhost / 127.0.0.1):
//   Vite injects a React Refresh preamble as an inline <script type="module">.
//   That body is not hash-pinned (it can change with @vitejs/plugin-react).
//   Without 'unsafe-inline', the browser blocks the preamble and every
//   transformed module throws: "@vitejs/plugin-react can't detect preamble".
// ---------------------------------------------------------------------------
const SPA_SCRIPT_SRC_EXTERNAL =
	"https://www.google.com https://www.gstatic.com " +
	"https://disqus.com https://*.disqus.com https://*.disquscdn.com " +
	"https://cdn.tiny.cloud https://*.tiny.cloud " +
	"https://static.cloudflareinsights.com";

/** Error-reporter beacon in index.html — recompute if that inline script changes. */
const SPA_ERROR_REPORTER_HASH =
	"'sha256-DojiQEISqEBxasUwIjLIU16zfkYk4kDOHixuQPyYQ+c='";

function buildSpaCsp(isLocalDev: boolean): string {
	// Production: hash-only for our known inline script.
	// Local dev: allow Vite HMR / React Refresh preamble (+ eval for tooling).
	const scriptSrc = isLocalDev
		? `script-src 'self' 'unsafe-inline' 'unsafe-eval' ${SPA_SCRIPT_SRC_EXTERNAL}`
		: `script-src 'self' ${SPA_ERROR_REPORTER_HASH} ${SPA_SCRIPT_SRC_EXTERNAL}`;

	// TinyMCE validates its API key by fetching cdn.tiny.cloud/.../cdn-init at
	// editor init. Blocking that request makes TinyMCE force read-only with
	// "API key could not be validated by the API key validation server".
	const connectSrc = isLocalDev
		? "connect-src 'self' blob: ws: wss: http://localhost:* http://127.0.0.1:* " +
			"https://images.unsplash.com " +
			"https://uploadthing.com https://*.uploadthing.com " +
			"https://utfs.io https://*.utfs.io https://ufs.sh https://*.ufs.sh " +
			"https://ngestidharma.web.id https://img.ngestidharma.web.id " +
			"https://disqus.com https://*.disqus.com https://*.disquscdn.com " +
			"https://cdn.tiny.cloud https://*.tiny.cloud https://sp.tinymce.com " +
			"https://www.google.com https://cloudflareinsights.com"
		: "connect-src 'self' blob: " +
			"https://images.unsplash.com " +
			"https://uploadthing.com https://*.uploadthing.com " +
			"https://utfs.io https://*.utfs.io https://ufs.sh https://*.ufs.sh " +
			"https://ngestidharma.web.id https://img.ngestidharma.web.id " +
			"https://disqus.com https://*.disqus.com https://*.disquscdn.com " +
			"https://cdn.tiny.cloud https://*.tiny.cloud https://sp.tinymce.com " +
			"https://www.google.com https://cloudflareinsights.com";

	return [
		"default-src 'self'",
		scriptSrc,
		// React/Radix use inline style attributes.
		// TinyMCE injects <link> tags for skin.min.css / content.min.css from the
		// CDN; without these origins the editor mounts with no skin and the
		// content box is invisible.
		"style-src 'self' 'unsafe-inline' " +
			"https://fonts.googleapis.com https://*.disquscdn.com " +
			"https://cdn.tiny.cloud https://*.tiny.cloud",
		// Same hash needs to live in script-src-attr too for the inline onload handler
		"script-src-attr 'unsafe-hashes' " +
			"'sha256-MhtPZXr7+LpJUY5qtMutB+qWfQtMaPccfe7QXtCcEYc='",
		"font-src 'self' https://fonts.gstatic.com",
		"img-src 'self' data: blob: https:",
		"worker-src 'self' blob:",
		connectSrc,
		// Disqus comments + reCAPTCHA challenge are iframes
		"frame-src 'self' https://disqus.com https://*.disqus.com " +
			"https://www.google.com https://recaptcha.google.com",
		"frame-ancestors 'none'",
		"base-uri 'self'",
		"form-action 'self'",
		"object-src 'none'",
	].join("; ");
}

function isLocalDevHostname(hostname: string): boolean {
	return hostname === "localhost" || hostname === "127.0.0.1";
}

async function applyHtmlSecurityHeaders(
	response: Response,
	requestUrl?: string,
	analyticsToken?: string,
): Promise<Response> {
	// Only mutate HTML responses; static assets keep their existing headers.
	const contentType = response.headers.get("Content-Type") || "";
	if (!contentType.includes("text/html")) {
		return response;
	}

	if (analyticsToken) {
		const beacon = `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${JSON.stringify({ token: analyticsToken })}'></script>`;
		const html = await response.text();
		response = new Response(
			html.includes("</head>")
				? html.replace("</head>", `${beacon}</head>`)
				: `${html}${beacon}`,
			response,
		);
	}

	const hostname = requestUrl
		? new URL(requestUrl).hostname
		: "localhost";
	const isLocalDev = isLocalDevHostname(hostname);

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
	headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
	headers.set("Cross-Origin-Resource-Policy", "same-origin");
	headers.set("Content-Security-Policy", buildSpaCsp(isLocalDev));

	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}

// SEO: Dynamic sitemap
sitemapRoutes(app);

// Canonical trailing-slash policy: strip trailing slashes (except root)
// so /blog/ and /blog do not compete as soft duplicates.
app.use("*", async (c, next) => {
	const url = new URL(c.req.url);
	const { pathname } = url;
	if (pathname.length > 1 && pathname.endsWith("/")) {
		url.pathname = pathname.replace(/\/+$/, "") || "/";
		return c.redirect(url.toString(), 301);
	}
	return next();
});

// Unregistered /api/* paths: JSON 404 instead of falling through to the SPA
// handler below. That fallthrough called ASSETS.fetch with a non-GET method,
// which throws -> onError -> HTTP 500 + one error_logs row, and masked client
// path typos as "Unexpected end of JSON input" instead of a plain 404.
// Registered after the trailing-slash middleware so /api/health/ still 301s.
app.all("/api/*", (c) => c.json({ success: false, error: "Not found" }, 404));

// SPA fallback: serve static assets or index.html for client-side routes.
//
// For SPA navigation routes (paths without file extension), Cloudflare
// Workers Static Assets returns the SPA shell (index.html) with 200.
// We rewrite that HTML for SEO meta and set HTTP 404 when the path is not
// a known app route (or dynamic content is missing) so crawlers see truth.
//
// Requires assets.run_worker_first so "/" (index.html) is not served raw
// from Assets and skips injectSeoMeta / security headers. See wrangler.jsonc.
app.all("*", async (c) => {
	if (!c.env.ASSETS) {
		return new Response("Not found", { status: 404 });
	}
	const response = await c.env.ASSETS.fetch(c.req.raw);

	const contentType = response.headers.get("content-type") ?? "";
	const isHtml = contentType.toLowerCase().includes("text/html");

	const rawAnalyticsToken = c.env.CF_ANALYTICS_TOKEN?.trim();
	const analyticsToken =
		rawAnalyticsToken && /^[A-Za-z0-9_-]+$/.test(rawAnalyticsToken)
			? rawAnalyticsToken
			: undefined;

	if (isHtml && (response.ok || response.status === 404)) {
		const pathname = new URL(c.req.url).pathname;
		const [meta, spaStatus] = await Promise.all([
			resolveSeoMeta(pathname, c.env, c.env.R2_PUBLIC_URL),
			resolveSpaDocumentStatus(pathname, c.env),
		]);

		// Asset 404 for missing files (e.g. /missing.png) stays 404 without SEO rewrite.
		const hasExtension = /\.[a-z0-9]+$/i.test(pathname);
		if (hasExtension && response.status === 404) {
			return await applyHtmlSecurityHeaders(
				response,
				c.req.url,
				analyticsToken,
			);
		}

		if (meta) {
			const injected = injectSeoMeta(response, meta);
			const secured = await applyHtmlSecurityHeaders(
				injected,
				c.req.url,
				analyticsToken,
			);
			secured.headers.set("Cache-Control", meta.cacheControl);
			if (spaStatus === 404 && secured.status !== 404) {
				return new Response(secured.body, {
					status: 404,
					statusText: "Not Found",
					headers: secured.headers,
				});
			}
			return secured;
		}

		if (spaStatus === 404 && response.status !== 404) {
			const secured = await applyHtmlSecurityHeaders(
				response,
				c.req.url,
				analyticsToken,
			);
			return new Response(secured.body, {
				status: 404,
				statusText: "Not Found",
				headers: secured.headers,
			});
		}
	}

	return await applyHtmlSecurityHeaders(
		response,
		c.req.url,
		analyticsToken,
	);
});

export default app;
