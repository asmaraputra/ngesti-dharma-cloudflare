import type { D1BindValue } from "@cloudflare/workers-types";
import type { Hono } from "hono";
import type { Env } from "../core-utils";
import {
	bad,
	internalError,
	isValidSlug,
	notFound,
	ok,
} from "../core-utils";
import { isAuthenticated } from "../middleware/auth";
import {
	isBookVisibleToPublic,
	toAdminBook,
	toPublicBook,
	type BookRecord,
} from "../book-utils";
import {
	registerBookAdminAssetRoutes,
	registerBookMutationRoutes,
} from "./book-admin-routes";
import { registerBookReaderRoutes } from "./book-reader-routes";
import { getBookForAsset } from "./book-route-utils";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 50;
const CACHE_TTL_BOOK_LIST = 120;
const CACHE_TTL_BOOK_DETAIL = 300;

export function bookRoutes(app: Hono<{ Bindings: Env }>) {
	registerBookAdminAssetRoutes(app);
	app.get("/books", async (c) => {
		try {
			const page = Math.max(
				Number.parseInt(c.req.query("page") || String(DEFAULT_PAGE), 10) ||
					DEFAULT_PAGE,
				1,
			);
			const limit = Math.min(
				Math.max(
					Number.parseInt(c.req.query("limit") || String(DEFAULT_LIMIT), 10) ||
						DEFAULT_LIMIT,
					1,
				),
				MAX_LIMIT,
			);
			const includePrivate =
				c.req.query("include_private") === "true" && (await isAuthenticated(c));
			const offset = (page - 1) * limit;

			const conditions: string[] = [];
			const bindValues: D1BindValue[] = [];

			if (!includePrivate) {
				conditions.push("status = 'published'");
			}

			const whereClause =
				conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
			const { results } = await c.env.DB.prepare(
				`SELECT *, COUNT(*) OVER() as _total FROM books ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
			)
				.bind(...bindValues, limit, offset)
				.all<BookRecord & { _total: number }>();

			const total = results?.[0]?._total ?? 0;
			const items = (results ?? []).map(({ _total: _, ...record }) =>
				includePrivate ? toAdminBook(record) : toPublicBook(record),
			);

			const response = ok(c, {
				items,
				pagination: {
					page,
					limit,
					total,
					pages: Math.ceil(total / limit),
				},
			});

			if (!includePrivate) {
				response.headers.set(
					"Cache-Control",
					`public, max-age=${CACHE_TTL_BOOK_LIST}, stale-while-revalidate=300`,
				);
			}

			return response;
		} catch (error) {
			return internalError(c, "Failed to fetch books", error);
		}
	});
	app.get("/books/:slug", async (c) => {
		const slug = c.req.param("slug");
		if (!isValidSlug(slug)) {
			return bad(c, "Invalid slug format");
		}

		try {
			const book = await getBookForAsset(c, slug);
			if (!book) {
				return notFound(c, "Book not found");
			}

			const authenticated = await isAuthenticated(c);
			if (!authenticated && !isBookVisibleToPublic(book)) {
				return notFound(c, "Book not found");
			}

			const response = ok(
				c,
				authenticated ? toAdminBook(book) : toPublicBook(book),
			);
			if (authenticated) {
				response.headers.set("Cache-Control", "private, no-store");
			} else if (book.status === "published") {
				response.headers.set(
					"Cache-Control",
					`public, max-age=${CACHE_TTL_BOOK_DETAIL}, stale-while-revalidate=600`,
				);
			}
			return response;
		} catch (error) {
			return internalError(c, "Failed to fetch book", error);
		}
	});
	registerBookReaderRoutes(app);
	registerBookMutationRoutes(app);
}
