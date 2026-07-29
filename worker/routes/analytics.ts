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
					"UPDATE visitor_stats SET today_visitors = 0, last_reset_date = ? WHERE id = ? AND last_reset_date != ?",
				)
					.bind(today, "global", today)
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
				// ponytail: the visibility rule is spelled out here instead of reusing
				// ARTICLE_PUBLIC_PREDICATE because this is a conditional aggregate, not
				// a WHERE filter. It must stay in step with worker/stores/articles.ts.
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

				// ponytail: same reason as the article aggregate above. Keep in step with
				// BOOK_PUBLIC_PREDICATE in worker/stores/books.ts.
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

	// Accept Core Web Vitals beacons from the client RUM module
	app.post("/analytics/web-vitals", async (c) => {
		try {
			await c.req.json();
			return c.body(null, 204);
		} catch {
			return c.body(null, 204);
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

			await c.env.DB.prepare(
				"INSERT OR IGNORE INTO visitor_stats (id, total_visitors, today_visitors, last_reset_date) VALUES (?, 0, 0, ?)",
			)
				.bind("global", today)
				.run();

			const insertResult = await c.env.DB.prepare(
				"INSERT OR IGNORE INTO visitor_hashes (hash, date) VALUES (?, ?)",
			)
				.bind(dailyHash, today)
				.run();

			if (insertResult.meta.changes === 0) {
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

			await c.env.DB.prepare(
				`UPDATE visitor_stats
         SET total_visitors = total_visitors + 1,
             today_visitors = CASE WHEN last_reset_date = ?1 THEN today_visitors + 1 ELSE 1 END,
             last_reset_date = ?1
         WHERE id = 'global'`,
			)
				.bind(today)
				.run();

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
					newVisitor: true,
				},
			});
		} catch (error) {
			console.error("[TRACK VISITOR ERROR]", error);
			return c.json({ success: false, error: "Failed to track visitor" }, 500);
		}
	});
}
