// Device-pixel width targets for the rasterised page canvas.
export const PORTRAIT_TARGET_PX = 1500;
export const LANDSCAPE_TARGET_PX = 2600;
export const MOBILE_PORTRAIT_TARGET_PX = 800;
export const MOBILE_LANDSCAPE_TARGET_PX = 1200;
export const MAX_RENDER_SCALE = 3;
export const MAX_PIXEL_WIDTH = 3000;

// Hi-res re-rasterisation for the zoom overlay does not use a fixed pixel
// target. The render scale is computed as
//   scale = baseScale x currentZoomFactor x devicePixelRatio
// where baseScale makes the PDF's CSS width match the on-screen width (1 device
// px = 1 CSS px at the natural fit). That guarantees enough device pixels for
// whatever zoom the user is at, capped here so a large PDF cannot OOM the tab.
export const MAX_HI_RES_RENDER_SCALE = 5;
export const MAX_HI_RES_PIXEL_WIDTH = 4000;
export const MOBILE_BREAKPOINT = 768;
export const DEFAULT_PAGE_RATIO = 1.41;
export const INITIAL_EAGER_PAGES = 4;
export const MOBILE_INITIAL_EAGER = 2;
export const MOBILE_RENDER_WINDOW = 8;

// ponytail: desktop holds a wider window than mobile (radius 6, 3 spreads per
// side). Increase this only if users prefer memory growth over brief re-renders.
export const DESKTOP_RENDER_WINDOW = 12;

export const INLINE_ZOOM_STEPS = [1, 1.25, 1.5, 1.75, 2] as const;

const LANDSCAPE_RATIO_THRESHOLD = 1;

/**
 * Per-variant geometry. The inline reader sits above a docked toolbar with side
 * chevrons; the zoom overlay floats its toolbar and needs a larger minimum page
 * before it will spread. Everything else about the fit is identical, so both go
 * through {@link fitPages}.
 */
interface LayoutVariant {
	/** Horizontal padding on each side of the book. */
	padX: number;
	/** Vertical padding on each side of the book. */
	padY: number;
	/** Minimum per-page width required to allow a two-page spread. */
	minTwoPagePageW: number;
	/** Minimum per-page height required to allow a two-page spread. */
	minTwoPagePageH: number;
	/** Height reserved for a docked toolbar. */
	toolbarHeight: number;
	/** Page size used before the container has been measured. */
	fallback: { pageWidth: number; pageHeight: number };
}

const INLINE_VARIANT: LayoutVariant = {
	padX: 56,
	padY: 16,
	minTwoPagePageW: 340,
	minTwoPagePageH: 360,
	toolbarHeight: 45,
	fallback: { pageWidth: 360, pageHeight: 508 },
};

const ZOOM_VARIANT: LayoutVariant = {
	padX: 32,
	padY: 32,
	minTwoPagePageW: 400,
	minTwoPagePageH: 400,
	toolbarHeight: 0,
	fallback: { pageWidth: 480, pageHeight: 677 },
};

export function scheduleIdle(fn: () => void) {
	if (
		typeof window !== "undefined" &&
		typeof window.requestIdleCallback === "function"
	) {
		window.requestIdleCallback(() => fn(), { timeout: 120 });
	} else {
		window.setTimeout(fn, 16);
	}
}

export function nextFrame(): Promise<void> {
	return new Promise((resolve) => {
		if (
			typeof window !== "undefined" &&
			typeof window.requestAnimationFrame === "function"
		) {
			window.requestAnimationFrame(() => resolve());
		} else {
			window.setTimeout(resolve, 16);
		}
	});
}

interface Layout {
	isTwoPage: boolean;
	pageWidth: number;
	pageHeight: number;
}

interface FitCountOptions {
	count: 1 | 2;
	availW: number;
	availH: number;
	pageAspectRatio: number;
	gap?: number;
}

function fitCount({
	count,
	availW,
	availH,
	pageAspectRatio,
	gap = 0,
}: FitCountOptions): { pageWidth: number; pageHeight: number } {
	const slotW = Math.max(1, Math.floor((availW - gap) / count));
	const hFromW = Math.floor(slotW * pageAspectRatio);
	if (hFromW <= availH) {
		return { pageWidth: slotW, pageHeight: Math.max(1, hFromW) };
	}
	return {
		pageWidth: Math.max(1, Math.floor(availH / pageAspectRatio)),
		pageHeight: availH,
	};
}

function fitPages(
	variant: LayoutVariant,
	containerW: number,
	containerH: number,
	pageAspectRatio: number,
): Layout {
	if (!containerW || !containerH) {
		return { isTwoPage: false, ...variant.fallback };
	}

	const rawH = Math.max(1, containerH - variant.toolbarHeight);
	const availW = Math.max(
		1,
		containerW - variant.padX * 2 > 0 ? containerW - variant.padX * 2 : containerW,
	);
	const availH = Math.max(
		1,
		rawH - variant.padY * 2 > 0 ? rawH - variant.padY * 2 : rawH,
	);

	// Landscape pages (width > height) have ratio < 1. Force single-page mode so
	// a landscape image fills the available width instead of being letterboxed
	// into a portrait two-page slot (which looked like 4 tiny pages).
	const isLandscape = pageAspectRatio < LANDSCAPE_RATIO_THRESHOLD;
	if (!isLandscape) {
		const two = fitCount({ count: 2, availW, availH, pageAspectRatio });
		if (
			two.pageWidth >= variant.minTwoPagePageW &&
			two.pageHeight >= variant.minTwoPagePageH
		) {
			return { isTwoPage: true, ...two };
		}
	}

	return {
		isTwoPage: false,
		...fitCount({ count: 1, availW, availH, pageAspectRatio }),
	};
}

/** Page geometry for the inline reader, which sits above a docked toolbar. */
export function computeLayout(
	containerW: number,
	containerH: number,
	pageAspectRatio: number = DEFAULT_PAGE_RATIO,
): Layout {
	return fitPages(INLINE_VARIANT, containerW, containerH, pageAspectRatio);
}

/** Reading fit mode for the inline desktop/landscape reader. */
export type FitMode = "page" | "width";

/** Single-page fit-width geometry for vertical-scroll reading on short landscape screens. */
export function computeFitWidthLayout(
	containerW: number,
	pageAspectRatio: number = DEFAULT_PAGE_RATIO,
): Layout {
	if (!containerW) {
		return { isTwoPage: false, ...INLINE_VARIANT.fallback };
	}
	const availW = Math.max(
		1,
		containerW - INLINE_VARIANT.padX * 2 > 0
			? containerW - INLINE_VARIANT.padX * 2
			: containerW,
	);
	return {
		isTwoPage: false,
		pageWidth: availW,
		pageHeight: Math.max(1, Math.floor(availW * pageAspectRatio)),
	};
}

/** Page geometry for the fullscreen zoom overlay, whose toolbar floats. */
export function computeZoomLayout(
	containerW: number,
	containerH: number,
	pageAspectRatio: number = DEFAULT_PAGE_RATIO,
): Layout {
	return fitPages(ZOOM_VARIANT, containerW, containerH, pageAspectRatio);
}
