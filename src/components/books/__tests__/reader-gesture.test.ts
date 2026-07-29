import { describe, expect, it } from "vitest";
import {
	clampScale,
	pinchDistance,
	midpoint,
	clampPan,
	clampPanToSelf,
	focalTranslate,
	nextDoubleTapScale,
	adjustPanForScale,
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
