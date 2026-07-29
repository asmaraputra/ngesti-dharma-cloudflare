import { describe, expect, it } from "vitest";
import { articleListRequest } from "../articles";
import { bookListRequest } from "../books";
import { galleryListRequest, galleryRandomRequest } from "../gallery";

/**
 * Nothing used to tie a cache key to the URL it stood for, so the home page
 * keyed a gallery query on `limit: 8` while requesting `limit=7`. These read the
 * limit back out of both halves and require them to agree.
 */
function limitInPath(path: string): string | null {
	return new URL(path, "http://localhost").searchParams.get("limit");
}

function limitInKey(queryKey: readonly unknown[]): number | undefined {
	const params = queryKey[2] as { limit?: number } | undefined;
	return params?.limit;
}

describe("article list requests", () => {
	it("agrees on the limit between key and URL", () => {
		for (const limit of [4, 12, 50]) {
			const { queryKey, path } = articleListRequest({ limit });
			expect(limitInKey(queryKey)).toBe(limit);
			expect(limitInPath(path)).toBe(String(limit));
		}
	});

	it("carries search and category into the URL", () => {
		const { path } = articleListRequest({
			page: 2,
			limit: 12,
			search: "nyepi",
			category: "Upacara",
		});
		const params = new URL(path, "http://localhost").searchParams;
		expect(params.get("page")).toBe("2");
		expect(params.get("search")).toBe("nyepi");
		expect(params.get("category")).toBe("Upacara");
	});

	it("omits empty filters instead of sending blank values", () => {
		const { path } = articleListRequest({ limit: 4, search: "", category: "" });
		const params = new URL(path, "http://localhost").searchParams;
		expect(params.has("search")).toBe(false);
		expect(params.has("category")).toBe(false);
	});

	it("keeps drafts opt-in, so a public call never requests them", () => {
		expect(articleListRequest({ limit: 4 }).path).not.toContain("include_drafts");
		expect(articleListRequest({ includeDrafts: true }).path).toContain(
			"include_drafts=true",
		);
	});

	it("gives different params different keys", () => {
		const a = articleListRequest({ page: 1, limit: 12 }).queryKey;
		const b = articleListRequest({ page: 2, limit: 12 }).queryKey;
		expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
	});

	it("gives identical params identical keys", () => {
		const a = articleListRequest({ page: 1, limit: 12 }).queryKey;
		const b = articleListRequest({ page: 1, limit: 12 }).queryKey;
		expect(JSON.stringify(a)).toBe(JSON.stringify(b));
	});
});

describe("book list requests", () => {
	it("agrees on the limit between key and URL", () => {
		for (const limit of [4, 50]) {
			const { queryKey, path } = bookListRequest({ limit });
			expect(limitInKey(queryKey)).toBe(limit);
			expect(limitInPath(path)).toBe(String(limit));
		}
	});

	it("keeps private books opt-in", () => {
		expect(bookListRequest({ limit: 50 }).path).not.toContain("include_private");
		expect(bookListRequest({ includePrivate: true, limit: 50 }).path).toContain(
			"include_private=true",
		);
	});

	it("separates the public and admin lists in the cache", () => {
		const publicKey = bookListRequest({ limit: 50 }).queryKey;
		const adminKey = bookListRequest({ includePrivate: true, limit: 50 }).queryKey;
		expect(JSON.stringify(publicKey)).not.toBe(JSON.stringify(adminKey));
	});
});

describe("gallery list requests", () => {
	it("agrees on the limit between key and URL", () => {
		for (const limit of [10, 100]) {
			const { queryKey, path } = galleryListRequest({ page: 1, limit });
			expect(limitInKey(queryKey)).toBe(limit);
			expect(limitInPath(path)).toBe(String(limit));
		}
	});

	it("agrees on the limit for a random sample, the case that used to drift", () => {
		const { queryKey, path } = galleryRandomRequest(7);
		expect(limitInKey(queryKey)).toBe(7);
		expect(limitInPath(path)).toBe("7");
		expect(new URL(path, "http://localhost").searchParams.get("random")).toBe(
			"1",
		);
	});

	it("keeps a random sample in a different cache slot than a page", () => {
		const randomKey = galleryRandomRequest(10).queryKey;
		const pageKey = galleryListRequest({ page: 1, limit: 10 }).queryKey;
		expect(JSON.stringify(randomKey)).not.toBe(JSON.stringify(pageKey));
	});
});
