// @vitest-environment node
import { describe, expect, it } from "vitest";
import { mapHeroBackgroundKeys } from "../routes/hero";

describe("mapHeroBackgroundKeys", () => {
	it("keeps only images under body/hero-bgn/", () => {
		const slides = mapHeroBackgroundKeys([
			"body/hero-bgn/sunset.avif",
			"body/hero-bgn/readme.txt",
			"body/other.jpg",
			"body/hero-bgn/dawn.webp",
		]);

		expect(slides).toEqual([
			{
				src: "https://ngestidharma.web.id/body/hero-bgn/dawn.webp",
				alt: "Pemandangan Pura Ngesti Dharma Sumberjo, Banyuwangi",
			},
			{
				src: "https://ngestidharma.web.id/body/hero-bgn/sunset.avif",
				alt: "Pemandangan Pura Ngesti Dharma Sumberjo, Banyuwangi",
			},
		]);
	});
});