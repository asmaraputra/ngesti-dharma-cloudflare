import {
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
} from "./FlipbookNormalView";
import { FlipbookZoomView } from "./FlipbookZoomView";
import { MobilePageReader } from "./MobilePageReader";
import {
	computeLayout,
	INLINE_ZOOM_STEPS,
	MOBILE_BREAKPOINT,
	nextFrame,
} from "./book-reader-layout";
import { useBookPageRendering } from "./useBookPageRendering";

interface CleanFlipbookReaderProps {
	pdfUrl: string;
	pdfData: ArrayBuffer | Uint8Array;
	title: string;
	initialPage?: number;
	onPageChange?: (page: number, totalPages: number) => void;
	extraToolbarSlot?: ReactNode;
}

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
// Re-render threshold: if the requested zoom factor differs from the last
// cached factor by more than this delta, evict the cache and re-render.
// 0.2 catches the toolbar zoom steps (1 → 1.5 → 2 → 2.5 → 3) without
// firing on every pinch micro-delta.
const ZOOM_CACHE_INVALIDATE_DELTA = 0.2;
export function CleanFlipbookReader({
	pdfUrl,
	pdfData,
	initialPage = 0,
	onPageChange,
	extraToolbarSlot,
}: CleanFlipbookReaderProps) {
	const [currentPage, setCurrentPage] = useState(initialPage);
	const [isZoomed, setIsZoomed] = useState(false);
	const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
	// Inline zoom level for the in-page "Perbesar / Perkecil" controls.
	// Index into INLINE_ZOOM_STEPS so we get fixed, predictable steps and
	// straightforward disable logic at the boundaries.
	const [zoomStepIdx, setZoomStepIdx] = useState(0);
	// Ref to track the previous initialPage so we can detect prop changes.
	const prevInitialPageRef = useRef(initialPage);

	const flipBookRef = useRef<FlipBookHandle>(null);
	const containerRef = useRef<HTMLDivElement>(null);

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
	const clearHiRes = useCallback(() => {
		hiResRenderTaskRef.current?.cancel();
		hiResRenderTaskRef.current = null;
		hiResRequestedRef.current.clear();
		hiResZoomFactorsRef.current.clear();
		hiResBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
		hiResBlobUrlsRef.current.clear();
		setHiResImages(new Map());
	}, []);
	const handleBookLoadStart = useCallback(() => {
		clearHiRes();
		setIsZoomed(false);
	}, [clearHiRes]);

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

	const isMobileViewport =
		containerSize.width > 0 && containerSize.width < MOBILE_BREAKPOINT;
	const {
		activeRenderTaskRef,
		handleChangeState,
		isFlippingRef,
		loadError,
		numPages,
		pageAspectRatio,
		pageImages,
		pageRegistry,
		pdfRef,
		renderProgress,
	} = useBookPageRendering({
		pdfUrl,
		pdfData,
		containerRef,
		currentPage,
		isMobileViewport,
		onBookLoadStart: handleBookLoadStart,
	});
	const { isTwoPage, pageWidth, pageHeight } = useMemo(
		() =>
			computeLayout(containerSize.width, containerSize.height, pageAspectRatio),
		[containerSize.width, containerSize.height, pageAspectRatio],
	);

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
			}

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
						hiResRequestedRef.current.delete(pageNum);
					}
				}
			})();
		},
		[activeRenderTaskRef, isFlippingRef, pdfRef],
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
