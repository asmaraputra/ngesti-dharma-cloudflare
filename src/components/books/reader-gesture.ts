export interface Point {
	x: number;
	y: number;
}
export interface Size {
	width: number;
	height: number;
}

export interface ResizePanInput {
	pan: Point;
	scale: number;
	prevViewport: Size;
	prevContent: Size;
	nextViewport: Size;
	nextContent: Size;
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
 * Same clamp as {@link clampPan}, for the zoom overlay where the content box and
 * the viewport are the same rectangle (the book fills the stage). Reduces to
 * half the overflow: content * (scale - 1) / 2. Pinned to the origin at 1x.
 */
export function clampPanToSelf(
	tx: number,
	ty: number,
	scale: number,
	contentW: number,
	contentH: number,
): [number, number] {
	if (scale <= 1) return [0, 0];
	const { x, y } = clampPan(
		{ x: tx, y: ty },
		scale,
		{ width: contentW, height: contentH },
		{ width: contentW, height: contentH },
	);
	return [x, y];
}

/**
 * Tuple form of {@link adjustPanForScale} for callers that track tx/ty as
 * separate numbers rather than a Point.
 */
export function focalTranslate(
	fx: number,
	fy: number,
	tx0: number,
	ty0: number,
	s0: number,
	s1: number,
): [number, number] {
	const { x, y } = adjustPanForScale({ x: tx0, y: ty0 }, { x: fx, y: fy }, s0, s1);
	return [x, y];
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

/**
 * Preserve the content point anchored at the viewport top-left corner when the
 * viewport or content box resizes while zoomed, clamping within the new bounds.
 */
export function adjustPanForResize({
	pan,
	scale,
	prevViewport,
	prevContent,
	nextViewport,
	nextContent,
}: ResizePanInput): Point {
	if (scale <= MIN_SCALE) return { x: 0, y: 0 };
	if (
		prevViewport.width <= 0 ||
		prevViewport.height <= 0 ||
		prevContent.width <= 0 ||
		prevContent.height <= 0
	) {
		return clampPan(pan, scale, nextViewport, nextContent);
	}
	const raw: Point = {
		x:
			-nextViewport.width / 2 +
			(prevViewport.width / 2 + pan.x) *
				(nextContent.width / prevContent.width),
		y:
			-nextViewport.height / 2 +
			(prevViewport.height / 2 + pan.y) *
				(nextContent.height / prevContent.height),
	};
	return clampPan(raw, scale, nextViewport, nextContent);
}
