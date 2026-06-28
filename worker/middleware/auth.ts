/**
 * Authentication Middleware for Cloudflare Workers
 *
 * Provides secure session-based authentication using HMAC-signed tokens.
 * Replaces the insecure `cookie.includes('auth=true')` pattern.
 */
import type { Context, Next } from "hono";
import type { Env } from "../core-utils";

// Session configuration
const SESSION_COOKIE_NAME = "session";
const SESSION_MAX_AGE = 86400; // 24 hours in seconds
const SESSION_ALGORITHM = "SHA-256";

interface SessionPayload {
	/** Issued at timestamp (seconds) */
	iat: number;
	/** Expiration timestamp (seconds) */
	exp: number;
	/** Session identifier */
	sid: string;
}

/**
 * Generate a cryptographically secure random string
 */
async function generateSessionId(): Promise<string> {
	const array = new Uint8Array(32);
	crypto.getRandomValues(array);
	return Array.from(array, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Create HMAC signature for session data
 */
async function signSession(
	payload: SessionPayload,
	secret: string,
): Promise<string> {
	const encoder = new TextEncoder();
	const data = JSON.stringify(payload);

	const key = await crypto.subtle.importKey(
		"raw",
		encoder.encode(secret),
		{ name: "HMAC", hash: SESSION_ALGORITHM },
		false,
		["sign"],
	);

	const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
	const signatureBase64 = btoa(
		String.fromCharCode(...new Uint8Array(signature)),
	);

	// Format: base64(payload).base64(signature)
	return `${btoa(data)}.${signatureBase64}`;
}

/**
 * Verify and decode session token
 */
async function verifySession(
	token: string,
	secret: string,
): Promise<SessionPayload | null> {
	try {
		const [payloadB64, signatureB64] = token.split(".");
		if (!payloadB64 || !signatureB64) return null;

		const payloadJson = atob(payloadB64);
		const payload: SessionPayload = JSON.parse(payloadJson);

		const encoder = new TextEncoder();
		const key = await crypto.subtle.importKey(
			"raw",
			encoder.encode(secret),
			{ name: "HMAC", hash: SESSION_ALGORITHM },
			false,
			["verify"],
		);

		const signatureBytes = Uint8Array.from(atob(signatureB64), (c) =>
			c.charCodeAt(0),
		);
		const isValid = await crypto.subtle.verify(
			"HMAC",
			key,
			signatureBytes,
			encoder.encode(payloadJson),
		);

		if (!isValid) return null;

		// Check expiration — reject malformed tokens missing a numeric exp
		if (typeof payload.exp !== "number") return null;
		const now = Math.floor(Date.now() / 1000);
		if (payload.exp < now) return null;

		return payload;
	} catch {
		return null;
	}
}

/**
 * Parse cookies from Cookie header
 */
function parseCookies(cookieHeader: string): Record<string, string> {
	const cookies: Record<string, string> = {};
	cookieHeader.split(";").forEach((cookie) => {
		const [name, ...rest] = cookie.trim().split("=");
		if (name) {
			cookies[name] = rest.join("=");
		}
	});
	return cookies;
}

// ponytail: sid is random per login but not persisted in D1 — stolen tokens stay
// valid until exp (24h). Acceptable for single-admin; revoke would need sid store.

/**
 * Create a session token for authenticated user
 */
export async function createSession(
	c: Context<{ Bindings: Env }>,
): Promise<string> {
	const secret = getSessionSecret(c);
	const now = Math.floor(Date.now() / 1000);

	const payload: SessionPayload = {
		iat: now,
		exp: now + SESSION_MAX_AGE,
		sid: await generateSessionId(),
	};

	return signSession(payload, secret);
}

/**
 * Set session cookie in response
 */
export function setSessionCookie(
	c: Context<{ Bindings: Env }>,
	token: string,
): void {
	// Use exact hostname check to prevent substring attacks (e.g. evil-localhost.com)
	const hostname = new URL(c.req.url).hostname;
	const isLocalhost = hostname === "localhost" || hostname === "127.0.0.1";
	const secureFlag = isLocalhost ? "" : " Secure;";

	c.header(
		"Set-Cookie",
		`${SESSION_COOKIE_NAME}=${token}; HttpOnly;${secureFlag} SameSite=Strict; Path=/; Max-Age=${SESSION_MAX_AGE}`,
	);
}

/**
 * Clear session cookie (logout)
 */
export function clearSessionCookie(c: Context<{ Bindings: Env }>): void {
	// Use exact hostname check to prevent substring attacks (e.g. evil-localhost.com)
	const hostname = new URL(c.req.url).hostname;
	const isLocalhost = hostname === "localhost" || hostname === "127.0.0.1";
	const secureFlag = isLocalhost ? "" : " Secure;";

	c.header(
		"Set-Cookie",
		`${SESSION_COOKIE_NAME}=; HttpOnly;${secureFlag} SameSite=Strict; Path=/; Max-Age=0`,
	);
}

/**
 * Get session secret from environment
 * SESSION_SECRET is required - no fallback to ADMIN_PASSWORD
 */
function getSessionSecret(c: Context<{ Bindings: Env }>): string {
	const secret = c.env.SESSION_SECRET;
	if (!secret) {
		throw new Error(
			"SESSION_SECRET environment variable is required but not set. Run: wrangler secret put SESSION_SECRET",
		);
	}
	return secret;
}

/**
 * Check if request is authenticated
 */
export async function isAuthenticated(
	c: Context<{ Bindings: Env }>,
): Promise<boolean> {
	const cookieHeader = c.req.header("Cookie") || "";
	const cookies = parseCookies(cookieHeader);
	const sessionToken = cookies[SESSION_COOKIE_NAME];

	if (!sessionToken) return false;

	try {
		const secret = getSessionSecret(c);
		const payload = await verifySession(sessionToken, secret);
		return payload !== null;
	} catch {
		return false;
	}
}

/**
 * Authentication middleware - protects routes requiring login.
 *
 * Defense-in-depth against CSRF: in addition to `SameSite=Strict` on the
 * session cookie, we also require mutating requests (POST/PUT/PATCH/DELETE)
 * to come from a known Origin / Referer. This protects against:
 *  - browsers that don't honour SameSite=Strict (legacy fallback to Lax/None)
 *  - subdomain takeover scenarios where SameSite alone wouldn't help
 *
 * Usage:
 * ```typescript
 * app.post('/articles', requireAuth, async (c) => { ... });
 * // Or for entire route group:
 * app.use('/admin/*', requireAuth);
 * ```
 */
export async function requireAuth(
	c: Context<{ Bindings: Env }>,
	next: Next,
): Promise<Response | void> {
	// Origin / Referer check for state-changing requests
	const method = c.req.method.toUpperCase();
	if (
		method === "POST" ||
		method === "PUT" ||
		method === "PATCH" ||
		method === "DELETE"
	) {
		const origin = c.req.header("Origin") || c.req.header("Referer") || "";
		if (!origin) {
			return c.json(
				{ success: false, error: "Forbidden — missing Origin header" },
				403,
			);
		}

		let originUrl: URL;
		try {
			originUrl = new URL(origin);
		} catch {
			return c.json(
				{ success: false, error: "Forbidden — invalid Origin" },
				403,
			);
		}

		const allowedHosts = new Set([
			"ngesti-dharma.com",
			"ngesti-dharma.workers.dev",
			"localhost",
			"127.0.0.1",
		]);
		if (!allowedHosts.has(originUrl.hostname)) {
			return c.json(
				{ success: false, error: "Forbidden — origin not allowed" },
				403,
			);
		}
	}

	const authenticated = await isAuthenticated(c);
	if (!authenticated) {
		return c.json(
			{ success: false, error: "Unauthorized - please login first" },
			401,
		);
	}

	await next();
}

/**
 * Backward compatible auth middleware
 * NOTE: Legacy 'auth=true' cookie bypass has been removed.
 * Only signed HMAC session tokens are accepted.
 */
export async function requireAuthCompat(
	c: Context<{ Bindings: Env }>,
	next: Next,
): Promise<Response | void> {
	return requireAuth(c, next);
}
