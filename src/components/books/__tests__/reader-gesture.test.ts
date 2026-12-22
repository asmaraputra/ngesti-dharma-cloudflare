import { describe, expect, it } from "vitest";
import { INLINE_ZOOM_STEPS } from "../book-reader-layout";
import { bookFootprintWidth } from "../flipbook-spread";
import {
	clampScale,
	pinchDistance,
	midpoint,
	clampPan,
	clampPanToSelf,
	focalTranslate,
	nextDoubleTapScale,
	adjustPanForScale,
	adjustPanForResize,
	MIN_SCALE,
	MAX_SCALE,
	DOUBLE_TAP_SCALE,
} from "../reader-gesture";

describe("clampScale", () => {
	it("clamps below min to MIN_SCALE", () => {
		expect(clampScale(0.3)).toBe(MIN_SCALE);
	});
	it("clamps above max to MAX_SCALE", () => {
		expect(clampScale(9)).toBe(MAX_SCALE);
	});
	it("passes through an in-range value", () => {
		expect(clampScale(2)).toBe(2);
	});
});

describe("pinchDistance", () => {
	it("computes euclidean distance", () => {
		expect(pinchDistance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
	});
});

describe("midpoint", () => {
	it("averages two points", () => {
		expect(midpoint({ x: 0, y: 0 }, { x: 4, y: 10 })).toEqual({ x: 2, y: 5 });
	});
});

describe("clampPan", () => {
	it("returns zero pan at scale 1 (no overflow)", () => {
		const out = clampPan(
			{ x: 50, y: 50 },
			1,
			{ width: 400, height: 600 },
			{ width: 400, height: 600 },
		);
		expect(out).toEqual({ x: 0, y: 0 });
	});
	it("clamps pan to half the overflow when scaled", () => {
		// content 400*2=800 wide, viewport 400 → overflow 400 → max pan 200
		const out = clampPan(
			{ x: 999, y: -999 },
			2,
			{ width: 400, height: 600 },
			{ width: 400, height: 600 },
		);
		expect(out).toEqual({ x: 200, y: -300 });
	});
});

describe("nextDoubleTapScale", () => {
	it("zooms in from 1x to DOUBLE_TAP_SCALE", () => {
		expect(nextDoubleTapScale(1)).toBe(DOUBLE_TAP_SCALE);
	});
	it("resets to 1x when already zoomed", () => {
		expect(nextDoubleTapScale(2.5)).toBe(1);
		expect(nextDoubleTapScale(1.2)).toBe(1);
	});
});

describe("adjustPanForScale", () => {
	it("keeps pan at zero when focal point is the center", () => {
		const out = adjustPanForScale({ x: 0, y: 0 }, { x: 0, y: 0 }, 1, 2);
		expect(out).toEqual({ x: 0, y: 0 });
	});
	it("shifts pan so the focal point stays put", () => {
		// fx=100, pan=0, old=1, new=2 → newPan = 100 - (100-0)*2 = -100
		const out = adjustPanForScale({ x: 0, y: 0 }, { x: 100, y: 50 }, 1, 2);
		expect(out).toEqual({ x: -100, y: -50 });
	});
});

/**
 * The zoom overlay tracks tx/ty as separate numbers, so it uses the tuple
 * wrappers. These pin the wrappers to the Point-based originals: the overlay
 * used to carry its own copies of this maths, which could drift silently.
 */
describe("clampPanToSelf", () => {
	it("pins to the origin at or below 1x", () => {
		expect(clampPanToSelf(50, 50, 1, 800, 600)).toEqual([0, 0]);
		expect(clampPanToSelf(50, 50, 0.5, 800, 600)).toEqual([0, 0]);
	});

	it("allows half the overflow on each axis", () => {
		// scale 2 on an 800x600 box: max offset = 800*(2-1)/2 = 400, 600/2 = 300.
		expect(clampPanToSelf(9999, 9999, 2, 800, 600)).toEqual([400, 300]);
		expect(clampPanToSelf(-9999, -9999, 2, 800, 600)).toEqual([-400, -300]);
	});

	it("leaves an in-range offset untouched", () => {
		expect(clampPanToSelf(120, -80, 2, 800, 600)).toEqual([120, -80]);
	});

	it("matches clampPan when viewport equals content", () => {
		const asPoint = clampPan(
			{ x: 500, y: 400 },
			2,
			{ width: 800, height: 600 },
			{ width: 800, height: 600 },
		);
		expect(clampPanToSelf(500, 400, 2, 800, 600)).toEqual([
			asPoint.x,
			asPoint.y,
		]);
	});

	// Inline drag-pan di FlipbookNormalView dulu mengeja rumus overhang ini
	// sendiri, terpisah dari overlay zoom. Geometrinya sama (buku adalah
	// viewport-nya sendiri), jadi rumusnya harus sama juga. Kasus di bawah
	// menahan agar salah satu sisi tidak menyimpang lagi.
	it("pins pan to the origin at every inline zoom step of 1x", () => {
		const footprint = bookFootprintWidth(420, true);
		expect(INLINE_ZOOM_STEPS[0]).toBe(1);
		expect(clampPanToSelf(250, 180, INLINE_ZOOM_STEPS[0], footprint, 594)).toEqual([
			0, 0,
		]);
	});

	it("grows the inline pan bound monotonically across the zoom steps", () => {
		const footprintW = bookFootprintWidth(420, true);
		const footprintH = 594;
		const bounds = INLINE_ZOOM_STEPS.map(
			(step) => clampPanToSelf(99999, 99999, step, footprintW, footprintH)[0],
		);

		expect(bounds[0]).toBe(0);
		for (let i = 1; i < bounds.length; i += 1) {
			expect(bounds[i]).toBeGreaterThan(bounds[i - 1]);
			// Separuh overhang: footprint * (step - 1) / 2.
			expect(bounds[i]).toBeCloseTo(
				(footprintW * (INLINE_ZOOM_STEPS[i] - 1)) / 2,
				10,
			);
		}
	});
});

describe("focalTranslate", () => {
	it("keeps the focal point stationary as scale doubles", () => {
		expect(focalTranslate(100, 50, 0, 0, 1, 2)).toEqual([-100, -50]);
	});

	it("is a no-op when scale does not change", () => {
		expect(focalTranslate(100, 50, 20, 10, 2, 2)).toEqual([20, 10]);
	});

	it("agrees with adjustPanForScale", () => {
		const asPoint = adjustPanForScale(
			{ x: 20, y: -10 },
			{ x: 140, y: 60 },
			1.5,
			2.5,
		);
		expect(focalTranslate(140, 60, 20, -10, 1.5, 2.5)).toEqual([
			asPoint.x,
			asPoint.y,
		]);
	});
});

describe("adjustPanForResize", () => {
	it("keeps top-aligned content pinned within 1px when viewport height shrinks (360x800 -> 360x730)", () => {
		const scale = 1.5;
		const content = { width: 360, height: 509 };
		const prevViewport = { width: 360, height: 659 };
		const nextViewport = { width: 360, height: 589 };
		const initialPan = { x: 0, y: (content.height * scale - prevViewport.height) / 2 };

		const nextPan = adjustPanForResize({
			pan: initialPan,
			scale,
			prevViewport,
			prevContent: content,
			nextViewport,
			nextContent: content,
		});

		const nextTopY = nextViewport.height / 2 + nextPan.y - (content.height * scale) / 2;
		expect(Math.abs(nextTopY)).toBeLessThanOrEqual(1);
		expect(nextPan.x).toBe(0);
	});

	it("preserves an interior reading point when viewport height changes", () => {
		const scale = 2;
		const content = { width: 360, height: 509 };
		const prevViewport = { width: 360, height: 659 };
		const nextViewport = { width: 360, height: 589 };
		const pan = { x: 40, y: 50 };

		const prevRelX = 0.5 - (prevViewport.width / 2 + pan.x) / (content.width * scale);
		const prevRelY = 0.5 - (prevViewport.height / 2 + pan.y) / (content.height * scale);

		const nextPan = adjustPanForResize({
			pan,
			scale,
			prevViewport,
			prevContent: content,
			nextViewport,
			nextContent: content,
		});

		const nextRelX = 0.5 - (nextViewport.width / 2 + nextPan.x) / (content.width * scale);
		const nextRelY = 0.5 - (nextViewport.height / 2 + nextPan.y) / (content.height * scale);
		expect(Math.abs((nextRelX - prevRelX) * content.width * scale)).toBeLessThanOrEqual(1);
		expect(Math.abs((nextRelY - prevRelY) * content.height * scale)).toBeLessThanOrEqual(1);
	});

	it("preserves reading point when content height shrinks", () => {
		const scale = 2;
		const prevViewport = { width: 1000, height: 700 };
		const prevContent = { width: 800, height: 600 };
		const nextViewport = { width: 1000, height: 560 };
		const nextContent = { width: 640, height: 480 };
		const pan = { x: 100, y: 100 };

		const prevRelY = 0.5 - (prevViewport.height / 2 + pan.y) / (prevContent.height * scale);
		const nextPan = adjustPanForResize({
			pan,
			scale,
			prevViewport,
			prevContent,
			nextViewport,
			nextContent,
		});
		const nextRelY = 0.5 - (nextViewport.height / 2 + nextPan.y) / (nextContent.height * scale);
		expect(nextRelY).toBeCloseTo(prevRelY, 6);
	});

	it("falls back to clampPan when any previous dimension is non-positive", () => {
		const pan = { x: 999, y: -999 };
		const nextViewport = { width: 400, height: 600 };
		const nextContent = { width: 400, height: 600 };
		const expected = clampPan(pan, 2, nextViewport, nextContent);

		expect(
			adjustPanForResize({
				pan,
				scale: 2,
				prevViewport: { width: 0, height: 600 },
				prevContent: { width: 400, height: 600 },
				nextViewport,
				nextContent,
			}),
		).toEqual(expected);

		expect(
			adjustPanForResize({
				pan,
				scale: 2,
				prevViewport: { width: 400, height: 600 },
				prevContent: { width: 400, height: 0 },
				nextViewport,
				nextContent,
			}),
		).toEqual(expected);
	});

	it("returns origin when scale is at or below MIN_SCALE", () => {
		expect(
			adjustPanForResize({
				pan: { x: 80, y: -40 },
				scale: MIN_SCALE,
				prevViewport: { width: 360, height: 659 },
				prevContent: { width: 360, height: 509 },
				nextViewport: { width: 360, height: 589 },
				nextContent: { width: 360, height: 509 },
			}),
		).toEqual({ x: 0, y: 0 });
	});
});
