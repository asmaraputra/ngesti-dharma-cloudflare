import { Hono } from "hono";
import type { Env } from "../core-utils";
import { checkRateLimit, internalError, ok } from "../core-utils";
import { requireAuthCompat } from "../middleware/auth";

interface VisitorStats {
	total_visitors: number;
	today_visitors: number;
	last_reset_date: string;
}

interface TrackVisitorRequest {
	visitorHash: string;
}

const PUBLIC_POST_ALLOWED_HOSTS = new Set([
	"ngesti-dharma.com",
	"ngesti-dharma.workers.dev",
	"localhost",
	"127.0.0.1",
]);

/**
 * Origin/Referer check for public POST endpoints (e.g. visitor-count).
 *
 * Fail-open: if no Origin/Referer header is present (direct POST, privacy
 * browser), allow the request — these endpoints are public by design and
 * remain rate-limited. When an Origin IS provided, it must match the
 * allowlist to prevent cross-site counter manipulation.
 */
export function isOriginAllowedForPublicPost(
	origin: string | undefined | null,
): boolean {
	if (!origin) return true; // fail-open: no header → allow
	try {
		const u = new URL(origin);
		return PUBLIC_POST_ALLOWED_HOSTS.has(u.hostname);
	} catch {
		return false; // malformed → reject
	}
}

export function analyticsRoutes(app: Hono<{ Bindings: Env }>) {
	// Get visitor count stats
	app.get("/analytics/visitor-count", async (c) => {
		try {
			const today = new Date().toISOString().split("T")[0];

			// Get current stats
			const stats = await c.env.DB.prepare(
				"SELECT total_visitors, today_visitors, last_reset_date FROM visitor_stats WHERE id = ?",
			)
				.bind("global")
				.first<VisitorStats>();

			if (!stats) {
				// Initialize if not exists
				await c.env.DB.prepare(
					"INSERT OR IGNORE INTO visitor_stats (id, total_visitors, today_visitors, last_reset_date) VALUES (?, 0, 0, ?)",
				)
					.bind("global", today)
					.run();

				return c.json({
					success: true,
					data: { total: 0, today: 0 },
				});
			}

			// Reset today's count if it's a new day
			if (stats.last_reset_date !== today) {
				await c.env.DB.prepare(
					"UPDATE visitor_stats SET today_visitors = 0, last_reset_date = ? WHERE id = ?",
				)
					.bind(today, "global")
					.run();

				// Clean up old visitor hashes (older than today)
				await c.env.DB.prepare("DELETE FROM visitor_hashes WHERE date < ?")
					.bind(today)
					.run();

				return c.json({
					success: true,
					data: { total: stats.total_visitors, today: 0 },
				});
			}

			return c.json({
				success: true,
				data: { total: stats.total_visitors, today: stats.today_visitors },
			});
		} catch (error) {
			console.error("[VISITOR COUNT ERROR]", error);
			return c.json(
				{ success: false, error: "Failed to get visitor count" },
				500,
			);
		}
	});

	// Admin analytics overview — aggregated stats across all content types
	app.get("/analytics/overview", requireAuthCompat, async (c) => {
		try {
			const db = c.env.DB;

			// Run all queries in parallel for speed
			const [
				articlesAgg,
				articlesByCategory,
				articlesRecent,
				booksAgg,
				booksByCategory,
				booksRecent,
				galleryCount,
				visitorStats,
				trendArticles,
				trendBooks,
				trendGallery,
			] = await Promise.all([
				db
					.prepare(
						`SELECT
             COUNT(*) AS total,
             SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS draft,
             SUM(CASE WHEN status = 'published' OR status IS NULL THEN 1 ELSE 0 END) AS published
           FROM articles`,
					)
					.first<{ total: number; draft: number; published: number }>(),

				db
					.prepare(
						`SELECT COALESCE(NULLIF(TRIM(category), ''), 'Tanpa kategori') AS name, COUNT(*) AS count
           FROM articles
           GROUP BY name
           ORDER BY count DESC
           LIMIT 10`,
					)
					.all<{ name: string; count: number }>(),

				db
					.prepare(
						`SELECT slug, title, status, date, category
           FROM articles
           ORDER BY date DESC
           LIMIT 5`,
					)
					.all<{
						slug: string;
						title: string;
						status: string | null;
						date: string;
						category: string | null;
					}>(),

				db
					.prepare(
						`SELECT
             COUNT(*) AS total,
             SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published,
             SUM(CASE WHEN status = 'private' THEN 1 ELSE 0 END) AS private_count,
             COALESCE(SUM(pageCount), 0) AS total_pages
           FROM books`,
					)
					.first<{
						total: number;
						published: number;
						private_count: number;
						total_pages: number;
					}>(),

				db
					.prepare(
						`SELECT COALESCE(NULLIF(TRIM(category), ''), 'Tanpa kategori') AS name, COUNT(*) AS count
           FROM books
           GROUP BY name
           ORDER BY count DESC
           LIMIT 10`,
					)
					.all<{ name: string; count: number }>(),

				db
					.prepare(
						`SELECT slug, title, status, author, year, category, created_at
           FROM books
           ORDER BY created_at DESC
           LIMIT 5`,
					)
					.all<{
						slug: string;
						title: string;
						status: string;
						author: string | null;
						year: number | null;
						category: string | null;
						created_at: string;
					}>(),

				db
					.prepare("SELECT COUNT(*) AS total FROM gallery_images")
					.first<{ total: number }>(),

				db
					.prepare(
						"SELECT total_visitors, today_visitors, last_reset_date FROM visitor_stats WHERE id = ?",
					)
					.bind("global")
					.first<VisitorStats>(),

				db
					.prepare(
						`SELECT DATE(created_at) AS day, COUNT(*) AS count
           FROM articles
           WHERE created_at >= datetime('now', '-30 days')
           GROUP BY day`,
					)
					.all<{ day: string; count: number }>(),

				db
					.prepare(
						`SELECT DATE(created_at) AS day, COUNT(*) AS count
           FROM books
           WHERE created_at >= datetime('now', '-30 days')
           GROUP BY day`,
					)
					.all<{ day: string; count: number }>(),

				db
					.prepare(
						`SELECT DATE(created_at) AS day, COUNT(*) AS count
           FROM gallery_images
           WHERE created_at >= datetime('now', '-30 days')
           GROUP BY day`,
					)
					.all<{ day: string; count: number }>(),
			]);

			// Build 30-day trend with zero-filled days
			const now = new Date();
			const todayStr = now.toISOString().split("T")[0];
			const trendMap = new Map<
				string,
				{ day: string; articles: number; books: number; gallery: number }
			>();
			for (let i = 29; i >= 0; i -= 1) {
				const d = new Date(now);
				d.setUTCDate(d.getUTCDate() - i);
				const key = d.toISOString().split("T")[0];
				trendMap.set(key, { day: key, articles: 0, books: 0, gallery: 0 });
			}
			for (const row of trendArticles.results ?? []) {
				const slot = trendMap.get(row.day);
				if (slot) slot.articles = row.count;
			}
			for (const row of trendBooks.results ?? []) {
				const slot = trendMap.get(row.day);
				if (slot) slot.books = row.count;
			}
			for (const row of trendGallery.results ?? []) {
				const slot = trendMap.get(row.day);
				if (slot) slot.gallery = row.count;
			}

			return ok(c, {
				articles: {
					total: articlesAgg?.total ?? 0,
					published: articlesAgg?.published ?? 0,
					draft: articlesAgg?.draft ?? 0,
					byCategory: articlesByCategory.results ?? [],
					recent: articlesRecent.results ?? [],
				},
				books: {
					total: booksAgg?.total ?? 0,
					published: booksAgg?.published ?? 0,
					private: booksAgg?.private_count ?? 0,
					totalPages: booksAgg?.total_pages ?? 0,
					byCategory: booksByCategory.results ?? [],
					recent: booksRecent.results ?? [],
				},
				gallery: {
					total: galleryCount?.total ?? 0,
				},
				visitors: {
					total: visitorStats?.total_visitors ?? 0,
					// If last_reset_date is stale (not today), today_visitors is logically 0 even if DB hasn't been reset yet.
					// The actual reset happens on next GET/POST /visitor-count.
					today:
						visitorStats && visitorStats.last_reset_date === todayStr
							? visitorStats.today_visitors
							: 0,
				},
				trend: Array.from(trendMap.values()),
			});
		} catch (error) {
			return internalError(c, "Failed to fetch analytics overview", error);
		}
	});

	// Track a visitor (increment counter)
	app.post("/analytics/visitor-count", async (c) => {
		try {
			const body = await c.req.json<TrackVisitorRequest>();
			const visitorHash = body.visitorHash;

			if (!visitorHash || typeof visitorHash !== "string") {
				return c.json({ success: false, error: "Invalid visitor hash" }, 400);
			}

			// Validate hash format: only alphanumeric/dash/underscore, max 128 chars
			if (!/^[a-zA-Z0-9_-]{8,128}$/.test(visitorHash)) {
				return c.json(
					{ success: false, error: "Invalid visitor hash format" },
					400,
				);
			}

			// Origin check (fail-open for public endpoint, see isOriginAllowedForPublicPost)
			const origin = c.req.header("Origin") || c.req.header("Referer") || "";
			if (!isOriginAllowedForPublicPost(origin)) {
				return c.json(
					{ success: false, error: "Forbidden — origin not allowed" },
					403,
				);
			}

			// Rate limit: 10 tracking requests per minute per IP
			// Use only CF-Connecting-IP (trustworthy at Cloudflare edge); X-Forwarded-For
			// is user-controllable and would let attackers bypass per-IP limits.
			const ip = c.req.header("CF-Connecting-IP") || "unknown";
			const allowed = await checkRateLimit(
				c.env.DB,
				`analytics:${ip}`,
				10,
				60,
				"open",
			);
			if (!allowed) {
				return c.json({ success: false, error: "Rate limit exceeded" }, 429);
			}

			const today = new Date().toISOString().split("T")[0];
			const dailyHash = `${visitorHash}-${today}`;

			// Check if this visitor was already counted today
			const existing = await c.env.DB.prepare(
				"SELECT hash FROM visitor_hashes WHERE hash = ?",
			)
				.bind(dailyHash)
				.first();

			if (existing) {
				// Already counted today, just return current stats
				const stats = await c.env.DB.prepare(
					"SELECT total_visitors, today_visitors FROM visitor_stats WHERE id = ?",
				)
					.bind("global")
					.first<VisitorStats>();

				return c.json({
					success: true,
					data: {
						total: stats?.total_visitors || 0,
						today: stats?.today_visitors || 0,
						newVisitor: false,
					},
				});
			}

			// New unique visitor for today
			// Insert hash to prevent duplicate counting
			await c.env.DB.prepare(
				"INSERT INTO visitor_hashes (hash, date) VALUES (?, ?)",
			)
				.bind(dailyHash, today)
				.run();

			// Get current stats first
			const currentStats = await c.env.DB.prepare(
				"SELECT total_visitors, today_visitors, last_reset_date FROM visitor_stats WHERE id = ?",
			)
				.bind("global")
				.first<VisitorStats>();

			let newTotal = 1;
			let newToday = 1;

			if (currentStats) {
				// Reset today count if new day
				if (currentStats.last_reset_date !== today) {
					newTotal = currentStats.total_visitors + 1;
					newToday = 1;
				} else {
					newTotal = currentStats.total_visitors + 1;
					newToday = currentStats.today_visitors + 1;
				}

				await c.env.DB.prepare(
					"UPDATE visitor_stats SET total_visitors = ?, today_visitors = ?, last_reset_date = ? WHERE id = ?",
				)
					.bind(newTotal, newToday, today, "global")
					.run();
			} else {
				// Initialize stats
				await c.env.DB.prepare(
					"INSERT INTO visitor_stats (id, total_visitors, today_visitors, last_reset_date) VALUES (?, 1, 1, ?)",
				)
					.bind("global", today)
					.run();
			}

			return c.json({
				success: true,
				data: { total: newTotal, today: newToday, newVisitor: true },
			});
		} catch (error) {
			console.error("[TRACK VISITOR ERROR]", error);
			return c.json({ success: false, error: "Failed to track visitor" }, 500);
		}
	});
}
