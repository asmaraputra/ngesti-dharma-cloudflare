import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	type ReactNode,
} from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	FlipbookNormalView,
	type FlipBookHandle,
} from "./FlipbookNormalView";
import { FlipbookZoomView } from "./FlipbookZoomView";
import { MobilePageReader } from "./MobilePageReader";
import {
	computeFitWidthLayout,
	computeLayout,
	INLINE_ZOOM_STEPS,
	MOBILE_BREAKPOINT,
	type FitMode,
} from "./book-reader-layout";
import { nextSpreadPage, prevSpreadPage } from "./flipbook-spread";
import { useBookPageRendering } from "./useBookPageRendering";

function clampPage(page: number, numPages: number): number {
	if (numPages <= 0) return Math.max(0, page);
	return Math.max(0, Math.min(numPages - 1, page));
}

interface CleanFlipbookReaderProps {
	pdfUrl: string;
	pdfData: ArrayBuffer | Uint8Array;
	title: string;
	initialPage?: number;
	onPageChange?: (page: number, totalPages: number) => void;
	extraToolbarSlot?: ReactNode;
}

export function CleanFlipbookReader({
	pdfUrl,
	pdfData,
	initialPage = 0,
	onPageChange,
	extraToolbarSlot,
}: CleanFlipbookReaderProps) {
	const [currentPage, setCurrentPage] = useState(() => Math.max(0, initialPage));
	const [isZoomed, setIsZoomed] = useState(false);
	const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
	// Inline zoom level for the in-page "Perbesar / Perkecil" controls.
	// Index into INLINE_ZOOM_STEPS so we get fixed, predictable steps and
	// straightforward disable logic at the boundaries.
	const [zoomStepIdx, setZoomStepIdx] = useState(0);
	const [fitMode, setFitMode] = useState<FitMode>("page");
	// Ref to track the previous initialPage so we can detect prop changes.
	const prevInitialPageRef = useRef(initialPage);

	const flipBookRef = useRef<FlipBookHandle>(null);
	const containerRef = useRef<HTMLDivElement>(null);

	// Hi-res re-rasterisation for the overlay is owned by useBookPageRendering.
	// clearHiRes is bound below, once the hook has been called.
	const clearHiResRef = useRef<() => void>(() => undefined);
	const handleBookLoadStart = useCallback(() => {
		clearHiResRef.current();
		setIsZoomed(false);
	}, []);

	// Sync currentPage whenever initialPage changes (e.g. user navigates to a
	// different book while the reader stays mounted). useState only applies the
	// initial value once; without this sync the reader would open at the wrong
	// page or attempt to flip beyond the new book's page count.
	useEffect(() => {
		if (initialPage !== prevInitialPageRef.current) {
			prevInitialPageRef.current = initialPage;
			setCurrentPage(Math.max(0, initialPage));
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
	} = useBookPageRendering({
		pdfUrl,
		pdfData,
		containerRef,
		currentPage,
		isMobileViewport,
		onBookLoadStart: handleBookLoadStart,
	});
	// handleBookLoadStart fires from inside the hook, before `clearHiRes` is in
	// scope, so it reaches it through this ref.
	clearHiResRef.current = clearHiRes;
	// Clamp currentPage once the PDF's real numPages is known, without clamping
	// prematurely against the previous book's numPages during a book switch.
	useEffect(() => {
		if (numPages <= 0) return;
		setCurrentPage((prev) => {
			const clamped = clampPage(prev, numPages);
			return clamped === prev ? prev : clamped;
		});
	}, [numPages]);

	const safeCurrentPage = clampPage(currentPage, numPages);

	const { isTwoPage, pageWidth, pageHeight } = useMemo(
		() =>
			fitMode === "width"
				? computeFitWidthLayout(containerSize.width, pageAspectRatio)
				: computeLayout(containerSize.width, containerSize.height, pageAspectRatio),
		[fitMode, containerSize.width, containerSize.height, pageAspectRatio],
	);

	const handleFlip = useCallback(
		(page: number) => {
			setCurrentPage(page);
			onPageChange?.(page, numPages);
		},
		[numPages, onPageChange],
	);

	// Navigation steps by one spread using spreadRange so odd-page endings and
	// odd currentPage values (e.g. preserved from portrait mode) advance cleanly.
	const flipNext = useCallback(() => {
		if (numPages <= 0) return;
		flipBookRef.current
			?.pageFlip()
			?.turnToPage(nextSpreadPage(safeCurrentPage, numPages, isTwoPage));
	}, [safeCurrentPage, numPages, isTwoPage]);

	const flipPrev = useCallback(() => {
		if (numPages <= 0) return;
		flipBookRef.current
			?.pageFlip()
			?.turnToPage(prevSpreadPage(safeCurrentPage, numPages, isTwoPage));
	}, [safeCurrentPage, numPages, isTwoPage]);

	// Mobile-safe navigation. The desktop flip*/jumpToPage helpers above call
	// `flipBookRef.current?.pageFlip()`, which only exists when HTMLFlipBook
	// is mounted. On mobile we mount MobilePageReader instead, so navigation
	// goes through plain `setCurrentPage` and we still notify `onPageChange`
	// so progress persistence + URL sync keep working.
	const goPrev = useCallback(() => {
		setCurrentPage((p) => {
			const n = Math.max(0, clampPage(p, numPages) - 1);
			onPageChange?.(n, numPages);
			return n;
		});
	}, [numPages, onPageChange]);
	const goNext = useCallback(() => {
		setCurrentPage((p) => {
			const n = clampPage(clampPage(p, numPages) + 1, numPages);
			onPageChange?.(n, numPages);
			return n;
		});
	}, [numPages, onPageChange]);
	const goTo = useCallback(
		(page: number) => {
			setCurrentPage(() => {
				const n = clampPage(page, numPages);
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
			const clamped = clampPage(page, numPages);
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

	// Inline (in-place) zoom for the bottom toolbar. Applied to the book
	// wrapper via CSS transform; we keep page-flip's internal coordinates
	// untouched (a real width/height change would force-remount the book).
	const inlineScale = INLINE_ZOOM_STEPS[zoomStepIdx];

	useEffect(() => {
		if (!isZoomed && inlineScale === 1) clearHiRes();
	}, [isZoomed, inlineScale, clearHiRes]);
	useEffect(() => () => clearHiRes(), [clearHiRes]);
	const canInlineZoomIn = zoomStepIdx < INLINE_ZOOM_STEPS.length - 1;
	const canInlineZoomOut = zoomStepIdx > 0;
	const inlineZoomIn = useCallback(() => {
		setZoomStepIdx((i) => Math.min(i + 1, INLINE_ZOOM_STEPS.length - 1));
	}, []);
	const inlineZoomOut = useCallback(() => {
		setZoomStepIdx((i) => Math.max(i - 1, 0));
	}, []);


	const toggleFitMode = useCallback(() => {
		setZoomStepIdx(0);
		setFitMode((mode) => (mode === "page" ? "width" : "page"));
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
				if (isMobileViewport) goPrev();
				else flipPrev();
			} else if (e.key === "ArrowRight") {
				e.preventDefault();
				if (isMobileViewport) goNext();
				else flipNext();
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [isZoomed, isMobileViewport, goNext, goPrev, flipNext, flipPrev, exitZoom]);

	const firstPageReady = isReady;
	const isRendering = pageImages.length > 0 && renderProgress < 100;
	const layoutReady = containerSize.width > 0;

	if (loadError) {
		return (
			<div ref={containerRef} className="flex h-full items-center justify-center bg-[#6e6e6e]">
				<div className="flex flex-col items-center gap-3 text-white">
					<AlertCircle className="h-10 w-10 text-red-400" />
					<p className="text-sm">{loadError}</p>
					<Button variant="secondary" onClick={retry}>Coba Lagi</Button>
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
						currentPage={safeCurrentPage}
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
						currentPage={safeCurrentPage}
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
						fitMode={fitMode}
						onToggleFitMode={toggleFitMode}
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
					currentPage={safeCurrentPage}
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
