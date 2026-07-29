import { Hono } from "hono";
import { Env, ok, bad, internalError } from "../core-utils";
import { requireAuthCompat } from "../middleware/auth";
import { articleStore } from "../stores/articles";
import { categoryStore } from "../stores/categories";
import type { Category } from "@shared/types";

// Cache TTL (seconds) — categories are the most static data in the app
const CACHE_TTL_CATEGORIES = 600; // 10 min

export function categoryRoutes(app: Hono<{ Bindings: Env }>) {
	// Get all categories (public - no auth required)
	app.get("/categories", async (c) => {
		try {
			const response = ok(c, await categoryStore(c.env).listAll());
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
			const store = categoryStore(c.env);

			if (await store.existsByName(trimmedName)) {
				return bad(c, "Kategori sudah ada");
			}

			await store.insert({ id, name: trimmedName });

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
			if (!id) return bad(c, "Id kategori wajib diisi");
			const store = categoryStore(c.env);

			// Look up category name first — articles store category by NAME (text),
			// not by id. Querying `WHERE category = ?` with the id would never match,
			// so the "in-use" guard would silently allow deletion of categories that
			// are still referenced by articles.
			const name = await store.findNameById(id);

			if (!name) {
				return bad(c, "Kategori tidak ditemukan");
			}

			// Prevent deleting a category that is still in use by articles
			if ((await articleStore(c.env).countUsingCategory(name)) > 0) {
				return bad(
					c,
					"Kategori masih digunakan oleh artikel. Hapus atau pindahkan artikel terlebih dahulu.",
				);
			}

			await store.remove(id);

			return ok(c, { deleted: true });
		} catch (error) {
			return internalError(c, "Failed to delete category", error);
		}
	});
}
