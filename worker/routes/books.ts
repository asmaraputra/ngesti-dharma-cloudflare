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
import { toAdminBook, toPublicBook } from "../book-utils";
import { isBookVisibleToPublic } from "@shared/visibility";
import { resolvePagination } from "../lib/query-helpers";
import { bookStore } from "../stores/books";
import {
	registerBookAdminAssetRoutes,
	registerBookMutationRoutes,
} from "./book-admin-routes";
import { registerBookReaderRoutes } from "./book-reader-routes";

const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 50;
const CACHE_TTL_BOOK_LIST = 120;
const CACHE_TTL_BOOK_DETAIL = 300;

export function bookRoutes(app: Hono<{ Bindings: Env }>) {
	registerBookAdminAssetRoutes(app);
	app.get("/books", async (c) => {
		try {
			const { page, limit, offset } = resolvePagination(
				{ page: c.req.query("page"), limit: c.req.query("limit") },
				{ defaultLimit: DEFAULT_LIMIT, maxLimit: MAX_LIMIT },
			);
			const includePrivate =
				c.req.query("include_private") === "true" && (await isAuthenticated(c));

			const { items, total } = await bookStore(c.env).list({
				limit,
				offset,
				includePrivate,
			});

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
			const book = await bookStore(c.env).findBySlug(slug);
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
