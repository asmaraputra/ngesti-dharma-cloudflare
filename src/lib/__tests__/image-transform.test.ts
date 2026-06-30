import { describe, expect, it, vi } from "vitest";
import {
	CARD_SRCSET_WIDTHS,
	generateSrcSet,
	getTransformUrl,
} from "@/lib/image-transform";

describe("image-transform cover", () => {
	it("includes width and height for fit=cover", () => {
		vi.stubGlobal("window", { location: { hostname: "ngesti-dharma.com" } });
		const url = getTransformUrl(
			"https://ngesti-dharma.com/body/hero-image3.jpg",
			{ width: 768, height: 432, fit: "cover", quality: 75 },
		);
		expect(url).toContain("w=768");
		expect(url).toContain("h=432");
		expect(url).toContain("fit=cover");
	});

	it("respects custom srcsetWidths", () => {
		vi.stubGlobal("window", { location: { hostname: "ngesti-dharma.com" } });
		const srcSet = generateSrcSet(
			"https://ngesti-dharma.com/body/hero-image3.jpg",
			{ quality: 70, srcsetWidths: CARD_SRCSET_WIDTHS },
		);
		expect(srcSet).not.toContain("1920w");
		expect(srcSet).toContain("768w");
	});

	it("scales cover height per srcset width", () => {
		vi.stubGlobal("window", { location: { hostname: "ngesti-dharma.com" } });
		const srcSet = generateSrcSet(
			"https://ngesti-dharma.com/body/hero-image3.jpg",
			{ fit: "cover", height: 432, coverRefWidth: 768, quality: 75 },
		);
		expect(srcSet).toContain("w=640,h=360");
		expect(srcSet).toContain("w=768,h=432");
	});

	it("skips cdn-cgi transform for AVIF sources (zone returns 415)", () => {
		vi.stubGlobal("window", { location: { hostname: "ngesti-dharma.com" } });
		const url = getTransformUrl(
			"https://ngesti-dharma.com/body/hero-bgn/hero-pura-ngestidharma.avif",
			{ width: 768, height: 432, fit: "cover", quality: 75 },
		);
		expect(url).toBe(
			"https://ngesti-dharma.com/body/hero-bgn/hero-pura-ngestidharma.avif",
		);
		expect(url).not.toContain("/cdn-cgi/image/");
	});
});