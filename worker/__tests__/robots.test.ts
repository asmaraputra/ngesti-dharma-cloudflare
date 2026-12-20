// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildRobotsTxt } from "../routes/sitemap";

describe("buildRobotsTxt", () => {
	it("allows public crawl, blocks admin/api, and declares sitemap", () => {
		const body = buildRobotsTxt();
		expect(body).toContain("User-agent: *");
		expect(body).toContain("Allow: /");
		expect(body).toContain("Disallow: /admin");
		expect(body).toContain("Disallow: /api");
		expect(body).toContain("Sitemap: https://ngestidharma.web.id/sitemap.xml");
		expect(body).not.toMatch(/Disallow:\s*\/$/);
	});

	it("uses siteUrl override without trailing slash duplication", () => {
		const body = buildRobotsTxt("https://example.com/");
		expect(body).toContain("Sitemap: https://example.com/sitemap.xml");
		expect(body).not.toContain("https://example.com//sitemap");
	});
});
