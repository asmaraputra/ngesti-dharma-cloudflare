import {
	startTransition,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	type ReactNode,
} from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import {
	FlipbookNormalView,
	type FlipBookHandle,
	type PageImageRegistry,
	type PageSrcSubscriber,
} from "./FlipbookNormalView";
import { FlipbookZoomView } from "./FlipbookZoomView";
import { MobilePageReader } from "./MobilePageReader";
import { cloneForPdfJs } from "./pdf-buffer";

interface CleanFlipbookReaderProps {
	pdfUrl: string;
	pdfData: ArrayBuffer | Uint8Array;
	title: string;
	initialPage?: number;
	onPageChange?: (page: number, totalPages: number) => void;
	extraToolbarSlot?: ReactNode;
}

// Device-pixel width targets for the rasterised page canvas.
//
// Landscape pages fill far more of the reader width than portrait pages
// (single-page mode + width-constrained layout) and also stretch under the
// inline / fullscreen zoom (up to 3×). A portrait page displayed at ~500 CSS
// px only needs ~1000–1100 device px to look crisp, but a landscape page
// displayed at ~1000–1200 CSS px needs ~2400+ device px on a Retina screen.
// The old fixed `RENDER_SCALE = 1.8` rasterised landscape pages at ~1516 px —
// upscaled at display time, so text blurred. We give landscape a larger pixel
// budget so the canvas is rendered at (not below) its on-screen resolution.
const PORTRAIT_TARGET_PX = 1500;
const LANDSCAPE_TARGET_PX = 2600;
// Mobile-adaptive targets: phone screens max ~430 CSS px, so 800 device px
// is plenty for retina (2×). Saves ~50% JPEG size vs desktop targets.
const MOBILE_PORTRAIT_TARGET_PX = 800;
const MOBILE_LANDSCAPE_TARGET_PX = 1200;
// Hi-res re-rasterisation no longer uses a fixed pixel target. We compute
// the render scale dynamically as
//   scale = baseScale × currentZoomFactor × devicePixelRatio
// where baseScale is the ratio needed to make the PDF's CSS width match
// the on-screen width (i.e. 1 device px = 1 CSS px at the natural fit).
// This guarantees the canvas always has enough device pixels for whatever
// zoom level the user is at — capped by MAX_HI_RES_RENDER_SCALE — so text
// never has to be CSS-upscaled from a sub-resolution bitmap.
const MAX_HI_RES_RENDER_SCALE = 5;
const MAX_HI_RES_PIXEL_WIDTH = 4000;
// Existing memory guards for the normal-view (low-res) render loop are kept.
const MAX_RENDER_SCALE = 3;
const MAX_PIXEL_WIDTH = 3000;
// Re-render threshold: if the requested zoom factor differs from the last
// cached factor by more than this delta, evict the cache and re-render.
// 0.2 catches the toolbar zoom steps (1 → 1.5 → 2 → 2.5 → 3) without
// firing on every pinch micro-delta.
const ZOOM_CACHE_INVALIDATE_DELTA = 0.2;
const MIN_TWO_PAGE_WIDTH = 680;
// Below this viewport width we swap react-pageflip out for the single-page
// MobilePageReader. react-pageflip's touch handling fights with custom
// pinch/pan on phones — see docs/plans/2026-06-11-mobile-single-page-reader-design.md.
const MOBILE_BREAKPOINT = 768;
const DEFAULT_PAGE_RATIO = 1.41; // A4-ish height/width — used before PDF loads
const LANDSCAPE_RATIO_THRESHOLD = 1.0; // below this → force single-page mode
const BOOK_PAD = 16; // breathing space around the book
const BOTTOM_TOOLBAR_HEIGHT = 44;
// Eager pages: how many to render before yielding to the browser. On desktop
// we render all pages eagerly (background loop). On mobile we only render a
// window around the current page to avoid CPU/memory pressure on phones.
const INITIAL_EAGER_PAGES = 4;
const MOBILE_INITIAL_EAGER = 2;
// Windowed render: on mobile, only keep this many pages rasterised around the
// current page. Pages outside the window have their blob URLs evicted.
const MOBILE_RENDER_WINDOW = 8; // current ± 4
// Inline zoom level steps applied via CSS transform scale on the book
// wrapper. 1× is the natural fit; we cap at 2× because beyond that the
// book overflows the stage hard. Users who want pinch/pan should use the
// "Layar Penuh" overlay instead.
const INLINE_ZOOM_STEPS = [1, 1.25, 1.5, 1.75, 2] as const;

function scheduleIdle(fn: () => void) {
	if (
		typeof window !== "undefined" &&
		typeof window.requestIdleCallback === "function"
	) {
		// Shorter deadline prevents long idle starvation under sustained load.
		window.requestIdleCallback(() => fn(), { timeout: 120 });
	} else {
		window.setTimeout(fn, 16);
	}
}

/**
 * Yield to the browser's compositor for one animation frame. Used between
 * page renders so flip transitions can paint without contention from the
 * render pipeline.
 */
function nextFrame(): Promise<void> {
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

function computeLayout(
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
	// Landscape pages (width > height) look tiny in a two-page spread — each
	// page is letterboxed inside a portrait slot. Force single-page mode so
	// the landscape image fills the available width properly.
	const isLandscape = pageAspectRatio < LANDSCAPE_RATIO_THRESHOLD;
	const isTwoPage = !isLandscape && availW >= MIN_TWO_PAGE_WIDTH;

	if (isTwoPage) {
		const halfW = Math.floor(availW / 2);
		const hFromW = Math.floor(halfW * pageAspectRatio);
		if (hFromW <= availH)
			return { isTwoPage, pageWidth: halfW, pageHeight: hFromW };
		return {
			isTwoPage,
			pageWidth: Math.floor(availH / pageAspectRatio),
			pageHeight: availH,
		};
	}

	const hFromW = Math.floor(availW * pageAspectRatio);
	if (hFromW <= availH)
		return { isTwoPage, pageWidth: availW, pageHeight: hFromW };
	return {
		isTwoPage,
		pageWidth: Math.floor(availH / pageAspectRatio),
		pageHeight: availH,
	};
}

export function CleanFlipbookReader({
	pdfUrl,
	pdfData,
	initialPage = 0,
	onPageChange,
	extraToolbarSlot,
}: CleanFlipbookReaderProps) {
	const [pageImages, setPageImages] = useState<Array<string | null>>([]);
	const [numPages, setNumPages] = useState(0);
	const [currentPage, setCurrentPage] = useState(initialPage);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [renderProgress, setRenderProgress] = useState(0);
	const [isZoomed, setIsZoomed] = useState(false);
	const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
	// Inline zoom level for the in-page "Perbesar / Perkecil" controls.
	// Index into INLINE_ZOOM_STEPS so we get fixed, predictable steps and
	// straightforward disable logic at the boundaries.
	const [zoomStepIdx, setZoomStepIdx] = useState(0);
	// Actual aspect ratio (height/width) of the first PDF page. Starts at the
	// A4 default and updates once page 1 is loaded so layout adapts to
	// landscape PDFs automatically.
	const [pageAspectRatio, setPageAspectRatio] = useState(DEFAULT_PAGE_RATIO);

	// Ref to track the previous initialPage so we can detect prop changes.
	const prevInitialPageRef = useRef(initialPage);

	const flipBookRef = useRef<FlipBookHandle>(null);
	const containerRef = useRef<HTMLDivElement>(null);
	const blobUrlsRef = useRef<Map<number, string>>(new Map());
	// Stored pdf.js document handle for windowed rendering on mobile.
	// Type is the resolved value of pdfjs.getDocument().promise.
	const pdfRef = useRef<{ numPages: number; getPage: (n: number) => Promise<unknown> } | null>(null);
	// Stored render function from the main effect, reused by the windowed
	// render effect so we don't duplicate the canvas → JPEG pipeline.
	const renderPageRef = useRef<((pageNum: number, captureRatio?: boolean, isMobile?: boolean) => Promise<boolean>) | null>(null);

	// Imperative page-image registry.
	//
	// `pageImagesRef` is the SOURCE OF TRUTH for page URLs consumed by the
	// flipbook. `pageImages` state still exists but is used ONLY by the zoom
	// overlay and for first-page / progress gating — it never flows into the
	// flipbook's children tree, so new page loads do not re-render HTMLFlipBook.
	const pageImagesRef = useRef<Array<string | null>>([]);
	const pageSubscribersRef = useRef<Map<number, PageSrcSubscriber>>(new Map());

	// Flip-activity gate.
	//
	// page-flip fires `onChangeState` with 'user_fold' | 'fold_corner' |
	// 'flipping' | 'read'. Any non-'read' state means the user is interacting
	// with the book (flipping, dragging a corner, etc.). We PAUSE background
	// work (PDF rendering + React notifies) while that is true, so the flip
	// animation gets undivided main-thread attention. Without this gate,
	// pdfjs canvas.render() + toBlob() land in the middle of the 500ms flip and
	// steal frames, producing visible stutter and a jitter kick right after
	// the flip settles (all queued React work flushes at once).
	const isFlippingRef = useRef(false);
	const pendingNotifiesRef = useRef<Array<[number, string]>>([]);

	// Handle to the pdfjs render task currently in flight. When a flip starts
	// while a render is mid-execution, cancelling here reclaims the main thread
	// immediately — otherwise a 50–150 ms canvas draw lands inside the flip
	// window and produces the most visible stutter spike.
	const activeRenderTaskRef = useRef<{ cancel: () => void } | null>(null);

	// ─── Fullscreen hi-res re-rasterisation ─────────────────────────────
	// Separate blob cache for the zoom overlay. The normal-view blob URLs in
	// `blobUrlsRef`/`pageImages` MUST stay untouched (they're shared with the
	// flipbook registry and revoking them mid-session blanks the page). These
	// hi-res blobs live only while the overlay is open and are revoked on exit.
	const [hiResImages, setHiResImages] = useState<Map<number, string>>(
		() => new Map(),
	);
	const hiResBlobUrlsRef = useRef<Map<number, string>>(new Map());
	// Tracked separately from activeRenderTaskRef so cancelling a hi-res
	// render (e.g. on page change) doesn't abort the normal-view render loop,
	// and vice-versa.
	const hiResRenderTaskRef = useRef<{ cancel: () => void } | null>(null);
	// Pages already requested in the current zoom session — prevents
	// re-submitting the same page when the effect re-fires.
	const hiResRequestedRef = useRef<Set<number>>(new Set());
	// Per-page zoom factor the cache was rendered at. When the requested
	// zoom factor differs by more than ZOOM_CACHE_INVALIDATE_DELTA we evict
	// the cache entry and re-render at the new resolution — guarantees
	// sharpness as the user steps through toolbar zoom levels or pinches.
	const hiResZoomFactorsRef = useRef<Map<number, number>>(new Map());
	// Pages currently in the hi-res render pipeline. Exposed via
	// pendingHiResRef so the child views can show a thin loading affordance
	// while the canvas is being rasterised.
	const pendingHiResRef = useRef<Set<number>>(new Set());
	const [, forcePendingTick] = useState(0);
	const bumpPendingTick = useCallback(() => forcePendingTick((n) => (n + 1) & 0xfff), []);

	const flushPendingNotifies = useCallback(() => {
		const queued = pendingNotifiesRef.current;
		if (queued.length === 0) return;
		pendingNotifiesRef.current = [];

		// Write into the imperative registry synchronously (cheap, just map writes
		// and ref assignments).
		for (const [n, url] of queued) {
			pageImagesRef.current[n - 1] = url;
		}

		// Spread subscriber notifications + state mirror over animation frames.
		// A burst of N setSrc calls at once can decode N images in the same frame
		// which produces a single large paint spike right after a flip settles —
		// exactly the post-flip jitter symptom.
		let idx = 0;
		const BATCH = 4;
		const step = () => {
			const slice = queued.slice(idx, idx + BATCH);
			for (const [n, url] of slice) {
				const sub = pageSubscribersRef.current.get(n);
				if (sub) sub(url);
			}
			idx += BATCH;
			if (idx < queued.length) {
				window.requestAnimationFrame(step);
			}
		};
		step();

		startTransition(() => {
			setPageImages((prev) => {
				const next = prev.slice();
				for (const [n, url] of queued) next[n - 1] = url;
				return next;
			});
		});
	}, []);

	const notifyPage = useCallback((pageNumber: number, url: string | null) => {
		if (isFlippingRef.current && url !== null) {
			// Defer: the flipbook is animating. Hold the update until settled.
			pendingNotifiesRef.current.push([pageNumber, url]);
			return;
		}
		pageImagesRef.current[pageNumber - 1] = url;
		const sub = pageSubscribersRef.current.get(pageNumber);
		if (sub) sub(url);
		// Mirror state for the zoom view. Wrapped in startTransition so React
		// can interrupt this update if a higher-priority event arrives.
		if (url !== null) {
			startTransition(() => {
				setPageImages((prev) => {
					if (prev[pageNumber - 1] === url) return prev;
					const next = prev.slice();
					next[pageNumber - 1] = url;
					return next;
				});
			});
		}
	}, []);

	const handleChangeState = useCallback(
		(state: string) => {
			const wasFlipping = isFlippingRef.current;
			const nowFlipping = state !== "read";
			isFlippingRef.current = nowFlipping;
			if (!wasFlipping && nowFlipping) {
				// Abort any pdfjs render that was mid-flight when the flip started.
				// The cancel is idempotent and safe — the render loop catches the
				// 'RenderingCancelledException' and reschedules that page once we
				// transition back to 'read'.
				activeRenderTaskRef.current?.cancel();
			}
			if (wasFlipping && !nowFlipping) {
				// Settle: wait one idle tick so page-flip can finish its cleanup
				// before we push a React re-render through the subscribers.
				scheduleIdle(flushPendingNotifies);
			}
		},
		[flushPendingNotifies],
	);

	const pageRegistry = useMemo<PageImageRegistry>(
		() => ({
			subscribe: (pageNumber, setSrc) => {
				pageSubscribersRef.current.set(pageNumber, setSrc);
				return () => {
					const current = pageSubscribersRef.current.get(pageNumber);
					if (current === setSrc) pageSubscribersRef.current.delete(pageNumber);
				};
			},
			getInitialSrc: (pageNumber) =>
				pageImagesRef.current[pageNumber - 1] ?? null,
		}),
		[],
	);

	// Sync currentPage whenever initialPage changes (e.g. user navigates to a
	// different book while the reader stays mounted). useState only applies the
	// initial value once; without this sync the reader would open at the wrong
	// page or attempt to flip beyond the new book's page count.
	useEffect(() => {
		if (initialPage !== prevInitialPageRef.current) {
			prevInitialPageRef.current = initialPage;
			setCurrentPage(initialPage);
		}
	}, [initialPage]);

	// Observe container size for responsive layout.
	// Debounced via rAF batching so rapid resize events don't cascade re-renders
	// into the flipbook during a flip animation (primary jitter source).
	useEffect(() => {
		const el = containerRef.current;
		if (!el) return;
		let rafId = 0;
		let pending: { width: number; height: number } | null = null;
		const obs = new ResizeObserver(([entry]) => {
			pending = {
				width: entry.contentRect.width,
				height: entry.contentRect.height,
			};
			if (rafId) return;
			rafId = window.requestAnimationFrame(() => {
				rafId = 0;
				if (pending) {
					const next = pending;
					pending = null;
					setContainerSize((prev) =>
						prev.width === next.width && prev.height === next.height
							? prev
							: next,
					);
				}
			});
		});
		obs.observe(el);
		return () => {
			obs.disconnect();
			if (rafId) window.cancelAnimationFrame(rafId);
		};
	}, []);

	// Browser fullscreen toggle is no longer wired to a UI button (the old
	// Maximize2 control now opens the zoom overlay instead). The container
	// dimensions still adapt automatically via the ResizeObserver above and
	// the key={WxH} remount on HTMLFlipBook, so F11 / OS-level fullscreen
	// continues to work without a dedicated state flag.

	const { isTwoPage, pageWidth, pageHeight } = useMemo(
		() =>
			computeLayout(containerSize.width, containerSize.height, pageAspectRatio),
		[containerSize.width, containerSize.height, pageAspectRatio],
	);

	// Load + progressively render the PDF.
	//
	// Jitter-reduction strategy:
	//   1. Canvas rendering + JPEG encoding happen off the flip path. Every state
	//      update during rendering is wrapped in startTransition so React can
	//      interrupt rendering work to keep flip animations responsive.
	//   2. `setRenderProgress` is throttled to at most ~1% steps (max ~100
	//      updates per book) instead of firing on every page.
	//   3. Between pages we yield to the browser via rAF + microtask, not
	//      requestIdleCallback alone — the latter can starve for minutes under
	//      load. This keeps compositor frames available for flip animations.
	useEffect(() => {
		let cancelled = false;

		setLoadError(null);
		setPageImages([]);
		setNumPages(0);
		setRenderProgress(0);
		setPageAspectRatio(DEFAULT_PAGE_RATIO);

		// Reset the imperative page registry alongside state.
		pageImagesRef.current = [];

		// Revoke any leftover low-res URLs from previous load.
		blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
		blobUrlsRef.current.clear();

		// Revoke hi-res blob URLs from the previous book session. These are only
		// cleaned up by clearHiRes() on exit-zoom / unmount — but when the user
		// switches books without closing the overlay the hi-res blobs from the
		// old book would linger until unmount, leaking up to ~4000px JPEGs.
		hiResRenderTaskRef.current?.cancel();
		hiResRenderTaskRef.current = null;
		hiResRequestedRef.current.clear();
		hiResZoomFactorsRef.current.clear();
		pendingHiResRef.current.clear();
		hiResBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
		hiResBlobUrlsRef.current.clear();
		setHiResImages(new Map());
		// Close the overlay so it doesn't reopen over a half-loaded book.
		setIsZoomed(false);

		(async () => {
			try {
				if (!pdfData || (pdfData instanceof ArrayBuffer && pdfData.byteLength === 0)) {
					throw new Error("Data PDF tidak tersedia");
				}

				const pdfjs = await import("pdfjs-dist");
				const workerUrl = (
					await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
				).default;
				pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

				const sourceData = cloneForPdfJs(pdfData);

				// Point pdf.js at the standard fonts + CMaps copied into /pdf by
				// vite-plugin-static-copy. Without these, PDFs that reference the 14
				// base fonts or CJK encodings without embedding them fall back to
				// generic system fonts and the typeface visibly changes.
				const assetBase = `${window.location.origin}/pdf`;
				const fontConfig = {
					standardFontDataUrl: `${assetBase}/standard_fonts/`,
					cMapUrl: `${assetBase}/cmaps/`,
					cMapPacked: true,
				};
				const task = pdfjs.getDocument({ data: sourceData, ...fontConfig });
				const pdf = await task.promise;
				pdfRef.current = pdf;
				if (cancelled) return;

				const total = pdf.numPages;
				if (total === 0) throw new Error("PDF has no pages");
				setNumPages(total);
				setPageImages(Array<string | null>(total).fill(null));
				pageImagesRef.current = Array<string | null>(total).fill(null);

				let lastProgressPercent = 0;
				const updateProgress = (current: number) => {
					// Guard against a corrupt PDF that somehow reports 0 pages after the
					// check above (belt-and-suspenders — avoids NaN in renderProgress).
					if (total === 0) return;
					const percent = Math.round((current / total) * 100);
					if (percent === lastProgressPercent) return;
					lastProgressPercent = percent;
					startTransition(() => setRenderProgress(percent));
				};

				const renderPage = async (
					pageNum: number,
					captureRatio = false,
					isMobile = false,
				): Promise<boolean> => {
					if (cancelled) return false;
					const page = await pdf.getPage(pageNum);
					const baseViewport = page.getViewport({ scale: 1 });

					// Capture the real aspect ratio from page 1 so landscape PDFs get
					// single-page layout instead of being squeezed into a two-page
					// portrait spread (which makes them look like 4 tiny pages).
					if (captureRatio && baseViewport.width > 0) {
						const ratio = baseViewport.height / baseViewport.width;
						if (Math.abs(ratio - pageAspectRatio) > 0.02) {
							setPageAspectRatio(ratio);
						}
					}

					// Per-page orientation check (independent of the page-1 ratio used
					// for layout) so mixed-orientation books still rasterise every page
					// at the right resolution. Mobile uses lower targets (P2).
					const isLandscapePage = baseViewport.width > baseViewport.height;
					const targetPx = isMobile
						? (isLandscapePage
							? MOBILE_LANDSCAPE_TARGET_PX
							: MOBILE_PORTRAIT_TARGET_PX)
						: (isLandscapePage
							? LANDSCAPE_TARGET_PX
							: PORTRAIT_TARGET_PX);
					const scale = Math.min(
						targetPx / baseViewport.width,
						MAX_PIXEL_WIDTH / baseViewport.width,
						MAX_RENDER_SCALE,
					);
					const viewport = page.getViewport({ scale });

					const canvas = document.createElement("canvas");
					canvas.width = Math.floor(viewport.width);
					canvas.height = Math.floor(viewport.height);
					const ctx = canvas.getContext("2d");
					if (!ctx) return false;

					const renderTask = page.render({
						canvasContext: ctx,
						viewport,
						canvas,
						background: "#ffffff",
					});
					activeRenderTaskRef.current = renderTask;
					try {
						await renderTask.promise;
					} catch (err) {
						// pdfjs throws 'RenderingCancelledException' when cancel() runs.
						// Bail out quietly; the outer loop will re-render this page once
						// the flip settles.
						const name = (err as { name?: string } | null)?.name;
						if (name === "RenderingCancelledException") return false;
						throw err;
					} finally {
						if (activeRenderTaskRef.current === renderTask) {
							activeRenderTaskRef.current = null;
						}
					}
					if (cancelled) return false;

					// Adaptive WebP quality (better text fidelity than JPEG at similar sizes).
					// Bumped higher because text sharpness was reported as poor after rasterisation.
					const webpQuality = isMobile ? 0.85 : 0.93;
					const blob = await new Promise<Blob | null>((resolve) =>
						canvas.toBlob(resolve, "image/webp", webpQuality),
					);
					if (!blob || cancelled) return false;

					const url = URL.createObjectURL(blob);
					blobUrlsRef.current.set(pageNum, url);

					// Single write path: updates the imperative registry + mirrors
					// state for the zoom view. When a flip is active, this call queues
					// the update until onChangeState reports 'read' again — no React
					// work competes with the flip animation for main-thread frames.
					notifyPage(pageNum, url);
					return true;
				};

				// Store render function for the mobile windowed effect.
				renderPageRef.current = renderPage;

				// Detect mobile inside the async effect (can't rely on state
				// which updates asynchronously).
				const isMobile =
					containerRef.current !== null &&
					containerRef.current.clientWidth < MOBILE_BREAKPOINT;

				// Eagerly render first few pages (for immediate cover visibility).
				// Yield after each one so the layout/loading overlay can paint.
				// Same flip-aware pause as the main loop: if the user starts flipping
				// while eager rendering is still catching up, yield the main thread.
				const eagerCount = Math.min(
					isMobile ? MOBILE_INITIAL_EAGER : INITIAL_EAGER_PAGES,
					total,
				);
				for (let i = 1; i <= eagerCount; i++) {
					if (cancelled) break;
					while (isFlippingRef.current && !cancelled) {
						await nextFrame();
					}
					if (cancelled) break;
					const ok = await renderPage(i, i === 1, isMobile);
					if (!ok && !cancelled) {
						// Cancelled by an in-flight flip; retry this page on the next pass.
						i--;
						continue;
					}
					updateProgress(i);
					await nextFrame();
				}

				// Desktop: render remaining pages in background (existing behavior).
				// Mobile: stop here — a separate effect handles windowed rendering
				// around the current page to avoid CPU/memory pressure on phones.
				if (!isMobile) {
					for (let i = eagerCount + 1; i <= total; i++) {
						if (cancelled) break;
						while (isFlippingRef.current && !cancelled) {
							await nextFrame();
						}
						await new Promise<void>((resolve) => scheduleIdle(resolve));
						if (cancelled) break;
						if (isFlippingRef.current) {
							// A flip started while we were idle-waiting — back off one iteration.
							i--;
							continue;
						}
						const ok = await renderPage(i, false, false);
						if (!ok && !cancelled) {
							i--;
							continue;
						}
						updateProgress(i);
						await nextFrame();
					}
				}
			} catch (err) {
				if (!cancelled) {
					setLoadError("Gagal memuat PDF. Silakan coba lagi.");
					console.warn("[CleanFlipbookReader] load error", err);
				}
			}
		})();

		return () => {
			cancelled = true;
			pdfRef.current = null;
			renderPageRef.current = null;
			activeRenderTaskRef.current?.cancel();
			activeRenderTaskRef.current = null;
		};
	}, [pdfUrl, pdfData, notifyPage]); // eslint-disable-line react-hooks/exhaustive-deps -- pageAspectRatio is intentionally omitted: the effect must not re-run when ratio changes; the closure captures the initial DEFAULT value for comparison only

	// Revoke blob URLs on unmount
	useEffect(() => {
		const urls = blobUrlsRef.current;
		return () => {
			urls.forEach((url) => URL.revokeObjectURL(url));
			urls.clear();
		};
	}, []);

	// Mobile viewport flag — must be declared before the effects that reference it.
	const isMobileViewport =
		containerSize.width > 0 && containerSize.width < MOBILE_BREAKPOINT;

	// ── Mobile windowed render (P1 + P4) ──
	//
	// On mobile we don't render all pages eagerly. Instead, this effect
	// renders a window around `currentPage` whenever it changes. Pages
	// outside the window have their blob URLs evicted to save memory.
	useEffect(() => {
		if (!isMobileViewport) return;
		const pdf = pdfRef.current;
		const renderPage = renderPageRef.current;
		if (!pdf || !renderPage) return;

		let cancelled = false;

		const halfWindow = Math.floor(MOBILE_RENDER_WINDOW / 2);
		const startPage = Math.max(1, currentPage + 1 - halfWindow);
		const endPage = Math.min(numPages, currentPage + 1 + halfWindow);

		// Render pages in the window that aren't already rendered.
		(async () => {
			for (let i = startPage; i <= endPage; i++) {
				if (cancelled) break;
				if (blobUrlsRef.current.has(i)) continue; // already rendered
				while (isFlippingRef.current && !cancelled) {
					await nextFrame();
				}
				if (cancelled) break;
				const ok = await renderPage(i, false, true);
				if (!ok && !cancelled) {
					i--;
					continue;
				}
				await nextFrame();
			}
		})();

		// Evict blob URLs outside the window (P4).
		// Uses a microtask so eviction runs after the render loop yields.
		queueMicrotask(() => {
			if (cancelled) return;
			for (const [pageNum, url] of blobUrlsRef.current.entries()) {
				if (pageNum < startPage || pageNum > endPage) {
					URL.revokeObjectURL(url);
					blobUrlsRef.current.delete(pageNum);
					notifyPage(pageNum, null);
				}
			}
		});

		return () => {
			cancelled = true;
		};
	// `pdfUrl` is included so the effect re-runs when the book changes even if
	// numPages and currentPage happen to be identical across books. Without it,
	// renderPageRef.current is null during the new load and the effect bails
	// early, leaving pages around currentPage unrendered until the user flips.
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [currentPage, isMobileViewport, numPages, notifyPage, pdfUrl]);

	const handleFlip = useCallback(
		(page: number) => {
			setCurrentPage(page);
			onPageChange?.(page, numPages);
		},
		[numPages, onPageChange],
	);

	// Navigation steps by ONE SPREAD, not one page. In two-page mode page-flip
	// groups pages into spreads ([0,1], [2,3], …), so pages N and N+1 live on
	// the SAME spread — turnToPage(currentPage + 1) would land back on the
	// current spread and silently no-op (the bug that broke the Next button on
	// two-page books). Stepping by `isTwoPage ? 2 : 1` advances to the next
	// spread. turnToPage() safely no-ops when the target index is out of range,
	// so we never crash at the book boundaries.
	const flipNext = useCallback(() => {
		const step = isTwoPage ? 2 : 1;
		flipBookRef.current?.pageFlip()?.turnToPage(currentPage + step);
	}, [currentPage, isTwoPage]);

	const flipPrev = useCallback(() => {
		const step = isTwoPage ? 2 : 1;
		flipBookRef.current?.pageFlip()?.turnToPage(currentPage - step);
	}, [currentPage, isTwoPage]);

	// Mobile-safe navigation. The desktop flip*/jumpToPage helpers above call
	// `flipBookRef.current?.pageFlip()`, which only exists when HTMLFlipBook
	// is mounted. On mobile we mount MobilePageReader instead, so navigation
	// goes through plain `setCurrentPage` and we still notify `onPageChange`
	// so progress persistence + URL sync keep working.
	const goPrev = useCallback(() => {
		setCurrentPage((p) => {
			const n = Math.max(0, p - 1);
			onPageChange?.(n, numPages);
			return n;
		});
	}, [numPages, onPageChange]);
	const goNext = useCallback(() => {
		setCurrentPage((p) => {
			const n = Math.min(Math.max(0, numPages - 1), p + 1);
			onPageChange?.(n, numPages);
			return n;
		});
	}, [numPages, onPageChange]);
	const goTo = useCallback(
		(page: number) => {
			setCurrentPage(() => {
				const n = Math.max(0, Math.min(Math.max(0, numPages - 1), page));
				onPageChange?.(n, numPages);
				return n;
			});
		},
		[numPages, onPageChange],
	);

	// (The previous overlay rendered static images and needed instant page
	// jumps to feel responsive. The new overlay renders its own HTMLFlipBook,
	// so it animates flips natively — no instant variants needed here.)

	const jumpToPage = useCallback(
		(page: number) => {
			const clamped = Math.max(0, Math.min(Math.max(0, numPages - 1), page));
			flipBookRef.current?.pageFlip()?.turnToPage(clamped);
		},
		[numPages],
	);

	const enterZoom = useCallback(() => {
		// Reset any inline zoom — the overlay has its own pan/pinch zoom and
		// stacking the two would double-scale the page on entry.
		setZoomStepIdx(0);
		setIsZoomed(true);
	}, []);
	const exitZoom = useCallback(() => setIsZoomed(false), []);

	// ─── Fullscreen hi-res re-rasterisation ─────────────────────────────
	// Revoke every hi-res blob URL and clear the caches. Called on exit-zoom
	// and on unmount so we never leak object URLs across sessions. Safe to
	// call repeatedly — it's a no-op once the maps are empty.
	const clearHiRes = useCallback(() => {
		hiResRenderTaskRef.current?.cancel();
		hiResRenderTaskRef.current = null;
		hiResRequestedRef.current.clear();
		hiResZoomFactorsRef.current.clear();
		pendingHiResRef.current.clear();
		hiResBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
		hiResBlobUrlsRef.current.clear();
		setHiResImages(new Map());
		bumpPendingTick();
	}, [bumpPendingTick]);

	// Re-render the given (1-indexed) pages at a zoom-aware scale and feed
	// the resulting blob URLs to the zoom view. The new scale is computed as
	//   renderScale = baseCssScale × currentZoomFactor × devicePixelRatio
	// where `baseCssScale` is the scale needed to make one CSS pixel == one
	// PDF point (i.e. native fit). Multiplying by the user's zoom and by
	// devicePixelRatio guarantees the canvas has enough device pixels for
	// the page to look crisp at the current CSS scale, regardless of
	// whether the user is at 1×, 2.5×, or 3×.
	//
	// Cache invalidation: each cached page records the zoom factor it was
	// rendered at. If the new request's factor differs by more than
	// ZOOM_CACHE_INVALIDATE_DELTA, we evict the cached blob and re-render.
	// Without this, a user zooming from 1× → 3× would still see a 1× bitmap
	// until the cache was cleared manually.
	//
	// Concurrency: when a hi-res request arrives, the in-flight normal-res
	// render (if any) is cancelled via activeRenderTaskRef. This frees the
	// main thread immediately so pdfjs can focus on the sharp bitmap the
	// user is actually looking at.
	const requestHiRes = useCallback(
		(pages: number[], currentZoomFactor = 1) => {
			const pdf = pdfRef.current;
			if (!pdf) return;
			const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
			const requestedFactor = currentZoomFactor * dpr;

			// Cancel the normal-res render loop first so pdfjs concentrates
			// its main-thread budget on the sharp bitmap. The flip-gated loop
			// will pick up where it left off once the user stops interacting.
			activeRenderTaskRef.current?.cancel();

			// Evict + re-render pages whose cached zoom factor has drifted
			// past the invalidate threshold. Pages already in flight at a
			// sufficient zoom are skipped (no point re-rasterising).
			const todo: number[] = [];
			for (const p of pages) {
				const cachedFactor = hiResZoomFactorsRef.current.get(p);
				const hasBlob = hiResBlobUrlsRef.current.has(p);
				const inFlight = hiResRequestedRef.current.has(p);
				if (cachedFactor !== undefined && Math.abs(cachedFactor - requestedFactor) < ZOOM_CACHE_INVALIDATE_DELTA) {
					continue; // sharp enough for current zoom
				}
				if (inFlight) {
					// The in-flight render is at the old factor. Evict it so
					// the loop re-renders at the new factor. Cancel current
					// task and drop the marker; the loop sees it's gone and
					// will re-add + re-render this page.
					hiResRequestedRef.current.delete(p);
					hiResRenderTaskRef.current?.cancel();
				}
				if (hasBlob) {
					const oldUrl = hiResBlobUrlsRef.current.get(p);
					if (oldUrl) URL.revokeObjectURL(oldUrl);
					hiResBlobUrlsRef.current.delete(p);
					setHiResImages((prev) => {
						if (!prev.has(p)) return prev;
						const next = new Map(prev);
						next.delete(p);
						return next;
					});
				}
				todo.push(p);
			}

			if (todo.length === 0) return;
			for (const p of todo) {
				hiResRequestedRef.current.add(p);
				pendingHiResRef.current.add(p);
			}
			bumpPendingTick();

			// Cancel any in-flight hi-res render before starting the next batch.
			hiResRenderTaskRef.current?.cancel();
			hiResRenderTaskRef.current = null;

			void (async () => {
				for (const pageNum of todo) {
					// Bail if the overlay closed mid-loop (clearHiRes ran).
					if (!hiResRequestedRef.current.has(pageNum)) return;
					// Defer while a flip animates — same gate as the main loop.
					while (isFlippingRef.current && hiResRequestedRef.current.has(pageNum)) {
						await nextFrame();
					}
					if (!hiResRequestedRef.current.has(pageNum)) return;

					try {
						// The pdfjs page type is opaque through pdfRef's narrowed
						// signature; cast to the minimal shape renderPage needs.
						const page = (await pdf.getPage(pageNum)) as {
							getViewport: (opts: { scale: number }) => { width: number; height: number };
							render: (opts: {
								canvasContext: CanvasRenderingContext2D;
								viewport: { width: number; height: number };
								canvas: HTMLCanvasElement;
								background: string;
							}) => { cancel: () => void; promise: Promise<unknown> };
						};
						const baseViewport = page.getViewport({ scale: 1 });
						if (baseViewport.width <= 0) continue;

						// Dynamic scale: native fit × user zoom × DPR. Capped so
						// huge PDFs don't OOM the browser.
						const scale = Math.min(
							requestedFactor,
							MAX_HI_RES_PIXEL_WIDTH / baseViewport.width,
							MAX_HI_RES_RENDER_SCALE,
						);
						const viewport = page.getViewport({ scale });
						const canvas = document.createElement("canvas");
						canvas.width = Math.floor(viewport.width);
						canvas.height = Math.floor(viewport.height);
						const ctx = canvas.getContext("2d");
						if (!ctx) continue;

						const renderTask = page.render({
							canvasContext: ctx,
							viewport,
							canvas,
							background: "#ffffff",
						});
						hiResRenderTaskRef.current = renderTask;
						try {
							await renderTask.promise;
						} catch (err) {
							const name = (err as { name?: string } | null)?.name;
							if (name === "RenderingCancelledException") continue;
							throw err;
						} finally {
							if (hiResRenderTaskRef.current === renderTask) {
								hiResRenderTaskRef.current = null;
							}
						}
						// Bail again after the (awaitable) render — overlay may
						// have closed while we were rendering.
						if (!hiResRequestedRef.current.has(pageNum)) continue;

						const blob = await new Promise<Blob | null>((resolve) =>
							canvas.toBlob(resolve, "image/jpeg", 0.95),
						);
						if (!blob || !hiResRequestedRef.current.has(pageNum)) continue;

						const url = URL.createObjectURL(blob);
						hiResBlobUrlsRef.current.set(pageNum, url);
						hiResZoomFactorsRef.current.set(pageNum, requestedFactor);
						setHiResImages((prev) => {
							const next = new Map(prev);
							next.set(pageNum, url);
							return next;
						});
					} catch (err) {
						console.warn(
							`[CleanFlipbookReader] hi-res render failed for page ${pageNum}`,
							err,
						);
					} finally {
						pendingHiResRef.current.delete(pageNum);
						hiResRequestedRef.current.delete(pageNum);
						bumpPendingTick();
					}
				}
			})();
		},
		[bumpPendingTick],
	);

	// Clean up hi-res blobs when the overlay closes or the reader unmounts.
	// `clearHiRes` is stable, so this also runs exactly once on unmount.
	useEffect(() => {
		if (!isZoomed) clearHiRes();
		return () => clearHiRes();
	}, [isZoomed, clearHiRes]);


	// Inline (in-place) zoom for the bottom toolbar. Applied to the book
	// wrapper via CSS transform; we keep page-flip's internal coordinates
	// untouched (a real width/height change would force-remount the book).
	const inlineScale = INLINE_ZOOM_STEPS[zoomStepIdx];
	const canInlineZoomIn = zoomStepIdx < INLINE_ZOOM_STEPS.length - 1;
	const canInlineZoomOut = zoomStepIdx > 0;
	const inlineZoomIn = useCallback(() => {
		setZoomStepIdx((i) => Math.min(i + 1, INLINE_ZOOM_STEPS.length - 1));
	}, []);
	const inlineZoomOut = useCallback(() => {
		setZoomStepIdx((i) => Math.max(i - 1, 0));
	}, []);

	// Snapshot of pending hi-res pages for child views to render a thin
	// loading affordance. Read by FlipbookNormalView + FlipbookZoomView.
	// Derived from `forcePendingTick` so React notices the Set mutation.
	const pendingHiResPages = pendingHiResRef.current;

	// Keyboard shortcuts
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			const tag = (e.target as HTMLElement | null)?.tagName;
			if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

			if (e.key === "Escape" && isZoomed) {
				e.preventDefault();
				exitZoom();
				return;
			}
			if (isZoomed) return;
			if (e.key === "ArrowLeft") {
				e.preventDefault();
				flipPrev();
			} else if (e.key === "ArrowRight") {
				e.preventDefault();
				flipNext();
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [isZoomed, flipNext, flipPrev, exitZoom]);

	const firstPageReady = pageImages.length > 0 && pageImages[0] !== null;
	const isRendering = pageImages.length > 0 && renderProgress < 100;
	const layoutReady = containerSize.width > 0;

	if (loadError) {
		return (
			<div className="flex h-full items-center justify-center bg-[#6e6e6e]">
				<div className="flex flex-col items-center gap-3 text-white">
					<AlertCircle className="h-10 w-10 text-red-400" />
					<p className="text-sm">{loadError}</p>
				</div>
			</div>
		);
	}

	return (
		<div
			ref={containerRef}
			className="relative h-full overflow-hidden bg-[#6e6e6e]"
		>
			{/* Initial loading overlay */}
			{!firstPageReady && (
				<div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-5 bg-[#6e6e6e]">
					<Loader2 className="h-10 w-10 animate-spin text-white" />
					<div className="flex flex-col items-center gap-3">
						<span className="text-sm text-white/80">
							{numPages > 0 ? "Merender halaman…" : "Memuat PDF…"}
						</span>
						{numPages > 0 && (
							<div className="w-56">
								<div className="mb-1.5 flex justify-between text-xs text-white/60">
									<span>{renderProgress}%</span>
									<span>
										{Math.min(
											Math.round((numPages * renderProgress) / 100),
											numPages,
										)}{" "}
										/ {numPages}
									</span>
								</div>
								<div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
									<div
										className="h-full rounded-full bg-white/80 transition-[width] duration-300"
										style={{ width: `${renderProgress}%` }}
									/>
								</div>
							</div>
						)}
					</div>
				</div>
			)}

			{/* Slim top progress bar while remaining pages render */}
			{isRendering && firstPageReady && (
				<div className="absolute inset-x-0 top-0 z-30 h-0.5 bg-black/10">
					<div
						className="h-full bg-amber-400/80 transition-[width] duration-300"
						style={{ width: `${renderProgress}%` }}
					/>
				</div>
			)}

			{/* Normal flipbook view — always mounted so HTMLFlipBook preserves its state.
          Note: HTMLFlipBook is force-remounted on dimension change inside
          FlipbookNormalView (page-flip cannot resize after init). The reader's
          `currentPage` is the source of truth that survives remounts. */}
			{firstPageReady &&
				layoutReady &&
				(isMobileViewport ? (
					<MobilePageReader
						pageImages={pageImages}
						numPages={numPages}
						currentPage={currentPage}
						onFlipPrev={goPrev}
						onFlipNext={goNext}
						onJumpToPage={goTo}
						extraToolbarSlot={extraToolbarSlot}
					/>
				) : (
					<FlipbookNormalView
						ref={flipBookRef}
						registry={pageRegistry}
						numPages={numPages}
						currentPage={currentPage}
						pageWidth={pageWidth}
						pageHeight={pageHeight}
						isTwoPage={isTwoPage}
						onFlip={handleFlip}
						onChangeState={handleChangeState}
						onEnterZoom={enterZoom}
						onFlipNext={flipNext}
						onFlipPrev={flipPrev}
						onJumpToPage={jumpToPage}
						inlineScale={inlineScale}
						canInlineZoomIn={canInlineZoomIn}
						canInlineZoomOut={canInlineZoomOut}
						onInlineZoomIn={inlineZoomIn}
						onInlineZoomOut={inlineZoomOut}
						onRequestHiRes={requestHiRes}
						hiResImages={hiResImages}
						pendingHiResPages={pendingHiResPages}
						extraToolbarSlot={extraToolbarSlot}
					/>
				))}

			{/* Zoom overlay — mounted on top of the normal view, but renders
          its own HTMLFlipBook so the user gets a real flip animation in the
          immersive layout (the previous implementation showed static images
          via react-zoom-pan-pinch). Mobile bypasses this overlay entirely;
          MobilePageReader has its own pinch-zoom + pan. */}
			{isZoomed && !isMobileViewport && firstPageReady && layoutReady && (
				<FlipbookZoomView
					pageImages={pageImages}
					currentPage={currentPage}
					numPages={numPages}
					containerSize={containerSize}
					pageAspectRatio={pageAspectRatio}
					onRequestHiRes={requestHiRes}
					hiResImages={hiResImages}
					pendingHiResPages={pendingHiResPages}
					onFlip={handleFlip}
					onChangeState={handleChangeState}
					onExitZoom={exitZoom}
					extraToolbarSlot={extraToolbarSlot}
				/>
			)}
		</div>
	);
}

export default CleanFlipbookReader;
