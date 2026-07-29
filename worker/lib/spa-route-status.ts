import type { Env } from "../core-utils";
import { articleStore } from "../stores/articles";
import { bookStore } from "../stores/books";

/** Normalize pathname: strip trailing slash except root. */
export function normalizeSpaPath(pathname: string): string {
	const cleaned = pathname.split("?")[0]?.split("#")[0] ?? "/";
	const withSlash = cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
	return withSlash.replace(/\/+$/, "") || "/";
}

const STATIC_SPA_PATHS = new Set([
	"/",
	"/blog",
	"/gallery",
	"/buku",
	"/buku/offline",
	"/about",
	"/privacy",
	"/admin/login",
]);

/**
 * HTTP status for SPA shell documents (index.html fallback).
 * Known app routes → 200. Missing dynamic content / unknown paths → 404.
 * Admin routes stay 200 (client-side auth gate).
 *
 * ponytail: fail-open to 200 if D1 is unavailable so a DB blip does not 404 real pages.
 */
export async function resolveSpaDocumentStatus(
	pathname: string,
	env: Env,
): Promise<200 | 404> {
	const path = normalizeSpaPath(pathname);

	if (STATIC_SPA_PATHS.has(path)) return 200;
	if (path.startsWith("/admin")) return 200;

	const blogSlug = path.match(/^\/blog\/([a-z0-9-]+)$/i)?.[1];
	if (blogSlug) {
		try {
			return (await articleStore(env).publicSlugExists(blogSlug)) ? 200 : 404;
		} catch {
			return 200;
		}
	}

	const bookSlug = path.match(/^\/buku\/([a-z0-9-]+)$/i)?.[1];
	if (bookSlug) {
		try {
			return (await bookStore(env).publicSlugExists(bookSlug)) ? 200 : 404;
		} catch {
			return 200;
		}
	}

	return 404;
}
