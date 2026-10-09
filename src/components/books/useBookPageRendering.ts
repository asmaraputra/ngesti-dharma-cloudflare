import {
	startTransition,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	type RefObject,
} from "react";
import type {
	PageImageRegistry,
	PageSrcSubscriber,
} from "./FlipbookNormalView";
import { cloneForPdfJs } from "./pdf-buffer";
import {
	DEFAULT_PAGE_RATIO,
	DESKTOP_RENDER_WINDOW,
	INITIAL_EAGER_PAGES,
	LANDSCAPE_TARGET_PX,
	MAX_HI_RES_PIXEL_WIDTH,
	MAX_HI_RES_RENDER_SCALE,
	MAX_PIXEL_WIDTH,
	MAX_RENDER_SCALE,
	MOBILE_BREAKPOINT,
	MOBILE_INITIAL_EAGER,
	MOBILE_LANDSCAPE_TARGET_PX,
	MOBILE_PORTRAIT_TARGET_PX,
	MOBILE_RENDER_WINDOW,
	nextFrame,
	PORTRAIT_TARGET_PX,
	scheduleIdle,
	ZOOM_CACHE_INVALIDATE_DELTA,
} from "./book-reader-layout";

// pdf.js runtime types, narrowed to the surface this hook uses. Importing the
// real types (instead of a hand-rolled minimal handle) keeps pdfjs-dist
// upgrades honest: RenderParameters already covers canvas/background.
import type {
	PDFDocumentProxy,
	PDFPageProxy,
	RenderTask,
} from "pdfjs-dist";

interface ActiveRenderTask {
	cancel: () => void;
}

type PdfPageHandle = Pick<PDFPageProxy, "getViewport" | "render">;
type PdfDocumentHandle = Pick<PDFDocumentProxy, "numPages" | "getPage">;

// RenderTask is structurally { cancel, promise } but cancel() returns void.
type PdfRenderTask = Pick<RenderTask, "cancel" | "promise">;

interface UseBookPageRenderingOptions {
	pdfUrl: string;
	pdfData: ArrayBuffer | Uint8Array;
	containerRef: RefObject<HTMLDivElement | null>;
	currentPage: number;
	isMobileViewport: boolean;
	onBookLoadStart: () => void;
}

export function useBookPageRendering({
	pdfUrl,
	pdfData,
	containerRef,
	currentPage,
	isMobileViewport,
	onBookLoadStart,
}: UseBookPageRenderingOptions) {
	const [pageImages, setPageImages] = useState<Array<string | null>>([]);
	const [numPages, setNumPages] = useState(0);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [renderProgress, setRenderProgress] = useState(0);
	const [windowRenderReady, setWindowRenderReady] = useState(false);
	const [pageAspectRatio, setPageAspectRatio] = useState(DEFAULT_PAGE_RATIO);

	// ─── Hi-res upgrade pass (zoom overlay) ────────────────────────────
	// A separate blob cache. The standard-res URLs in `blobUrlsRef` MUST stay
	// untouched: they are shared with the flipbook registry, and revoking them
	// mid-session blanks the page. These live only while the overlay is open.
	const [hiResImages, setHiResImages] = useState<Map<number, string>>(
		() => new Map(),
	);
	const hiResBlobUrlsRef = useRef<Map<number, string>>(new Map());
	// Tracked separately from activeRenderTaskRef so cancelling a hi-res render
	// (e.g. on page change) does not abort the standard-res loop, and vice versa.
	const hiResRenderTaskRef = useRef<ActiveRenderTask | null>(null);
	// Pages already requested in the current zoom session, so the same page is
	// not resubmitted when the effect re-fires.
	const hiResRequestedRef = useRef<Set<number>>(new Set());
	// Per-page zoom factor the cache entry was rendered at. Drift past
	// ZOOM_CACHE_INVALIDATE_DELTA evicts and re-renders, which is what keeps the
	// page sharp as the user steps through zoom levels.
	const hiResZoomFactorsRef = useRef<Map<number, number>>(new Map());
	const blobUrlsRef = useRef<Map<number, string>>(new Map());
	const pdfRef = useRef<PdfDocumentHandle | null>(null);
	const renderPageRef = useRef<
		((pageNum: number, captureRatio?: boolean, isMobile?: boolean) => Promise<boolean>) | null
	>(null);
	const pageImagesRef = useRef<Array<string | null>>([]);
	const pageSubscribersRef = useRef<Map<number, PageSrcSubscriber>>(new Map());
	const isFlippingRef = useRef(false);
	const pendingNotifiesRef = useRef<Array<[number, string]>>([]);
	const activeRenderTaskRef = useRef<ActiveRenderTask | null>(null);

	const flushPendingNotifies = useCallback(() => {
		const queued = pendingNotifiesRef.current;
		if (queued.length === 0) return;
		pendingNotifiesRef.current = [];

		for (const [pageNumber, url] of queued) {
			pageImagesRef.current[pageNumber - 1] = url;
		}

		let index = 0;
		const step = () => {
			for (const [pageNumber, url] of queued.slice(index, index + 4)) {
				pageSubscribersRef.current.get(pageNumber)?.(url);
			}
			index += 4;
			if (index < queued.length) window.requestAnimationFrame(step);
		};
		step();

		startTransition(() => {
			setPageImages((previous) => {
				const next = previous.slice();
				for (const [pageNumber, url] of queued) next[pageNumber - 1] = url;
				return next;
			});
		});
	}, []);

	const notifyPage = useCallback((pageNumber: number, url: string | null) => {
		if (isFlippingRef.current && url !== null) {
			pendingNotifiesRef.current.push([pageNumber, url]);
			return;
		}
		pageImagesRef.current[pageNumber - 1] = url;
		pageSubscribersRef.current.get(pageNumber)?.(url);
		if (url !== null) {
			startTransition(() => {
				setPageImages((previous) => {
					if (previous[pageNumber - 1] === url) return previous;
					const next = previous.slice();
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
			if (!wasFlipping && nowFlipping) activeRenderTaskRef.current?.cancel();
			if (wasFlipping && !nowFlipping) {
				scheduleIdle(flushPendingNotifies);
			}
		},
		[flushPendingNotifies],
	);

	/** Drop every hi-res blob. Runs when the overlay closes and on unmount. */
	const clearHiRes = useCallback(() => {
		hiResRenderTaskRef.current?.cancel();
		hiResRenderTaskRef.current = null;
		hiResRequestedRef.current.clear();
		hiResZoomFactorsRef.current.clear();
		hiResBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
		hiResBlobUrlsRef.current.clear();
		setHiResImages(new Map());
	}, []);

	/**
	 * Re-render the given (1-indexed) pages at a zoom-aware scale:
	 *   renderScale = nativeFit x currentZoomFactor x devicePixelRatio
	 * so the canvas always has enough device pixels for the current CSS scale
	 * and text is never CSS-upscaled from a sub-resolution bitmap.
	 *
	 * Concurrency: the in-flight standard-res render is cancelled first, freeing
	 * the main thread for the bitmap the user is actually looking at. The
	 * flip-gated loop picks up where it left off once interaction stops.
	 */
	const requestHiRes = useCallback(
		(pages: number[], currentZoomFactor = 1) => {
			const pdf = pdfRef.current;
			if (!pdf) return;
			const dpr =
				typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
			const requestedFactor = currentZoomFactor * dpr;

			activeRenderTaskRef.current?.cancel();

			// Evict pages whose cached factor drifted past the threshold. Pages
			// already sharp enough for the current zoom are skipped.
			const todo: number[] = [];
			for (const pageNumber of pages) {
				const cachedFactor = hiResZoomFactorsRef.current.get(pageNumber);
				if (
					cachedFactor !== undefined &&
					Math.abs(cachedFactor - requestedFactor) < ZOOM_CACHE_INVALIDATE_DELTA
				) {
					continue;
				}
				if (hiResRequestedRef.current.has(pageNumber)) {
					// The in-flight render is at the old factor. Drop the marker and
					// cancel so the loop re-renders at the new one.
					hiResRequestedRef.current.delete(pageNumber);
					hiResRenderTaskRef.current?.cancel();
				}
				const staleUrl = hiResBlobUrlsRef.current.get(pageNumber);
				if (staleUrl) {
					URL.revokeObjectURL(staleUrl);
					hiResBlobUrlsRef.current.delete(pageNumber);
					setHiResImages((previous) => {
						if (!previous.has(pageNumber)) return previous;
						const next = new Map(previous);
						next.delete(pageNumber);
						return next;
					});
				}
				todo.push(pageNumber);
			}

			if (todo.length === 0) return;
			for (const pageNumber of todo) hiResRequestedRef.current.add(pageNumber);

			hiResRenderTaskRef.current?.cancel();
			hiResRenderTaskRef.current = null;

			void (async () => {
				for (const pageNumber of todo) {
					// Bail if the overlay closed mid-loop (clearHiRes ran).
					if (!hiResRequestedRef.current.has(pageNumber)) return;
					// Defer while a flip animates, same gate as the standard-res loop.
					while (
						isFlippingRef.current &&
						hiResRequestedRef.current.has(pageNumber)
					) {
						await nextFrame();
					}
					if (!hiResRequestedRef.current.has(pageNumber)) return;

					try {
						const page = await pdf.getPage(pageNumber);
						const baseViewport = page.getViewport({ scale: 1 });
						if (baseViewport.width <= 0) continue;

						const scale = Math.min(
							requestedFactor,
							MAX_HI_RES_PIXEL_WIDTH / baseViewport.width,
							MAX_HI_RES_RENDER_SCALE,
						);
						const viewport = page.getViewport({ scale });
						const canvas = document.createElement("canvas");
						canvas.width = Math.floor(viewport.width);
						canvas.height = Math.floor(viewport.height);
						const context = canvas.getContext("2d");
						if (!context) continue;

						const renderTask = page.render({
							canvasContext: context,
							viewport,
							canvas,
							background: "#ffffff",
						});
						hiResRenderTaskRef.current = renderTask as PdfRenderTask;
						try {
							await renderTask.promise;
						} catch (error) {
							const name = (error as { name?: string } | null)?.name;
							if (name === "RenderingCancelledException") continue;
							throw error;
						} finally {
							if (hiResRenderTaskRef.current === renderTask) {
								hiResRenderTaskRef.current = null;
							}
						}
						// The overlay may have closed while we were rendering.
						if (!hiResRequestedRef.current.has(pageNumber)) continue;

						const blob = await new Promise<Blob | null>((resolve) =>
							canvas.toBlob(resolve, "image/jpeg", 0.95),
						);
						if (!blob || !hiResRequestedRef.current.has(pageNumber)) continue;

						const url = URL.createObjectURL(blob);
						hiResBlobUrlsRef.current.set(pageNumber, url);
						hiResZoomFactorsRef.current.set(pageNumber, requestedFactor);
						setHiResImages((previous) => {
							const next = new Map(previous);
							next.set(pageNumber, url);
							return next;
						});
					} catch (error) {
						console.warn(
							`[useBookPageRendering] hi-res render failed for page ${pageNumber}`,
							error,
						);
					} finally {
						hiResRequestedRef.current.delete(pageNumber);
					}
				}
			})();
		},
		[],
	);

	const pageRegistry = useMemo<PageImageRegistry>(
		() => ({
			subscribe: (pageNumber, setSrc) => {
				pageSubscribersRef.current.set(pageNumber, setSrc);
				return () => {
					if (pageSubscribersRef.current.get(pageNumber) === setSrc) {
						pageSubscribersRef.current.delete(pageNumber);
					}
				};
			},
			getInitialSrc: (pageNumber) =>
				pageImagesRef.current[pageNumber - 1] ?? null,
		}),
		[],
	);

	useEffect(() => {
		let cancelled = false;
		let loadingTask: { destroy: () => Promise<void> } | null = null;

		setLoadError(null);
		setPageImages([]);
		setNumPages(0);
		setRenderProgress(0);
		setWindowRenderReady(false);
		setPageAspectRatio(DEFAULT_PAGE_RATIO);
		pageImagesRef.current = [];
		blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
		blobUrlsRef.current.clear();
		onBookLoadStart();

		void (async () => {
			try {
				if (
					!pdfData ||
					(pdfData instanceof ArrayBuffer && pdfData.byteLength === 0)
				) {
					throw new Error("Data PDF tidak tersedia");
				}

				const pdfjs = await import("pdfjs-dist");
				const workerUrl = (
					await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
				).default;
				pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
				const assetBase = `${window.location.origin}/pdf`;
				const task = pdfjs.getDocument({
					data: cloneForPdfJs(pdfData),
					standardFontDataUrl: `${assetBase}/standard_fonts/`,
					cMapUrl: `${assetBase}/cmaps/`,
					cMapPacked: true,
					wasmUrl: `${assetBase}/wasm/`,
				});
				loadingTask = task;
				if (cancelled) {
					void loadingTask.destroy();
					loadingTask = null;
					return;
				}

				const pdf = await task.promise;
				pdfRef.current = pdf;
				if (cancelled) return;
				const total = pdf.numPages;
				if (total === 0) throw new Error("PDF has no pages");
				setNumPages(total);
				setPageImages(Array<string | null>(total).fill(null));
				pageImagesRef.current = Array<string | null>(total).fill(null);

				let lastProgressPercent = 0;
				const updateProgress = (rendered: number) => {
					if (total === 0) return;
					const percent = Math.round((rendered / total) * 100);
					if (percent === lastProgressPercent) return;
					lastProgressPercent = percent;
					startTransition(() => setRenderProgress(percent));
				};

				const renderPage = async (
					pageNumber: number,
					captureRatio = false,
					isMobile = false,
				): Promise<boolean> => {
					if (cancelled) return false;
					const page = await pdf.getPage(pageNumber);
					const baseViewport = page.getViewport({ scale: 1 });
					if (captureRatio && baseViewport.width > 0) {
						const ratio = baseViewport.height / baseViewport.width;
						if (Math.abs(ratio - pageAspectRatio) > 0.02) {
							setPageAspectRatio(ratio);
						}
					}

					const isLandscapePage = baseViewport.width > baseViewport.height;
					const targetPx = isMobile
						? isLandscapePage
							? MOBILE_LANDSCAPE_TARGET_PX
							: MOBILE_PORTRAIT_TARGET_PX
						: isLandscapePage
							? LANDSCAPE_TARGET_PX
							: PORTRAIT_TARGET_PX;
					const scale = Math.min(
						targetPx / baseViewport.width,
						MAX_PIXEL_WIDTH / baseViewport.width,
						MAX_RENDER_SCALE,
					);
					const viewport = page.getViewport({ scale });
					const canvas = document.createElement("canvas");
					canvas.width = Math.floor(viewport.width);
					canvas.height = Math.floor(viewport.height);
					const context = canvas.getContext("2d");
					if (!context) return false;

					const renderTask = page.render({
						canvasContext: context,
						viewport,
						canvas,
						background: "#ffffff",
					});
					activeRenderTaskRef.current = renderTask as PdfRenderTask;
					try {
						await renderTask.promise;
					} catch (error) {
						if ((error as { name?: string } | null)?.name === "RenderingCancelledException") {
							return false;
						}
						throw error;
					} finally {
						if (activeRenderTaskRef.current === renderTask) {
							activeRenderTaskRef.current = null;
						}
					}
					if (cancelled) return false;

					const blob = await new Promise<Blob | null>((resolve) =>
						canvas.toBlob(resolve, "image/webp", isMobile ? 0.85 : 0.93),
					);
					if (!blob || cancelled) return false;
					const url = URL.createObjectURL(blob);
					const previousUrl = blobUrlsRef.current.get(pageNumber);
					if (previousUrl && previousUrl !== url) URL.revokeObjectURL(previousUrl);
					blobUrlsRef.current.set(pageNumber, url);
					notifyPage(pageNumber, url);
					return true;
				};

				renderPageRef.current = renderPage;
				const isMobile =
					containerRef.current !== null &&
					containerRef.current.clientWidth < MOBILE_BREAKPOINT;
				const eagerCount = Math.min(
					isMobile ? MOBILE_INITIAL_EAGER : INITIAL_EAGER_PAGES,
					total,
				);
				for (let pageNumber = 1; pageNumber <= eagerCount; pageNumber++) {
					if (cancelled) break;
					while (isFlippingRef.current && !cancelled) await nextFrame();
					if (cancelled) break;
					const rendered = await renderPage(
						pageNumber,
						pageNumber === 1,
						isMobile,
					);
					if (!rendered && !cancelled) {
						pageNumber--;
						continue;
					}
					updateProgress(pageNumber);
					await nextFrame();
				}

				if (!cancelled) {
					setWindowRenderReady(true);
					startTransition(() => setRenderProgress(100));
				}
			} catch (error) {
				if (!cancelled) {
					setLoadError("Gagal memuat PDF. Silakan coba lagi.");
					console.warn("[CleanFlipbookReader] load error", error);
				}
			}
		})();

		return () => {
			cancelled = true;
			pdfRef.current = null;
			renderPageRef.current = null;
			activeRenderTaskRef.current?.cancel();
			activeRenderTaskRef.current = null;
			void loadingTask?.destroy();
			loadingTask = null;
		};
	}, [pdfUrl, pdfData, notifyPage, onBookLoadStart]); // eslint-disable-line react-hooks/exhaustive-deps -- pageAspectRatio is captured only for the initial ratio comparison

	useEffect(() => {
		const urls = blobUrlsRef.current;
		return () => {
			urls.forEach((url) => URL.revokeObjectURL(url));
			urls.clear();
		};
	}, []);

	useEffect(() => {
		if (!windowRenderReady || !pdfRef.current || !renderPageRef.current) return;
		let cancelled = false;
		const renderPage = renderPageRef.current;
		const windowSize = isMobileViewport
			? MOBILE_RENDER_WINDOW
			: DESKTOP_RENDER_WINDOW;
		const halfWindow = Math.floor(windowSize / 2);
		const startPage = Math.max(1, currentPage + 1 - halfWindow);
		const endPage = Math.min(numPages, currentPage + 1 + halfWindow);

		void (async () => {
			for (let pageNumber = startPage; pageNumber <= endPage; pageNumber++) {
				if (cancelled) break;
				if (blobUrlsRef.current.has(pageNumber)) continue;
				while (isFlippingRef.current && !cancelled) await nextFrame();
				if (cancelled) break;
				const rendered = await renderPage(pageNumber, false, isMobileViewport);
				if (!rendered && !cancelled) {
					pageNumber--;
					continue;
				}
				await nextFrame();
			}
		})();

		queueMicrotask(() => {
			if (cancelled) return;
			for (const [pageNumber, url] of blobUrlsRef.current.entries()) {
				if (pageNumber < startPage || pageNumber > endPage) {
					URL.revokeObjectURL(url);
					blobUrlsRef.current.delete(pageNumber);
					notifyPage(pageNumber, null);
				}
			}
		});

		return () => {
			cancelled = true;
		};
	}, [
		currentPage,
		isMobileViewport,
		numPages,
		notifyPage,
		pdfUrl,
		windowRenderReady,
	]);

	// activeRenderTaskRef, isFlippingRef, and pdfRef stay private: cancellation
	// policy, flip gating, and blob lifetime are owned here, so a caller cannot
	// reach around this module and start a second render pipeline.
	return {
		clearHiRes,
		handleChangeState,
		hiResImages,
		loadError,
		numPages,
		pageAspectRatio,
		pageImages,
		pageRegistry,
		renderProgress,
		requestHiRes,
	};
}
