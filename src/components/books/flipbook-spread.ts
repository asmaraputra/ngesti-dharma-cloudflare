/**
 * Spread arithmetic shared by the inline reader and the zoom overlay.
 *
 * In two-page mode page-flip groups pages into spreads ([0,1], [2,3], ...), so
 * pages N and N+1 live on the SAME spread. Stepping by 1 would land back on the
 * current spread and silently no-op, which is the bug that once broke the Next
 * button on two-page books. Every navigation and boundary check therefore goes
 * through `spreadStep`.
 */
export function spreadStep(isTwoPage: boolean): number {
	return isTwoPage ? 2 : 1;
}

/** True when there is no further spread to advance to. */
export function isAtEnd(
	currentPage: number,
	numPages: number,
	isTwoPage: boolean,
): boolean {
	return currentPage >= numPages - spreadStep(isTwoPage);
}

/** True when there is no earlier spread to go back to. */
export function isAtStart(currentPage: number): boolean {
	return currentPage <= 0;
}

/**
 * Toolbar page counter. Single-page mode reads "3 / 40"; a spread reads
 * "3-4 / 40", except at the covers, which stand alone.
 */
export function pageLabel(
	currentPage: number,
	numPages: number,
	isTwoPage: boolean,
): string {
	if (numPages === 0) return "—";
	if (!isTwoPage) return `${currentPage + 1} / ${numPages}`;
	if (currentPage === 0 || currentPage === numPages - 1) {
		return `${currentPage + 1} / ${numPages}`;
	}
	return `${currentPage + 1}–${Math.min(currentPage + 2, numPages)} / ${numPages}`;
}

/** Pages visible right now, 1-indexed, for hi-res requests. */
export function visiblePages(
	currentPage: number,
	numPages: number,
	isTwoPage: boolean,
): number[] {
	const pages = isTwoPage
		? [currentPage + 1, currentPage + 2]
		: [currentPage + 1];
	return pages.filter((page) => page >= 1 && page <= numPages);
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
 * The caller still supplies `key={`${pageWidth}x${pageHeight}`}`, `ref`, the
 * event handlers, and the children. Those cannot travel in a props object.
 */
export function flipbookConfig({
	pageWidth,
	pageHeight,
	useMouseEvents,
	showPageCorners,
	mobileScrollSupport,
	maxWidth,
	maxHeight,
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
		flippingTime: 500,
		usePortrait: true,
		startZIndex: 0,
		autoSize: false,
		useMouseEvents,
		swipeDistance: 30,
		showPageCorners,
		disableFlipByClick: true,
		clickEventForward: false,
		mobileScrollSupport,
		renderOnlyPageLengthChange: true,
		className: "",
		style: {},
	};
}
