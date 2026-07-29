import type { D1Database } from "@cloudflare/workers-types";
import type { Category } from "@shared/types";
import type { Env } from "../core-utils";
import { pickStore } from "./registry";

export interface CategoryStore {
	listAll(): Promise<Category[]>;
	existsByName(name: string): Promise<boolean>;
	insert(category: { id: string; name: string }): Promise<void>;
	findNameById(id: string): Promise<string | null>;
	remove(id: string): Promise<boolean>;
}

function d1CategoryStore(db: D1Database): CategoryStore {
	return {
		async listAll() {
			// bind() with no params keeps every store call on one prepared-statement path.
			const { results } = await db
				.prepare("SELECT * FROM categories ORDER BY name ASC")
				.bind()
				.all<Category>();
			return results ?? [];
		},

		async existsByName(name) {
			const row = await db
				.prepare("SELECT id FROM categories WHERE LOWER(name) = LOWER(?)")
				.bind(name)
				.first<{ id: string }>();
			return row != null;
		},

		async insert(category) {
			await db
				.prepare("INSERT INTO categories (id, name) VALUES (?, ?)")
				.bind(category.id, category.name)
				.run();
		},

		async findNameById(id) {
			const row = await db
				.prepare("SELECT name FROM categories WHERE id = ?")
				.bind(id)
				.first<{ name: string }>();
			return row?.name ?? null;
		},

		async remove(id) {
			const result = await db
				.prepare("DELETE FROM categories WHERE id = ?")
				.bind(id)
				.run();
			return (result.meta?.changes ?? 0) > 0;
		},
	};
}

export function categoryStore(env: Env): CategoryStore {
	return pickStore(env, "categories", () => d1CategoryStore(env.DB));
}
