import {
	startTransition,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import type { RefObject } from "react";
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
} from "./book-reader-layout";

import type {
	PDFDocumentProxy,
	RenderTask,
} from "pdfjs-dist";

interface ActiveRenderTask {
	cancel: () => void;
}

interface RenderOperation {
	cancelled: boolean;
	task: ActiveRenderTask | null;
}

interface StandardRaster {
	url: string;
	width: number;
	isMobile: boolean;
}

type PdfDocumentHandle = Pick<PDFDocumentProxy, "numPages" | "getPage">;

type PdfRenderTask = Pick<RenderTask, "cancel" | "promise">;

interface UseBookPageRenderingOptions {
	pdfUrl: string;
	pdfData: ArrayBuffer | Uint8Array;
	containerRef: RefObject<HTMLDivElement | null>;
	currentPage: number;
	isMobileViewport: boolean;
	onBookLoadStart: () => void;
}

async function preloadBlobForSwap(url: string): Promise<void> {
	if (typeof Image !== "function") return;
	try {
		const img = new Image();
		if (typeof img.decode !== "function") return;
		img.src = url;
		await img.decode();
	} catch {
		// Decode is best-effort so fake or unsupported URLs never block swaps.
	}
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
	const [loadAttempt, setLoadAttempt] = useState(0);
	const retry = useCallback(() => setLoadAttempt((attempt) => attempt + 1), []);
	const [renderProgress, setRenderProgress] = useState(0);
	const [windowRenderReady, setWindowRenderReady] = useState(false);
	const [pageAspectRatio, setPageAspectRatio] = useState(DEFAULT_PAGE_RATIO);

	const [isReady, setIsReady] = useState(false);
	const [hiResImages, setHiResImages] = useState<Map<number, string>>(() => new Map());
	const hiResBlobUrlsRef = useRef<Map<number, string>>(new Map());
	const hiResWidthsRef = useRef<Map<number, number>>(new Map());
	const hiResOperationRef = useRef<(RenderOperation & {
		pages: number[];
		width: number;
		pdf: PdfDocumentHandle;
	}) | null>(null);
	const blobUrlsRef = useRef<Map<number, StandardRaster>>(new Map());
	const pdfRef = useRef<PdfDocumentHandle | null>(null);
	const renderPageRef = useRef<((page: number, mobile: boolean, operation: RenderOperation) => Promise<boolean>) | null>(null);
	const pageImagesRef = useRef<Array<string | null>>([]);
	const pageSubscribersRef = useRef<Map<number, PageSrcSubscriber>>(new Map());
	const isFlippingRef = useRef(false);
	const pendingNotifiesRef = useRef<Array<[number, string]>>([]);
	const documentGenerationRef = useRef(0);
	const activeRenderTaskRef = useRef<ActiveRenderTask | null>(null);

	const notifyPage = useCallback((pageNumber: number, url: string | null) => {
		const generation = documentGenerationRef.current;
		if (isFlippingRef.current && url !== null) {
			pendingNotifiesRef.current.push([pageNumber, url]);
			return;
		}
		pageImagesRef.current[pageNumber - 1] = url;
		pageSubscribersRef.current.get(pageNumber)?.(url);
		startTransition(() => {
			setPageImages((previous) => {
				if (generation !== documentGenerationRef.current ||
					(blobUrlsRef.current.get(pageNumber)?.url ?? null) !== url ||
					previous[pageNumber - 1] === url) return previous;
				const next = previous.slice();
				next[pageNumber - 1] = url;
				return next;
			});
		});
	}, []);

	const flushPendingNotifies = useCallback(() => {
		const queued = pendingNotifiesRef.current;
		pendingNotifiesRef.current = [];
		const generation = documentGenerationRef.current;
		let index = 0;
		const step = () => {
			if (generation !== documentGenerationRef.current) return;
			const end = Math.min(index + 4, queued.length);
			for (; index < end; index++) {
				const [pageNumber, url] = queued[index];
				if (blobUrlsRef.current.get(pageNumber)?.url === url) notifyPage(pageNumber, url);
			}
			if (index < queued.length) window.requestAnimationFrame(step);
		};
		step();
	}, [notifyPage]);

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

	const clearHiRes = useCallback(() => {
		const operation = hiResOperationRef.current;
		if (operation) {
			operation.cancelled = true;
			operation.task?.cancel();
		}
		hiResOperationRef.current = null;
		hiResWidthsRef.current.clear();
		hiResBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
		hiResBlobUrlsRef.current.clear();
		setHiResImages(new Map());
	}, []);

	const requestHiRes = useCallback(
		(pages: number[], zoomFactor: number, pageWidth: number) => {
			const pdf = pdfRef.current;
			if (!pdf) return;
			const visible = [...new Set(pages.filter((page) => page >= 1 && page <= pdf.numPages))];
			if (visible.length === 0) {
				clearHiRes();
				return;
			}
			const requestedWidth = Math.ceil(pageWidth * zoomFactor * (window.devicePixelRatio || 1));
			if (!(requestedWidth > 0)) return;
			let evicted = false;
			for (const [page, url] of hiResBlobUrlsRef.current) {
				if (visible.includes(page)) continue;
				URL.revokeObjectURL(url);
				hiResBlobUrlsRef.current.delete(page);
				hiResWidthsRef.current.delete(page);
				evicted = true;
			}
			if (evicted) setHiResImages(new Map(hiResBlobUrlsRef.current));
			const previous = hiResOperationRef.current;
			if (previous && previous.pdf === pdf && previous.width === requestedWidth &&
				previous.pages.length === visible.length && visible.every((page) => previous.pages.includes(page))) return;
			if (previous) {
				previous.cancelled = true;
				previous.task?.cancel();
			}
			const todo = visible.filter((page) => Math.max(
				hiResWidthsRef.current.get(page) ?? 0,
				blobUrlsRef.current.get(page)?.width ?? 0,
			) < requestedWidth);
			if (todo.length === 0) {
				hiResOperationRef.current = null;
				return;
			}
			const operation = { cancelled: false, task: null as ActiveRenderTask | null, pages: visible, width: requestedWidth, pdf };
			hiResOperationRef.current = operation;
			const ownsRequest = () => !operation.cancelled && hiResOperationRef.current === operation && pdfRef.current === pdf;
			activeRenderTaskRef.current?.cancel();
			void (async () => {
				try {
					for (const pageNumber of todo) {
						while (isFlippingRef.current && ownsRequest()) await nextFrame();
						if (!ownsRequest()) return;
						try {
							const page = await pdf.getPage(pageNumber);
							if (!ownsRequest()) return;
							const baseViewport = page.getViewport({ scale: 1 });
							if (baseViewport.width <= 0) continue;
							const scale = Math.min(requestedWidth / baseViewport.width,
								MAX_HI_RES_PIXEL_WIDTH / baseViewport.width, MAX_HI_RES_RENDER_SCALE);
							const viewport = page.getViewport({ scale });
							const width = Math.floor(viewport.width);
							if (Math.max(hiResWidthsRef.current.get(pageNumber) ?? 0,
								blobUrlsRef.current.get(pageNumber)?.width ?? 0) >= width) continue;
							const canvas = document.createElement("canvas");
							canvas.width = width;
							canvas.height = Math.floor(viewport.height);
							const context = canvas.getContext("2d");
							if (!context) continue;
							const renderTask = page.render({ canvasContext: context, viewport, canvas, background: "#ffffff" });
							operation.task = renderTask as PdfRenderTask;
							try {
								await renderTask.promise;
							} finally {
								if (operation.task === renderTask) operation.task = null;
							}
							if (!ownsRequest()) return;
							const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.95));
							if (!blob || !ownsRequest()) continue;
							if (Math.max(hiResWidthsRef.current.get(pageNumber) ?? 0,
								blobUrlsRef.current.get(pageNumber)?.width ?? 0) >= width) continue;
							const url = URL.createObjectURL(blob);
							const oldUrl = hiResBlobUrlsRef.current.get(pageNumber);
							if (oldUrl !== undefined || blobUrlsRef.current.has(pageNumber)) {
								await preloadBlobForSwap(url);
								if (!ownsRequest()) {
									URL.revokeObjectURL(url);
									return;
								}
								if (Math.max(hiResWidthsRef.current.get(pageNumber) ?? 0,
									blobUrlsRef.current.get(pageNumber)?.width ?? 0) >= width) {
									URL.revokeObjectURL(url);
									continue;
								}
							}
							const latestOldUrl = hiResBlobUrlsRef.current.get(pageNumber);
							if (latestOldUrl) URL.revokeObjectURL(latestOldUrl);
							hiResBlobUrlsRef.current.set(pageNumber, url);
							hiResWidthsRef.current.set(pageNumber, width);
							setHiResImages((images) => {
								if (pdfRef.current !== pdf || hiResBlobUrlsRef.current.get(pageNumber) !== url) return images;
								const next = new Map(images);
								next.set(pageNumber, url);
								return next;
							});
						} catch (error) {
							if ((error as { name?: string } | null)?.name !== "RenderingCancelledException" && ownsRequest()) {
								console.warn(`[useBookPageRendering] hi-res render failed for page ${pageNumber}`, error);
							}
						}
					}
				} finally {
					if (hiResOperationRef.current === operation) hiResOperationRef.current = null;
				}
			})();
		},
		[clearHiRes],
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

		const generation = ++documentGenerationRef.current;
		pendingNotifiesRef.current = [];
		isFlippingRef.current = false;
		clearHiRes();
		setIsReady(false);

		setLoadError(null);
		setPageImages([]);
		setNumPages(0);
		setRenderProgress(0);
		setWindowRenderReady(false);
		setPageAspectRatio(DEFAULT_PAGE_RATIO);
		pageImagesRef.current = [];
		blobUrlsRef.current.forEach(({ url }) => URL.revokeObjectURL(url));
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
				if (cancelled) return;
				pdfRef.current = pdf;
				const total = pdf.numPages;
				if (total === 0) throw new Error("PDF has no pages");
				setNumPages(total);
				setPageImages(Array<string | null>(total).fill(null));
				pageImagesRef.current = Array<string | null>(total).fill(null);

				// Page one owns layout metadata, not the restored reading position.
				const firstPage = await pdf.getPage(1);
				if (cancelled) return;
				const firstViewport = firstPage.getViewport({ scale: 1 });
				if (firstViewport.width > 0) setPageAspectRatio(firstViewport.height / firstViewport.width);

				const renderPage = async (
					pageNumber: number,
					isMobile: boolean,
					operation: RenderOperation,
				): Promise<boolean> => {
					const ownsWindow = () => !cancelled && !operation.cancelled && pdfRef.current === pdf;
					if (!ownsWindow()) return false;
					const cached = blobUrlsRef.current.get(pageNumber);
					if (cached && (isMobile || !cached.isMobile)) return true;
					const page = pageNumber === 1 ? firstPage : await pdf.getPage(pageNumber);
					if (!ownsWindow()) return false;
					const baseViewport = page.getViewport({ scale: 1 });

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
					if (cached && cached.width >= Math.floor(viewport.width)) {
						if (!isMobile) cached.isMobile = false;
						return true;
					}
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
					operation.task = renderTask as PdfRenderTask;
					try {
						await renderTask.promise;
					} catch (error) {
						if ((error as { name?: string } | null)?.name === "RenderingCancelledException") {
							return false;
						}
						throw error;
					} finally {
						if (operation.task === renderTask) operation.task = null;
						if (activeRenderTaskRef.current === renderTask) {
							activeRenderTaskRef.current = null;
						}
					}
					if (!ownsWindow()) return false;

					const blob = await new Promise<Blob | null>((resolve) =>
						canvas.toBlob(resolve, "image/webp", isMobile ? 0.85 : 0.93),
					);
					if (!blob || !ownsWindow()) return false;
					const previousRaster = blobUrlsRef.current.get(pageNumber);
					if (previousRaster && previousRaster.width >= canvas.width) return true;
					const url = URL.createObjectURL(blob);
					if (previousRaster) {
						await preloadBlobForSwap(url);
						const latestRaster = blobUrlsRef.current.get(pageNumber);
						if (!ownsWindow()) {
							URL.revokeObjectURL(url);
							return false;
						}
						if (latestRaster && latestRaster.width >= canvas.width) {
							URL.revokeObjectURL(url);
							return true;
						}
						if (latestRaster) URL.revokeObjectURL(latestRaster.url);
					}
					blobUrlsRef.current.set(pageNumber, { url, width: canvas.width, isMobile });
					notifyPage(pageNumber, url);
					const hiResUrl = hiResBlobUrlsRef.current.get(pageNumber);
					if (hiResUrl && (hiResWidthsRef.current.get(pageNumber) ?? 0) <= canvas.width) {
						URL.revokeObjectURL(hiResUrl);
						hiResBlobUrlsRef.current.delete(pageNumber);
						hiResWidthsRef.current.delete(pageNumber);
						setHiResImages(new Map(hiResBlobUrlsRef.current));
					}
					return true;
				};

				renderPageRef.current = renderPage;
				setWindowRenderReady(true);
			} catch (error) {
				if (!cancelled) {
					setLoadError("Gagal memuat PDF. Silakan coba lagi.");
					console.warn("[CleanFlipbookReader] load error", error);
				}
			}
		})();

		return () => {
			cancelled = true;
			documentGenerationRef.current = generation + 1;
			pendingNotifiesRef.current = [];
			clearHiRes();
			pdfRef.current = null;
			renderPageRef.current = null;
			activeRenderTaskRef.current?.cancel();
			activeRenderTaskRef.current = null;
			void loadingTask?.destroy();
			loadingTask = null;
		};
	}, [pdfUrl, pdfData, notifyPage, onBookLoadStart, clearHiRes, loadAttempt]);

	useEffect(() => {
		const urls = blobUrlsRef.current;
		return () => {
			urls.forEach(({ url }) => URL.revokeObjectURL(url));
			urls.clear();
		};
	}, []);

	useEffect(() => {
		if (!windowRenderReady || !pdfRef.current || !renderPageRef.current) return;
		const operation: RenderOperation = { cancelled: false, task: null };
		const renderPage = renderPageRef.current;
		const mobile = isMobileViewport || (containerRef.current !== null &&
			containerRef.current.clientWidth > 0 && containerRef.current.clientWidth < MOBILE_BREAKPOINT);
		const windowSize = mobile
			? MOBILE_RENDER_WINDOW
			: DESKTOP_RENDER_WINDOW;
		const page = Math.max(1, Math.min(numPages, currentPage + 1));
		const halfWindow = Math.floor(windowSize / 2);
		const startPage = Math.max(1, page - halfWindow);
		const endPage = Math.min(numPages, page + halfWindow);
		const priority = [page, page + 1].filter((number) => number <= numPages);
		const queue = [...priority];
		for (let number = startPage; number <= endPage; number++) {
			if (!priority.includes(number)) queue.push(number);
		}
		const eagerCount = Math.min(mobile ? MOBILE_INITIAL_EAGER : INITIAL_EAGER_PAGES, queue.length);

		void (async () => {
			try {
				for (let index = 0; index < queue.length; index++) {
					while ((isFlippingRef.current || hiResOperationRef.current !== null) && !operation.cancelled) await nextFrame();
					if (operation.cancelled) return;
					const pageNumber = queue[index];
					const rendered = await renderPage(pageNumber, mobile, operation);
					if (operation.cancelled) return;
					if (rendered) {
						if (pageNumber === page) setIsReady(true);
						const percent = Math.min(100, Math.round(((index + 1) / eagerCount) * 100));
						startTransition(() => setRenderProgress((previous) => Math.max(previous, percent)));
					} else {
						index--;
					}
					await nextFrame();
				}
			} catch (error) {
				if (!operation.cancelled) {
					setLoadError("Gagal memuat PDF. Silakan coba lagi.");
					console.warn("[useBookPageRendering] standard render failed", error);
				}
			}
		})();

		queueMicrotask(() => {
			if (operation.cancelled) return;
			for (const [pageNumber, raster] of blobUrlsRef.current.entries()) {
				if (pageNumber < startPage || pageNumber > endPage) {
					URL.revokeObjectURL(raster.url);
					blobUrlsRef.current.delete(pageNumber);
					notifyPage(pageNumber, null);
				}
			}
		});

		return () => {
			operation.cancelled = true;
			operation.task?.cancel();
			if (activeRenderTaskRef.current === operation.task) activeRenderTaskRef.current = null;
		};
	}, [
		currentPage,
		isMobileViewport,
		numPages,
		notifyPage,
		pdfUrl,
		pdfData,
		windowRenderReady,
		containerRef,
	]);

	// activeRenderTaskRef, isFlippingRef, and pdfRef stay private: cancellation
	// policy, flip gating, and blob lifetime are owned here, so a caller cannot
	// reach around this module and start a second render pipeline.
	return {
		clearHiRes,
		handleChangeState,
		hiResImages,
		isReady,
		loadError,
		numPages,
		pageAspectRatio,
		pageImages,
		pageRegistry,
		renderProgress,
		requestHiRes,
		retry,
	};
}
