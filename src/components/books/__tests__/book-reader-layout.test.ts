import { describe, expect, it } from "vitest";
import {
	computeLayout,
	computeZoomLayout,
	DEFAULT_PAGE_RATIO,
	INLINE_ZOOM_STEPS,
} from "../book-reader-layout";

/**
 * computeLayout decides the two-page spread, and the spread decides the
 * navigation step. Getting it wrong is what broke the Next button on landscape
 * PDFs, so the spread rule is pinned here.
 */
describe("computeLayout", () => {
	it("falls back to a portrait page when the container has no width", () => {
		expect(computeLayout(0, 800)).toEqual({
			isTwoPage: false,
			pageWidth: 360,
			pageHeight: 508,
		});
	});

	it("stays single-page below the two-page width threshold", () => {
		// 700 - 2*16 pad = 668 available, under the 680 threshold.
		expect(computeLayout(700, 1200).isTwoPage).toBe(false);
	});

	it("switches to a spread once the available width reaches the threshold", () => {
		// 712 - 32 = 680, exactly at the threshold.
		expect(computeLayout(712, 1200).isTwoPage).toBe(true);
		expect(computeLayout(1400, 1200).isTwoPage).toBe(true);
	});

	it("never spreads a landscape page, however wide the container", () => {
		// Landscape PDF: ratio below 1. This is the case that broke flipNext.
		expect(computeLayout(1920, 1080, 0.7).isTwoPage).toBe(false);
		expect(computeLayout(3000, 2000, 0.5).isTwoPage).toBe(false);
	});

	it("treats a square page as portrait, so it still spreads", () => {
		expect(computeLayout(1400, 1200, 1).isTwoPage).toBe(true);
	});

	it("derives height from width when height is not the constraint", () => {
		const { pageWidth, pageHeight } = computeLayout(1400, 2000);
		// Spread: half of (1400-32) = 684, height = floor(684 * 1.41).
		expect(pageWidth).toBe(684);
		expect(pageHeight).toBe(Math.floor(684 * DEFAULT_PAGE_RATIO));
	});

	it("derives width from height when the container is short", () => {
		// 500 - 44 toolbar - 2*16 pad = 424 available height, above the 400 floor.
		const { pageWidth, pageHeight } = computeLayout(1400, 500);
		expect(pageHeight).toBe(424);
		expect(pageWidth).toBe(Math.floor(424 / DEFAULT_PAGE_RATIO));
	});

	it("clamps available height to a 400 floor on very short containers", () => {
		// 300 - 44 - 32 = 224, below the floor, so 400 is used instead.
		expect(computeLayout(1400, 300).pageHeight).toBe(400);
	});

	it("keeps the page within the available box in every mode", () => {
		for (const [w, h, ratio] of [
			[1400, 1200, DEFAULT_PAGE_RATIO],
			[800, 600, DEFAULT_PAGE_RATIO],
			[1920, 1080, 0.7],
			[400, 900, DEFAULT_PAGE_RATIO],
		] as const) {
			const { isTwoPage, pageWidth, pageHeight } = computeLayout(w, h, ratio);
			const availW = Math.max(300, w - 32);
			expect(pageWidth).toBeGreaterThan(0);
			expect(pageHeight).toBeGreaterThan(0);
			expect(pageWidth * (isTwoPage ? 2 : 1)).toBeLessThanOrEqual(availW + 1);
		}
	});

	it("respects the requested aspect ratio", () => {
		const { pageWidth, pageHeight } = computeLayout(700, 2000, 1.6);
		expect(pageHeight / pageWidth).toBeCloseTo(1.6, 1);
	});
});

describe("computeZoomLayout", () => {
	it("falls back to a larger page than the inline reader before measurement", () => {
		expect(computeZoomLayout(0, 900)).toEqual({
			isTwoPage: false,
			pageWidth: 480,
			pageHeight: 677,
		});
	});

	it("needs more width than the inline reader before it spreads", () => {
		// 860 - 2*32 pad = 796, under the overlay's 800 threshold, but well over
		// the inline reader's 680.
		expect(computeZoomLayout(860, 1200).isTwoPage).toBe(false);
		expect(computeLayout(860, 1200).isTwoPage).toBe(true);

		expect(computeZoomLayout(864, 1200).isTwoPage).toBe(true);
	});

	it("never spreads a landscape page, matching the inline reader", () => {
		expect(computeZoomLayout(1920, 1080, 0.7).isTwoPage).toBe(false);
	});

	it("reserves no toolbar height, so it fills more of a short container", () => {
		// Overlay: 900 - 2*32 pad = 836 available height, no toolbar reserve.
		// Inline: 900 - 44 toolbar - 2*16 pad = 824.
		const overlay = computeZoomLayout(700, 900);
		const inline = computeLayout(700, 900);

		expect(overlay.pageHeight).toBe(836);
		expect(inline.pageHeight).toBe(824);
		expect(overlay.pageWidth).toBe(Math.floor(836 / DEFAULT_PAGE_RATIO));
	});

	it("agrees with the inline reader on the spread once both are past threshold", () => {
		for (const w of [900, 1200, 1600, 1920]) {
			expect(computeZoomLayout(w, 1200).isTwoPage).toBe(
				computeLayout(w, 1200).isTwoPage,
			);
		}
	});
});

describe("INLINE_ZOOM_STEPS", () => {
	it("starts at 1 and increases monotonically", () => {
		expect(INLINE_ZOOM_STEPS[0]).toBe(1);
		for (let i = 1; i < INLINE_ZOOM_STEPS.length; i++) {
			expect(INLINE_ZOOM_STEPS[i]!).toBeGreaterThan(INLINE_ZOOM_STEPS[i - 1]!);
		}
	});
});
