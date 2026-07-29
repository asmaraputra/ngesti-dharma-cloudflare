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
// Re-render threshold: if the requested zoom factor differs from the cached
// factor by more than this delta, evict and re-render. 0.2 catches the toolbar
// steps (1, 1.5, 2, 2.5, 3) without firing on every pinch micro-delta.
export const ZOOM_CACHE_INVALIDATE_DELTA = 0.2;
export const MOBILE_BREAKPOINT = 768;
export const DEFAULT_PAGE_RATIO = 1.41;
export const INITIAL_EAGER_PAGES = 4;
export const MOBILE_INITIAL_EAGER = 2;
export const MOBILE_RENDER_WINDOW = 8;

// ponytail: desktop holds a wider window than mobile. Increase this only if
// users prefer memory growth over the brief re-render after long jumps.
export const DESKTOP_RENDER_WINDOW = 60;

export const INLINE_ZOOM_STEPS = [1, 1.25, 1.5, 1.75, 2] as const;

const LANDSCAPE_RATIO_THRESHOLD = 1;

/**
 * Per-variant geometry. The inline reader sits above a docked toolbar and packs
 * tighter; the zoom overlay floats its toolbar and needs a larger minimum page
 * before it will spread. Everything else about the fit is identical, so both go
 * through {@link fitPages}.
 */
interface LayoutVariant {
	/** Padding on each side of the book. */
	pad: number;
	/** Available width at which a portrait book switches to a two-page spread. */
	twoPageWidth: number;
	/** Floor for available width and height, so a tiny container still renders. */
	minAvailW: number;
	minAvailH: number;
	/** Height reserved for a docked toolbar. */
	toolbarHeight: number;
	/** Page size used before the container has been measured. */
	fallback: { pageWidth: number; pageHeight: number };
}

const INLINE_VARIANT: LayoutVariant = {
	pad: 16,
	twoPageWidth: 680,
	minAvailW: 300,
	minAvailH: 400,
	toolbarHeight: 44,
	fallback: { pageWidth: 360, pageHeight: 508 },
};

const ZOOM_VARIANT: LayoutVariant = {
	pad: 32,
	twoPageWidth: 800,
	minAvailW: 400,
	minAvailH: 500,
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

function fitPages(
	variant: LayoutVariant,
	containerW: number,
	containerH: number,
	pageAspectRatio: number,
): Layout {
	if (!containerW) return { isTwoPage: false, ...variant.fallback };

	const availW = Math.max(variant.minAvailW, containerW - variant.pad * 2);
	const availH = Math.max(
		variant.minAvailH,
		containerH - variant.toolbarHeight - variant.pad * 2,
	);

	// Landscape pages (width > height) have ratio < 1. Force single-page mode so
	// a landscape image fills the available width instead of being letterboxed
	// into a portrait two-page slot (which looked like 4 tiny pages).
	const isLandscape = pageAspectRatio < LANDSCAPE_RATIO_THRESHOLD;
	const isTwoPage = !isLandscape && availW >= variant.twoPageWidth;
	const slotW = isTwoPage ? Math.floor(availW / 2) : availW;

	const hFromW = Math.floor(slotW * pageAspectRatio);
	if (hFromW <= availH) {
		return { isTwoPage, pageWidth: slotW, pageHeight: hFromW };
	}
	return {
		isTwoPage,
		pageWidth: Math.floor(availH / pageAspectRatio),
		pageHeight: availH,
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

/** Page geometry for the fullscreen zoom overlay, whose toolbar floats. */
export function computeZoomLayout(
	containerW: number,
	containerH: number,
	pageAspectRatio: number = DEFAULT_PAGE_RATIO,
): Layout {
	return fitPages(ZOOM_VARIANT, containerW, containerH, pageAspectRatio);
}
