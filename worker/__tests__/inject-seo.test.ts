// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
	buildCrawlableShellHtml,
	crawlableHeading,
} from "../lib/inject-seo";
import type { SeoMeta } from "../lib/seo-meta";

function baseMeta(overrides: Partial<SeoMeta> = {}): SeoMeta {
	return {
		title: "Pura Ngesti Dharma - Tempat Suci Spiritual",
		description:
			"Pura Ngesti Dharma Sumberjo - Tempat suci umat Hindu di Banyuwangi, Jawa Timur.",
		canonical: "https://ngestidharma.web.id/",
		ogType: "website",
		ogImage: "https://img.ngestidharma.web.id/body/Sunrise-NgestiDharma.webp",
		ogImageAlt: "Pura Ngesti Dharma",
		noindex: false,
		cacheControl: "public, max-age=3600",
		...overrides,
	};
}

describe("buildCrawlableShellHtml", () => {
	it("includes H1, body copy, internal nav, and image alt for home", () => {
		const html = buildCrawlableShellHtml(baseMeta());
		expect(html).toContain("<h1");
		expect(html).toContain("Pura Ngesti Dharma");
		expect(html).toContain("Tempat suci umat Hindu");
		expect(html).toContain('href="/"');
		expect(html).toContain('href="/blog"');
		expect(html).toContain('href="/gallery"');
		expect(html).toContain('href="/buku"');
		expect(html).toContain('href="/about"');
		expect(html).toContain(">Home</a>");
		expect(html).toContain(
			'alt="Pura Ngesti Dharma"',
		);
		// thin-content audits need more than meta description alone
		expect(html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length).toBeGreaterThan(
			30,
		);
	});

	it("uses page title without suffix as H1 on blog", () => {
		const meta = baseMeta({
			title: "Blog & Artikel - Pura Ngesti Dharma",
			canonical: "https://ngestidharma.web.id/blog",
			description: "Kumpulan artikel tentang ajaran Hindu.",
		});
		expect(crawlableHeading(meta)).toBe("Blog & Artikel");
		const html = buildCrawlableShellHtml(meta);
		expect(html).toContain("<h1");
		expect(html).toContain("Blog &amp; Artikel");
	});

	it("escapes untrusted meta text in body", () => {
		const html = buildCrawlableShellHtml(
			baseMeta({
				title: 'Evil <script>alert(1)</script>',
				description: 'A "quote" & more',
				canonical: "https://ngestidharma.web.id/blog/x",
				ogImageAlt: 'alt "x"',
			}),
		);
		expect(html).not.toContain("<script>alert");
		expect(html).toContain("&lt;script&gt;");
		expect(html).toContain("&amp;");
		expect(html).toContain('alt="alt &quot;x&quot;"');
	});
});
