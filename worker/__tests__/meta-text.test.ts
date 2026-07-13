// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
	buildPageTitle,
	clampMetaText,
	META_DESC_MAX,
	META_TITLE_MAX,
} from "../lib/meta-text";

describe("clampMetaText", () => {
	it("returns short text unchanged", () => {
		expect(clampMetaText("Hello world", 60)).toBe("Hello world");
	});

	it("collapses whitespace", () => {
		expect(clampMetaText("  a   b\n c  ", 60)).toBe("a b c");
	});

	it("truncates at word boundary with ellipsis", () => {
		const long =
			"Di kaki Gunung Raung, sebuah situs keagamaan memegang peranan penting dalam historiografi Hindu di Jawa Timur.";
		const out = clampMetaText(long, 50);
		expect(out.endsWith("…")).toBe(true);
		expect(out.length).toBeLessThanOrEqual(50);
		expect(out).not.toContain("  ");
	});

	it("respects description max constant", () => {
		const long = "x".repeat(500);
		expect(clampMetaText(long, META_DESC_MAX).length).toBeLessThanOrEqual(
			META_DESC_MAX,
		);
	});
});

describe("buildPageTitle", () => {
	const suffix = " - Pura Ngesti Dharma";

	it("keeps short titles with suffix", () => {
		expect(buildPageTitle("Blog & Artikel", suffix)).toBe(
			`Blog & Artikel${suffix}`,
		);
	});

	it("truncates long page titles while preserving suffix", () => {
		const long =
			"Menelusuri Jejak Arkeologi dan Spiritual di Pura Ngesti Dharma, Banyuwangi";
		const out = buildPageTitle(long, suffix);
		expect(out.endsWith(suffix)).toBe(true);
		expect(out.length).toBeLessThanOrEqual(META_TITLE_MAX);
		expect(out).toContain("…");
	});
});
