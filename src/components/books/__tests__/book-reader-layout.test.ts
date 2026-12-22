import { describe, expect, it } from "vitest";
import {
	computeFitWidthLayout,
	computeLayout,
	computeZoomLayout,
	DEFAULT_PAGE_RATIO,
	DESKTOP_RENDER_WINDOW,
	INLINE_ZOOM_STEPS,
} from "../book-reader-layout";

const INLINE_PAD_X = 56;
const INLINE_PAD_Y = 16;
const INLINE_TOOLBAR = 45;
const ZOOM_PAD_X = 32;
const ZOOM_PAD_Y = 32;

function expectedAvail(
	containerW: number,
	containerH: number,
	padX: number,
	padY: number,
	toolbarH: number,
) {
	const rawH = Math.max(1, containerH - toolbarH);
	return {
		availW: Math.max(1, containerW - padX * 2 > 0 ? containerW - padX * 2 : containerW),
		availH: Math.max(1, rawH - padY * 2 > 0 ? rawH - padY * 2 : rawH),
	};
}

/**
 * computeLayout decides the two-page spread, and the spread decides the
 * navigation step. Getting it wrong is what broke the Next button on landscape
 * PDFs and clipped short viewports, so both axes and spread rules are pinned.
 */
describe("computeLayout", () => {
	it("falls back to a portrait page when the container lacks width or height", () => {
		expect(computeLayout(0, 800)).toEqual({
			isTwoPage: false,
			pageWidth: 360,
			pageHeight: 508,
		});
		expect(computeLayout(1280, 0)).toEqual({
			isTwoPage: false,
			pageWidth: 360,
			pageHeight: 508,
		});
	});

	it("stays single-page below the two-page per-page width threshold", () => {
		// 790 - 2*56 padX = 678 available -> 339 per page, under 340.
		expect(computeLayout(790, 1200).isTwoPage).toBe(false);
	});

	it("switches to a spread once per-page width and height reach thresholds", () => {
		// 792 - 112 = 680 -> 340x479 per page, meeting 340x360.
		expect(computeLayout(792, 1200).isTwoPage).toBe(true);
		expect(computeLayout(1400, 1200).isTwoPage).toBe(true);
	});

	it("never spreads a landscape page, however wide the container", () => {
		// Landscape PDF: ratio below 1. This is the case that broke flipNext.
		expect(computeLayout(1920, 1080, 0.7).isTwoPage).toBe(false);
		expect(computeLayout(3000, 2000, 0.5).isTwoPage).toBe(false);
	});

	it("treats a square page as portrait, so it still spreads when space allows", () => {
		expect(computeLayout(1400, 1200, 1).isTwoPage).toBe(true);
	});

	it("derives height from width when height is not the constraint", () => {
		const { pageWidth, pageHeight } = computeLayout(1400, 2000);
		// Spread: half of (1400 - 112) = 644, height = floor(644 * 1.41).
		expect(pageWidth).toBe(644);
		expect(pageHeight).toBe(Math.floor(644 * DEFAULT_PAGE_RATIO));
	});

	it("derives width from height when the container is short", () => {
		// 500 - 45 toolbar - 2*16 padY = 423 available height; width = 300 (< 340 -> single-page).
		const { isTwoPage, pageWidth, pageHeight } = computeLayout(1400, 500);
		expect(isTwoPage).toBe(false);
		expect(pageHeight).toBe(423);
		expect(pageWidth).toBe(Math.floor(423 / DEFAULT_PAGE_RATIO));
	});

	it("never exceeds available height on very short containers", () => {
		// 300 - 45 toolbar - 2*16 padY = 223 available height.
		const layout = computeLayout(1400, 300);
		expect(layout.isTwoPage).toBe(false);
		expect(layout.pageHeight).toBeLessThanOrEqual(223);
		expect(layout.pageHeight).toBe(223);
		expect(layout.pageWidth).toBe(Math.floor(223 / DEFAULT_PAGE_RATIO));
	});

	it("fits common mobile-landscape and desktop viewports inside both axes", () => {
		for (const [w, h, ratio, expectTwoPage] of [
			[767, 390, DEFAULT_PAGE_RATIO, false],
			[768, 390, DEFAULT_PAGE_RATIO, false],
			[800, 360, DEFAULT_PAGE_RATIO, false],
			[844, 390, DEFAULT_PAGE_RATIO, false],
			[1024, 768, DEFAULT_PAGE_RATIO, true],
			[1280, 720, DEFAULT_PAGE_RATIO, true],
			[1440, 900, DEFAULT_PAGE_RATIO, true],
			[1920, 1080, 0.7, false],
			[1400, 1200, 1, true],
			[400, 900, DEFAULT_PAGE_RATIO, false],
			[100, 120, DEFAULT_PAGE_RATIO, false],
		] as const) {
			const { isTwoPage, pageWidth, pageHeight } = computeLayout(w, h, ratio);
			const { availW, availH } = expectedAvail(
				w,
				h,
				INLINE_PAD_X,
				INLINE_PAD_Y,
				INLINE_TOOLBAR,
			);
			expect(isTwoPage).toBe(expectTwoPage);
			expect(pageWidth).toBeGreaterThan(0);
			expect(pageHeight).toBeGreaterThan(0);
			expect(pageWidth * (isTwoPage ? 2 : 1)).toBeLessThanOrEqual(availW);
			expect(pageHeight).toBeLessThanOrEqual(availH);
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
		expect(computeZoomLayout(1280, 0)).toEqual({
			isTwoPage: false,
			pageWidth: 480,
			pageHeight: 677,
		});
	});

	it("needs more width than the inline reader before it spreads", () => {
		// 860 - 2*32 pad = 796 -> 398 per page, under overlay's 400 threshold.
		// Inline: 860 - 2*56 padX = 748 -> 374 per page, over inline's 340 threshold.
		expect(computeZoomLayout(860, 1200).isTwoPage).toBe(false);
		expect(computeLayout(860, 1200).isTwoPage).toBe(true);

		expect(computeZoomLayout(864, 1200).isTwoPage).toBe(true);
	});

	it("fits short zoom overlay viewports without exceeding available height", () => {
		for (const [w, h] of [
			[844, 390],
			[844, 346],
			[800, 316],
		] as const) {
			const layout = computeZoomLayout(w, h);
			const { availW, availH } = expectedAvail(w, h, ZOOM_PAD_X, ZOOM_PAD_Y, 0);
			expect(layout.isTwoPage).toBe(false);
			expect(layout.pageWidth).toBeLessThanOrEqual(availW);
			expect(layout.pageHeight).toBeLessThanOrEqual(availH);
		}
	});

	it("never spreads a landscape page, matching the inline reader", () => {
		expect(computeZoomLayout(1920, 1080, 0.7).isTwoPage).toBe(false);
	});

	it("reserves no toolbar height, so it fills more of a short container", () => {
		// Overlay: 900 - 2*32 padY = 836 available height, no toolbar reserve.
		// Inline: 900 - 45 toolbar - 2*16 padY = 823.
		const overlay = computeZoomLayout(700, 900);
		const inline = computeLayout(700, 900);

		expect(overlay.pageHeight).toBe(836);
		expect(inline.pageHeight).toBe(823);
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

describe("computeFitWidthLayout", () => {
	it("falls back when container width is zero", () => {
		expect(computeFitWidthLayout(0)).toEqual({
			isTwoPage: false,
			pageWidth: 360,
			pageHeight: 508,
		});
	});

	it("fills available horizontal width as a single scrollable page", () => {
		// 800 - 2*56 padX = 688 px wide, portrait height = floor(688 * 1.41) = 970 px.
		expect(computeFitWidthLayout(800)).toEqual({
			isTwoPage: false,
			pageWidth: 688,
			pageHeight: Math.floor(688 * DEFAULT_PAGE_RATIO),
		});
		// Landscape PDF keeps single-page fit-width.
		expect(computeFitWidthLayout(1920, 0.7)).toEqual({
			isTwoPage: false,
			pageWidth: 1808,
			pageHeight: Math.floor(1808 * 0.7),
		});
	});
});

describe("DESKTOP_RENDER_WINDOW", () => {
	it("bounds desktop render caching to radius 6 (12 total window)", () => {
		expect(DESKTOP_RENDER_WINDOW).toBe(12);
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
