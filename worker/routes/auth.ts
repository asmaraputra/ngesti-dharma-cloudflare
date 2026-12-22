import { Hono } from "hono";
import type { Env } from "../core-utils";
import { ok, checkRateLimit } from "../core-utils";
import {
	createSession,
	setSessionCookie,
	clearSessionCookie,
	isAuthenticated,
} from "../middleware/auth";

function isRecaptchaEnabled(url: string, configured?: string) {
	const hostname = new URL(url).hostname;
	return (
		(hostname !== "localhost" && hostname !== "127.0.0.1") ||
		configured === "true"
	);
}

export function isRecaptchaHostnameValid(
	requestUrl: string,
	verifiedHostname?: string,
): boolean {
	return verifiedHostname === new URL(requestUrl).hostname;
}

export function authRoutes(app: Hono<{ Bindings: Env }>) {
	app.get("/admin/login-config", async (c) => {
		return ok(c, {
			recaptchaEnabled: isRecaptchaEnabled(
				c.req.url,
				c.env.RECAPTCHA_ENABLED,
			),
		});
	});

	app.post("/admin/login", async (c) => {
		const { password, recaptchaToken } = await c.req.json<{
			password?: string;
			recaptchaToken?: string;
		}>();

		const adminPassword = c.env.ADMIN_PASSWORD;
		if (!adminPassword) {
			console.error("[AUTH ERROR] ADMIN_PASSWORD not configured");
			return c.json(
				{ success: false, error: "Server configuration error" },
				500,
			);
		}

		const recaptchaEnabled = isRecaptchaEnabled(
			c.req.url,
			c.env.RECAPTCHA_ENABLED,
		);
		const recaptchaSecretKey = c.env.RECAPTCHA_SECRET_KEY;

		if (!password || typeof password !== "string" || password.length === 0) {
			return c.json({ success: false, error: "Password is required" }, 400);
		}

		// Rate limit: 5 attempts per 15 minutes per IP (brute-force protection)
		// Drop X-Forwarded-For fallback — only CF-Connecting-IP is trustworthy at the
		// Cloudflare edge. X-Forwarded-For is user-controllable and would let an
		// attacker bypass per-IP rate-limit by varying the header.
		const ip = c.req.header("CF-Connecting-IP") || "unknown";
		const allowed = await checkRateLimit(c.env.DB, `login:${ip}`, 5, 15 * 60);
		if (!allowed) {
			return c.json(
				{
					success: false,
					error: "Too many login attempts. Try again in 15 minutes.",
				},
				429,
			);
		}
		if (recaptchaEnabled) {
			if (!recaptchaToken || typeof recaptchaToken !== "string") {
				return c.json(
					{ success: false, error: "CAPTCHA verification failed" },
					400,
				);
			}

			if (!recaptchaSecretKey) {
				console.error("RECAPTCHA_SECRET_KEY is not set");
				return c.json(
					{ success: false, error: "Server configuration error" },
					500,
				);
			}

			try {
				const verifyResponse = await fetch(
					"https://www.google.com/recaptcha/api/siteverify",
					{
						method: "POST",
						headers: {
							"Content-Type": "application/x-www-form-urlencoded",
						},
						body: `secret=${encodeURIComponent(recaptchaSecretKey)}&response=${encodeURIComponent(recaptchaToken)}`,
						signal: AbortSignal.timeout(5_000),
					},
				);

				const verifyData = await verifyResponse.json<{
					success: boolean;
					"error-codes"?: string[];
					challenge_ts?: string;
					hostname?: string;
				}>();

				if (
					!verifyData.success ||
					!isRecaptchaHostnameValid(c.req.url, verifyData.hostname)
				) {
					console.error(
						"reCAPTCHA verification failed:",
						verifyData["error-codes"],
					);
					return c.json(
						{ success: false, error: "CAPTCHA verification failed" },
						400,
					);
				}
			} catch (error) {
				console.error("reCAPTCHA verification error:", error);
				return c.json(
					{ success: false, error: "CAPTCHA verification error" },
					500,
				);
			}
		}

		// Constant-time comparison to prevent timing attacks
		// Hash both values to fixed-size SHA-256, then compare byte-by-byte
		// Use timingSafeEqual if available (Workers runtime), fallback to manual comparison
		const encoder = new TextEncoder();
		const passwordHash = new Uint8Array(
			await crypto.subtle.digest("SHA-256", encoder.encode(password)),
		);
		const storedHash = new Uint8Array(
			await crypto.subtle.digest("SHA-256", encoder.encode(adminPassword)),
		);

		// Constant-time comparison to prevent timing attacks.
		// Prefer Web Crypto timingSafeEqual (Workers runtime); fall back to XOR accumulator in Node tests.
		const subtle = crypto.subtle as SubtleCrypto & {
			timingSafeEqual?: (a: BufferSource, b: BufferSource) => boolean;
		};
		let match: boolean;
		if (typeof subtle.timingSafeEqual === "function") {
			match = subtle.timingSafeEqual(passwordHash, storedHash);
		} else {
			let diff = 0;
			for (let i = 0; i < 32; i++) {
				diff |= passwordHash[i] ^ storedHash[i];
			}
			match = diff === 0;
		}

		if (match) {
			// Create signed session token (secure)
			const sessionToken = await createSession(c);
			setSessionCookie(c, sessionToken);

			return ok(c, { message: "Login successful" });
		}

		return c.json({ success: false, error: "Invalid credentials" }, 401);
	});

	app.post("/admin/logout", async (c) => {
		// Clear signed session cookie (omit "storage"/"cache" to preserve offline books in IndexedDB)
		clearSessionCookie(c);
		c.header("Clear-Site-Data", '"cookies"');
		return ok(c, { message: "Logout successful" });
	});

	// Check auth status by verifying signed session token
	app.get("/admin/check", async (c) => {
		const authenticated = await isAuthenticated(c);
		return c.json({ success: true, data: { isAuthenticated: authenticated } });
	});
}
