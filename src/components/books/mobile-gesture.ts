export interface Point {
	x: number;
	y: number;
}
export interface Size {
	width: number;
	height: number;
}

export const MIN_SCALE = 1;
export const MAX_SCALE = 3;
export const DOUBLE_TAP_SCALE = 2.5;
// Tolerance for "is the image at its natural 1× size?" check. Zoom buttons
// step by 0.5 so a post-button-reset scale lands at exactly 1 — but any
// floating-point arithmetic that produces 1.0000000000000002 would flip the
// double-tap branch the wrong way without this tolerance.
const SCALE_EPSILON = 1e-6;

export function clampScale(scale: number): number {
	if (Number.isNaN(scale)) return MIN_SCALE;
	return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

export function pinchDistance(a: Point, b: Point): number {
	return Math.hypot(b.x - a.x, b.y - a.y);
}

export function midpoint(a: Point, b: Point): Point {
	return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * Clamp the pan offset (in CSS pixels, applied as translate before scale) so
 * the scaled content never reveals empty space past its edges. transform-origin
 * is center, so max offset on each axis is half the overflow.
 */
export function clampPan(
	pan: Point,
	scale: number,
	viewport: Size,
	content: Size,
): Point {
	const maxX = Math.max(0, (content.width * scale - viewport.width) / 2);
	const maxY = Math.max(0, (content.height * scale - viewport.height) / 2);
	return {
		x: Math.min(maxX, Math.max(-maxX, pan.x)),
		y: Math.min(maxY, Math.max(-maxY, pan.y)),
	};
}

export function nextDoubleTapScale(current: number): number {
	return current > MIN_SCALE + SCALE_EPSILON ? MIN_SCALE : DOUBLE_TAP_SCALE;
}

/**
 * Keep the content point under `focal` (relative to the element center)
 * stationary as scale changes from oldScale to newScale.
 * newPan = focal - (focal - pan) * (newScale / oldScale)
 */
export function adjustPanForScale(
	pan: Point,
	focal: Point,
	oldScale: number,
	newScale: number,
): Point {
	const ratio = newScale / oldScale;
	return {
		x: focal.x - (focal.x - pan.x) * ratio,
		y: focal.y - (focal.y - pan.y) * ratio,
	};
}
