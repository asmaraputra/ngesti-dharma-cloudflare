// Device-pixel width targets for the rasterised page canvas.
export const PORTRAIT_TARGET_PX = 1500;
export const LANDSCAPE_TARGET_PX = 2600;
export const MOBILE_PORTRAIT_TARGET_PX = 800;
export const MOBILE_LANDSCAPE_TARGET_PX = 1200;
export const MAX_RENDER_SCALE = 3;
export const MAX_PIXEL_WIDTH = 3000;
export const MOBILE_BREAKPOINT = 768;
export const DEFAULT_PAGE_RATIO = 1.41;
export const INITIAL_EAGER_PAGES = 4;
export const MOBILE_INITIAL_EAGER = 2;
export const MOBILE_RENDER_WINDOW = 8;

// ponytail: desktop holds a wider window than mobile. Increase this only if
// users prefer memory growth over the brief re-render after long jumps.
export const DESKTOP_RENDER_WINDOW = 60;

export const INLINE_ZOOM_STEPS = [1, 1.25, 1.5, 1.75, 2] as const;

const MIN_TWO_PAGE_WIDTH = 680;
const LANDSCAPE_RATIO_THRESHOLD = 1;
const BOOK_PAD = 16;
const BOTTOM_TOOLBAR_HEIGHT = 44;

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

export function computeLayout(
	containerW: number,
	containerH: number,
	pageAspectRatio: number = DEFAULT_PAGE_RATIO,
): Layout {
	if (!containerW) return { isTwoPage: false, pageWidth: 360, pageHeight: 508 };
	const availW = Math.max(300, containerW - BOOK_PAD * 2);
	const availH = Math.max(
		400,
		containerH - BOTTOM_TOOLBAR_HEIGHT - BOOK_PAD * 2,
	);
	const isLandscape = pageAspectRatio < LANDSCAPE_RATIO_THRESHOLD;
	const isTwoPage = !isLandscape && availW >= MIN_TWO_PAGE_WIDTH;

	if (isTwoPage) {
		const halfW = Math.floor(availW / 2);
		const hFromW = Math.floor(halfW * pageAspectRatio);
		if (hFromW <= availH) {
			return { isTwoPage, pageWidth: halfW, pageHeight: hFromW };
		}
		return {
			isTwoPage,
			pageWidth: Math.floor(availH / pageAspectRatio),
			pageHeight: availH,
		};
	}

	const hFromW = Math.floor(availW * pageAspectRatio);
	if (hFromW <= availH) {
		return { isTwoPage, pageWidth: availW, pageHeight: hFromW };
	}
	return {
		isTwoPage,
		pageWidth: Math.floor(availH / pageAspectRatio),
		pageHeight: availH,
	};
}
