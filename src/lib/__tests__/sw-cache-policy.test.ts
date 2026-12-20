// @vitest-environment node
import { describe, expect, it } from "vitest";
import { getRuntimeCachePolicy } from "../sw-cache-policy";

function policy(url: string, method = "GET") {
	return getRuntimeCachePolicy({ url: new URL(url), method });
}

describe("service worker cache policy", () => {
	it("caches only public API lists", () => {
		expect(policy("https://ngestidharma.web.id/api/v1/articles?page=1")).toBe(
			"public-api",
		);
		expect(policy("https://ngestidharma.web.id/api/v1/books?page=1")).toBe(
			"public-api",
		);
		expect(policy("https://ngestidharma.web.id/api/v1/gallery?page=1")).toBe(
			"public-api",
		);
		expect(policy("https://ngestidharma.web.id/api/v1/categories")).toBe(
			"public-api",
		);
	});

	it("never caches private queries, details, covers, auth, or mutations", () => {
		const urls = [
			"https://ngestidharma.web.id/api/v1/articles?include_drafts=true",
			"https://ngestidharma.web.id/api/v1/articles/draft-post",
			"https://ngestidharma.web.id/api/v1/books?include_private=true",
			"https://ngestidharma.web.id/api/v1/books/private-book",
			"https://ngestidharma.web.id/api/v1/books/private-book/cover",
			"https://ngestidharma.web.id/api/admin/check",
			"https://ngestidharma.web.id/admin/errors",
		];

		for (const url of urls) expect(policy(url)).toBe("network-only");
		expect(
			policy("https://ngestidharma.web.id/api/v1/articles", "POST"),
		).toBe("network-only");
	});

	it("caches only public image prefixes on the image host", () => {
		expect(policy("https://img.ngestidharma.web.id/uploads/photo.webp")).toBe(
			"public-image",
		);
		expect(policy("https://img.ngestidharma.web.id/books/pdf/private.pdf")).toBe(
			"network-only",
		);
		expect(policy("https://bucket.example.r2.dev/uploads/photo.webp")).toBe(
			"network-only",
		);
	});
});
