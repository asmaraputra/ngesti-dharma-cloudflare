// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { Env } from "../core-utils";
import {
	normalizeSpaPath,
	resolveSpaDocumentStatus,
} from "../lib/spa-route-status";

function fakeEnv(opts: {
	articles?: string[];
	books?: string[];
	throwOnQuery?: boolean;
}): Env {
	const articles = new Set(opts.articles ?? []);
	const books = new Set(opts.books ?? []);

	return {
		DB: {
			prepare(sql: string) {
				return {
					bind(...params: unknown[]) {
						return {
							async first<T>() {
								if (opts.throwOnQuery) throw new Error("db down");
								const slug = String(params[0] ?? "");
								if (sql.includes("FROM articles")) {
									return (articles.has(slug) ? ({ slug } as T) : null);
								}
								if (sql.includes("FROM books")) {
									return (books.has(slug) ? ({ slug } as T) : null);
								}
								return null;
							},
						};
					},
				};
			},
		},
	} as unknown as Env;
}

describe("normalizeSpaPath", () => {
	it("strips trailing slash and query", () => {
		expect(normalizeSpaPath("/blog/")).toBe("/blog");
		expect(normalizeSpaPath("/about?x=1")).toBe("/about");
		expect(normalizeSpaPath("/")).toBe("/");
	});
});

describe("resolveSpaDocumentStatus", () => {
	it("returns 200 for known static routes", async () => {
		const env = fakeEnv({});
		for (const path of ["/", "/blog", "/gallery", "/buku", "/about", "/privacy"]) {
			expect(await resolveSpaDocumentStatus(path, env)).toBe(200);
		}
	});

	it("returns 200 for admin paths", async () => {
		const env = fakeEnv({});
		expect(await resolveSpaDocumentStatus("/admin", env)).toBe(200);
		expect(await resolveSpaDocumentStatus("/admin/dashboard", env)).toBe(200);
	});

	it("returns 404 for unknown public paths", async () => {
		const env = fakeEnv({});
		expect(await resolveSpaDocumentStatus("/tidak-ada", env)).toBe(404);
		expect(await resolveSpaDocumentStatus("/foo/bar", env)).toBe(404);
	});

	it("checks published articles and books", async () => {
		const env = fakeEnv({ articles: ["ada"], books: ["kitab"] });
		expect(await resolveSpaDocumentStatus("/blog/ada", env)).toBe(200);
		expect(await resolveSpaDocumentStatus("/blog/hilang", env)).toBe(404);
		expect(await resolveSpaDocumentStatus("/buku/kitab", env)).toBe(200);
		expect(await resolveSpaDocumentStatus("/buku/hilang", env)).toBe(404);
	});

	it("fails open to 200 when D1 throws", async () => {
		const env = fakeEnv({ throwOnQuery: true });
		expect(await resolveSpaDocumentStatus("/blog/x", env)).toBe(200);
	});
});
