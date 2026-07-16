import type { Context } from "hono";
import type { Env } from "../core-utils";
import type { BookRecord } from "../book-utils";

export type BookContext = Context<{ Bindings: Env }>;

export async function getBookForAsset(c: BookContext, slug: string) {
	const { results } = await c.env.DB.prepare(
		"SELECT * FROM books WHERE slug = ?",
	)
		.bind(slug)
		.all<BookRecord>();

	return results?.[0] ?? null;
}
