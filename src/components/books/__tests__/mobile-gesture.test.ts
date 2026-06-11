import { describe, expect, it } from "vitest";
import {
	clampScale,
	pinchDistance,
	midpoint,
	clampPan,
	nextDoubleTapScale,
	adjustPanForScale,
	MIN_SCALE,
	MAX_SCALE,
	DOUBLE_TAP_SCALE,
} from "../mobile-gesture";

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
