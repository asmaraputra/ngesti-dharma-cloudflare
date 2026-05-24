import { Hono } from "hono";
import { Env, ok, bad, internalError } from "../core-utils";
import { requireAuthCompat } from "../middleware/auth";

// Cache TTL (seconds) — categories are the most static data in the app
const CACHE_TTL_CATEGORIES = 600; // 10 min

interface Category {
	id: string;
	name: string;
	created_at?: string;
}

export function categoryRoutes(app: Hono<{ Bindings: Env }>) {
	// Get all categories (public - no auth required)
	app.get("/categories", async (c) => {
		try {
			const { results } = await c.env.DB.prepare(
				"SELECT * FROM categories ORDER BY name ASC",
			).all<Category>();

			const response = ok(c, results || []);
			response.headers.set(
				"Cache-Control",
				`public, max-age=${CACHE_TTL_CATEGORIES}, stale-while-revalidate=1200`,
			);
			return response;
		} catch (error) {
			return internalError(c, "Failed to fetch categories", error);
		}
	});

	// Add new category (protected - requires auth)
	app.post("/categories", requireAuthCompat, async (c) => {
		try {
			const { name } = await c.req.json<{ name: string }>();

			if (!name || name.trim().length < 2) {
				return bad(c, "Nama kategori minimal 2 karakter");
			}

			const trimmedName = name.trim();
			const id = crypto.randomUUID();

			// Check if category already exists
			const { results: existing } = await c.env.DB.prepare(
				"SELECT id FROM categories WHERE LOWER(name) = LOWER(?)",
			)
				.bind(trimmedName)
				.all();

			if (existing && existing.length > 0) {
				return bad(c, "Kategori sudah ada");
			}

			await c.env.DB.prepare("INSERT INTO categories (id, name) VALUES (?, ?)")
				.bind(id, trimmedName)
				.run();

			const newCategory: Category = { id, name: trimmedName };
			return ok(c, newCategory);
		} catch (error) {
			return internalError(c, "Failed to create category", error);
		}
	});

	// Delete category (protected - requires auth)
	app.delete("/categories/:id", requireAuthCompat, async (c) => {
		try {
			const id = c.req.param("id");

			// Look up category name first — articles store category by NAME (text),
			// not by id. Querying `WHERE category = ?` with the id would never match,
			// so the "in-use" guard would silently allow deletion of categories that
			// are still referenced by articles.
			const category = await c.env.DB.prepare(
				"SELECT name FROM categories WHERE id = ?",
			)
				.bind(id)
				.first<{ name: string }>();

			if (!category) {
				return bad(c, "Kategori tidak ditemukan");
			}

			// Prevent deleting a category that is still in use by articles
			const { results: inUse } = await c.env.DB.prepare(
				"SELECT id FROM articles WHERE category = ? LIMIT 1",
			)
				.bind(category.name)
				.all();

			if (inUse && inUse.length > 0) {
				return bad(
					c,
					"Kategori masih digunakan oleh artikel. Hapus atau pindahkan artikel terlebih dahulu.",
				);
			}

			await c.env.DB.prepare("DELETE FROM categories WHERE id = ?")
				.bind(id)
				.run();

			return ok(c, { deleted: true });
		} catch (error) {
			return internalError(c, "Failed to delete category", error);
		}
	});
}
