/**
 * Spread arithmetic shared by the inline reader and the zoom overlay.
 *
 * With showCover: false, page-flip groups pages into pairs ([0,1], [2,3], ...),
 * and leaves the last page alone on odd-page books ([8,8] for 9 pages). Stepping
 * by 1 would land back on the current spread and silently no-op, so every label,
 * visibility lookup, boundary check, and navigation step goes through `spreadRange`.
 */
export function spreadStep(isTwoPage: boolean): number {
	return isTwoPage ? 2 : 1;
}

/** Inclusive 0-indexed [start, end] range for the active spread, or null when empty. */
export function spreadRange(
	currentPage: number,
	numPages: number,
	isTwoPage: boolean,
): [number, number] | null {
	if (numPages <= 0) return null;
	const clamped = Math.max(0, Math.min(numPages - 1, currentPage));
	if (!isTwoPage) return [clamped, clamped];
	const start = clamped - (clamped % 2);
	return [start, Math.min(start + 1, numPages - 1)];
}

/** True when there is no further spread to advance to. */
export function isAtEnd(
	currentPage: number,
	numPages: number,
	isTwoPage: boolean,
): boolean {
	const range = spreadRange(currentPage, numPages, isTwoPage);
	return !range || range[1] >= numPages - 1;
}

/** True when there is no earlier spread to go back to. */
export function isAtStart(currentPage: number, isTwoPage = false): boolean {
	if (currentPage <= 0) return true;
	const range = spreadRange(currentPage, currentPage + 1, isTwoPage);
	return !range || range[0] <= 0;
}

/** Target 0-indexed page for stepping back one spread. */
export function prevSpreadPage(
	currentPage: number,
	numPages: number,
	isTwoPage: boolean,
): number {
	const range = spreadRange(currentPage, numPages, isTwoPage);
	if (!range) return 0;
	return Math.max(0, range[0] - spreadStep(isTwoPage));
}

/** Target 0-indexed page for stepping forward one spread. */
export function nextSpreadPage(
	currentPage: number,
	numPages: number,
	isTwoPage: boolean,
): number {
	const range = spreadRange(currentPage, numPages, isTwoPage);
	if (!range) return 0;
	return Math.min(numPages - 1, range[0] + spreadStep(isTwoPage));
}

/**
 * Toolbar page counter matching what page-flip renders with showCover: false.
 * Single pages read "3 / 40"; two-page pairs read "1–2 / 40" or "3–4 / 40".
 */
export function pageLabel(
	currentPage: number,
	numPages: number,
	isTwoPage: boolean,
): string {
	const range = spreadRange(currentPage, numPages, isTwoPage);
	if (!range) return "—";
	const [start, end] = range;
	if (start === end) return `${start + 1} / ${numPages}`;
	return `${start + 1}\u2013${end + 1} / ${numPages}`;
}

/** Pages visible right now, 1-indexed, for hi-res requests. */
export function visiblePages(
	currentPage: number,
	numPages: number,
	isTwoPage: boolean,
): number[] {
	const range = spreadRange(currentPage, numPages, isTwoPage);
	if (!range) return [];
	const [start, end] = range;
	return start === end ? [start + 1] : [start + 1, end + 1];
}

/** Total width the book occupies: two page slots when spread, one otherwise. */
export function bookFootprintWidth(
	pageWidth: number,
	isTwoPage: boolean,
): number {
	return pageWidth * spreadStep(isTwoPage);
}

interface FlipbookConfigOptions {
	pageWidth: number;
	pageHeight: number;
	/**
	 * The overlay owns all pointer handling (pan, pinch, swipe-flip), so
	 * page-flip's built-in handlers must stay off to avoid conflicts. The inline
	 * reader only disables them while inline-zoomed, so corner-drag flipping
	 * keeps working at 1x.
	 */
	useMouseEvents: boolean;
	showPageCorners: boolean;
	mobileScrollSupport: boolean;
	maxWidth: number;
	maxHeight: number;
	isTwoPage?: boolean;
	reducedMotion?: boolean;
}

/**
 * The HTMLFlipBook props both views agree on. Extracted because the two configs
 * were byte-identical apart from five values, and the invariants below are
 * hard-won:
 *
 * - `maxShadowOpacity: 0.18` because the default 1.0 shows a black blink at 0.5.
 * - `renderOnlyPageLengthChange` as a safety net against mid-flip remounts.
 * - `startPage` (not `initialPage`) so a forced remount keeps its position.
 * - `size: "fixed"` + `autoSize: false` because the parent computes geometry.
 *
 * The caller still supplies `key={`${pageWidth}x${pageHeight}x${isTwoPage ? 2 : 1}`}`,
 * `ref`, the event handlers, and the children. Those cannot travel in a props object.
 */
export function flipbookConfig({
	pageWidth,
	pageHeight,
	useMouseEvents,
	showPageCorners,
	mobileScrollSupport,
	maxWidth,
	maxHeight,
	isTwoPage = false,
	reducedMotion = false,
}: FlipbookConfigOptions) {
	return {
		width: pageWidth,
		height: pageHeight,
		size: "fixed" as const,
		minWidth: 200,
		maxWidth,
		minHeight: 280,
		maxHeight,
		drawShadow: true,
		maxShadowOpacity: 0.18,
		flippingTime: reducedMotion ? 1 : 500,
		usePortrait: !isTwoPage,
		startZIndex: 0,
		autoSize: false,
		useMouseEvents,
		swipeDistance: 30,
		showPageCorners: reducedMotion ? false : showPageCorners,
		disableFlipByClick: true,
		clickEventForward: false,
		mobileScrollSupport,
		renderOnlyPageLengthChange: true,
		className: "",
		style: {},
	};
}
