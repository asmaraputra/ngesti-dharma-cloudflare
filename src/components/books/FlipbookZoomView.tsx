import {
	forwardRef,
	memo,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	type ReactNode,
} from "react";
import HTMLFlipBook from "react-pageflip";
import {
	ChevronLeft,
	ChevronRight,
	Loader2,
	RotateCcw,
	X,
	ZoomIn,
	ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FlipbookZoomViewProps {
	pageImages: Array<string | null>;
	currentPage: number;
	numPages: number;
	/**
	 * Size of the reader's outer container. ZoomView computes its own layout
	 * from this — distinct from the normal view because we don't reserve the
	 * 44px bottom toolbar (zoom toolbar floats over the book) and we use a
	 * larger two-page-mode threshold so portrait monitors don't squeeze.
	 */
	containerSize: { width: number; height: number };
	/** Real aspect ratio (h/w) from the PDF's first page. */
	pageAspectRatio: number;
	onFlip: (page: number) => void;
	onChangeState?: (state: string) => void;
	onExitZoom: () => void;
	extraToolbarSlot?: ReactNode;
}

interface FlipBookHandle {
	pageFlip: () => {
		flipNext: () => void;
		flipPrev: () => void;
		turnToPage: (page: number) => void;
		getCurrentPageIndex: () => number;
		getPageCount: () => number;
	};
}

const DEFAULT_PAGE_RATIO = 1.41; // A4-ish height/width
const ZOOM_PAD = 32;
const TWO_PAGE_THRESHOLD = 800;
const LANDSCAPE_RATIO_THRESHOLD = 1.0;
// Zoom levels for the in-place "Perbesar/Perkecil" controls inside the
// fullscreen overlay. We allow more headroom (up to 3×) than the inline
// zoom in the normal view because the overlay has the entire reader
// surface to itself — plenty of room for an oversize book.
const ZOOM_LEVELS = [1, 1.25, 1.5, 2, 2.5, 3] as const;
// Zoom levels that trigger a physical re-layout at higher resolution instead
// of a CSS transform scale. 3× is intentionally excluded — at that point the
// page dimensions would be so large (3× viewport) that rendering and layout
// cost outweigh the sharpness benefit, and the CSS scale path is acceptable.
const CRISP_ZOOM_THRESHOLD = 3; // ZOOM_LEVELS index that is allowed to be blurry

interface Layout {
	isTwoPage: boolean;
	pageWidth: number;
	pageHeight: number;
}

function computeZoomLayout(
	W: number,
	H: number,
	pageAspectRatio: number = DEFAULT_PAGE_RATIO,
): Layout {
	if (!W) return { isTwoPage: false, pageWidth: 480, pageHeight: 677 };
	const availW = Math.max(400, W - ZOOM_PAD * 2);
	const availH = Math.max(500, H - ZOOM_PAD * 2);
	const isLandscape = pageAspectRatio < LANDSCAPE_RATIO_THRESHOLD;
	const isTwoPage = !isLandscape && availW >= TWO_PAGE_THRESHOLD;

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

interface ZoomFlipPageProps {
	pageNumber: number;
	src: string | null;
}

/**
 * Per-page leaf. Reads its image source directly from a prop — when a
 * sibling page renders, only that leaf re-renders (memoized on src). The
 * parent's `pageElements` array is built fresh each render, but with
 * `renderOnlyPageLengthChange={true}` on HTMLFlipBook, page-flip ignores
 * child updates so the visible animation never stutters.
 */
const ZoomFlipPage = memo(
	forwardRef<HTMLDivElement, ZoomFlipPageProps>(function ZoomFlipPage(
		{ pageNumber, src },
		ref,
	) {
		return (
			<div ref={ref} className="relative overflow-hidden bg-white">
				{src ? (
					<img
						src={src}
						alt={`Halaman ${pageNumber}`}
						className="block h-full w-full object-contain select-none"
						draggable={false}
						loading="eager"
						decoding="async"
					/>
				) : (
					<div className="flex h-full w-full items-center justify-center bg-white">
						<Loader2 className="h-6 w-6 animate-spin text-neutral-400" />
					</div>
				)}
			</div>
		);
	}),
);
ZoomFlipPage.displayName = "ZoomFlipPage";

export const FlipbookZoomView = memo(function FlipbookZoomView({
	pageImages,
	currentPage,
	numPages,
	containerSize,
	pageAspectRatio,
	onFlip,
	onChangeState,
	onExitZoom,
	extraToolbarSlot,
}: FlipbookZoomViewProps) {
	const flipBookRef = useRef<FlipBookHandle>(null);
	const scrollContainerRef = useRef<HTMLDivElement>(null);
	const [zoomStepIdx, setZoomStepIdx] = useState(0);
	// Track active drag-to-pan so we can show the right cursor and preserve
	// pointer capture for moves that leave the container while dragging.
	const panStateRef = useRef<{
		active: boolean;
		pointerId: number;
		startX: number;
		startY: number;
		startScrollLeft: number;
		startScrollTop: number;
	} | null>(null);
	const [isPanning, setIsPanning] = useState(false);

	const zoomScale = ZOOM_LEVELS[zoomStepIdx];
	const canZoomIn = zoomStepIdx < ZOOM_LEVELS.length - 1;
	const canZoomOut = zoomStepIdx > 0;

	const handleZoomIn = useCallback(() => {
		setZoomStepIdx((i) => Math.min(i + 1, ZOOM_LEVELS.length - 1));
	}, []);
	const handleZoomOut = useCallback(() => {
		setZoomStepIdx((i) => Math.max(i - 1, 0));
	}, []);
	const handleZoomReset = useCallback(() => setZoomStepIdx(0), []);

	// Re-center the scroll position when zoom changes so the book stays
	// visually anchored. Without this, the scroll resets to top-left of the
	// inflated bounding box — jarring because the user expects the page they
	// were reading to stay roughly where it was.
	useEffect(() => {
		const el = scrollContainerRef.current;
		if (!el) return;
		requestAnimationFrame(() => {
			el.scrollTo({
				left: (el.scrollWidth - el.clientWidth) / 2,
				top: (el.scrollHeight - el.clientHeight) / 2,
			});
		});
	}, [zoomStepIdx]);

	// Mouse drag = pan (move the view). The user requested this explicitly:
	// in fullscreen the mouse should slide the book around, NOT flip pages.
	// Page flips are reachable via the toolbar chevrons, keyboard arrows, or
	// touch swipe on mobile. We pair this with `useMouseEvents={false}` on
	// HTMLFlipBook so corner drag never hijacks the pointer.
	const handlePanPointerDown = useCallback((e: React.PointerEvent) => {
		// Only primary mouse / touch / pen — ignore right-click, middle-click,
		// and clicks landing on a real interactive control inside the stage.
		if (e.button !== 0 && e.pointerType === "mouse") return;
		const target = e.target as HTMLElement | null;
		if (target?.closest("button, a, input, select, textarea")) return;
		const el = scrollContainerRef.current;
		if (!el) return;
		el.setPointerCapture(e.pointerId);
		panStateRef.current = {
			active: true,
			pointerId: e.pointerId,
			startX: e.clientX,
			startY: e.clientY,
			startScrollLeft: el.scrollLeft,
			startScrollTop: el.scrollTop,
		};
		setIsPanning(true);
	}, []);

	const handlePanPointerMove = useCallback((e: React.PointerEvent) => {
		const state = panStateRef.current;
		if (!state?.active || state.pointerId !== e.pointerId) return;
		const el = scrollContainerRef.current;
		if (!el) return;
		el.scrollLeft = state.startScrollLeft - (e.clientX - state.startX);
		el.scrollTop = state.startScrollTop - (e.clientY - state.startY);
	}, []);

	const handlePanPointerUp = useCallback((e: React.PointerEvent) => {
		const state = panStateRef.current;
		if (!state?.active || state.pointerId !== e.pointerId) return;
		const el = scrollContainerRef.current;
		el?.releasePointerCapture(e.pointerId);
		panStateRef.current = null;
		setIsPanning(false);
	}, []);

	const { isTwoPage, pageWidth, pageHeight } = useMemo(
		() =>
			computeZoomLayout(
				containerSize.width,
				containerSize.height,
				pageAspectRatio,
			),
		[containerSize.width, containerSize.height, pageAspectRatio],
	);

	// Split the zoom scale into two components:
	// - physicalScale: grows the actual layout (book + images render sharper)
	// - cssScale: CSS transform applied on top (blurry but cheap)
	// At 3× we intentionally let CSS handle it (blurry is acceptable at that
	// level). Every other zoom level uses a physical layout grow so the
	// HTMLFlipBook renders images at native resolution with no upscale blur.
	const physicalScale = zoomScale < CRISP_ZOOM_THRESHOLD ? zoomScale : (ZOOM_LEVELS[ZOOM_LEVELS.length - 2] ?? 2.5);
	const cssScale = zoomScale < CRISP_ZOOM_THRESHOLD ? 1 : zoomScale / physicalScale;

	const handleFlipEvent = useCallback(
		(e: { data: number }) => onFlip(e.data),
		[onFlip],
	);

	const handleChangeStateEvent = useCallback(
		(e: { data: string }) => onChangeState?.(e.data),
		[onChangeState],
	);

	// Step by ONE SPREAD via turnToPage, mirroring FlipbookNormalView. We must
	// NOT use page-flip's native flipNext()/flipPrev() here: this overlay sets
	// `disableFlipByClick`, and page-flip gates those native methods behind a
	// corner-hit test (`disableFlipByClick && !isPointOnCorners`) that can
	// silently no-op depending on page dimensions. turnToPage() bypasses the
	// corner test entirely, and stepping by `isTwoPage ? 2 : 1` advances past
	// the shared spread (pages N and N+1 share one spread in two-page mode).
	const flipNext = useCallback(() => {
		const step = isTwoPage ? 2 : 1;
		flipBookRef.current?.pageFlip().turnToPage(currentPage + step);
	}, [currentPage, isTwoPage]);

	const flipPrev = useCallback(() => {
		const step = isTwoPage ? 2 : 1;
		flipBookRef.current?.pageFlip().turnToPage(currentPage - step);
	}, [currentPage, isTwoPage]);

	// Keyboard shortcuts inside the zoom overlay.
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			const tag = (e.target as HTMLElement | null)?.tagName;
			if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

			if (e.key === "Escape") {
				e.preventDefault();
				onExitZoom();
				return;
			}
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
	}, [onExitZoom, flipNext, flipPrev]);

	// Two-page mode disables Next one spread earlier (last spread starts at
	// numPages-2), matching the spread-based stepping above.
	const atStart = currentPage <= 0;
	const atEnd = currentPage >= numPages - (isTwoPage ? 2 : 1);

	const pageLabel = useMemo(() => {
		if (numPages === 0) return "—";
		if (!isTwoPage) return `${currentPage + 1} / ${numPages}`;
		if (currentPage === 0 || currentPage === numPages - 1)
			return `${currentPage + 1} / ${numPages}`;
		return `${currentPage + 1}–${Math.min(currentPage + 2, numPages)} / ${numPages}`;
	}, [currentPage, numPages, isTwoPage]);

	const pageElements = useMemo(
		() =>
			Array.from({ length: numPages }, (_, idx) => (
				<ZoomFlipPage
					key={idx}
					pageNumber={idx + 1}
					src={pageImages[idx] ?? null}
				/>
			)),
		[numPages, pageImages],
	);

	const layoutReady = containerSize.width > 0;

	return (
		<div className="fixed inset-0 z-50 flex select-none flex-col bg-[#444]">
			{/* Scrollable stage — when the book is scaled past 1× it overflows
          the viewport; this container provides natural scroll-to-pan on
          desktop and built-in touch panning on mobile. The flipbook is
          centered via min-h/min-w + flex centering so a 1× book sits in
          the middle of the screen. */}
			<div
				ref={scrollContainerRef}
				onPointerDown={handlePanPointerDown}
				onPointerMove={handlePanPointerMove}
				onPointerUp={handlePanPointerUp}
				onPointerCancel={handlePanPointerUp}
				style={{
					// `safe center` falls back to `start` when the content is
					// taller/wider than the container. Without this, the
					// classic flexbox+overflow bug clips the top/left of a
					// zoomed page and the scroll bar can never reach the
					// beginning of the content.
					alignItems: "safe center",
					justifyContent: "safe center",
				}}
				className={cn(
					"relative flex min-h-full min-w-full flex-1 overflow-auto",
					isPanning ? "cursor-grabbing" : "cursor-grab",
				)}
			>
				{layoutReady && (
					<div
						className="bg-white shadow-[0_20px_60px_-15px_rgba(0,0,0,0.6)] transition-transform duration-200 ease-out"
						style={{
							width: pageWidth * (isTwoPage ? 2 : 1) * physicalScale,
							height: pageHeight * physicalScale,
							// Only use CSS transform for the blur-allowed 3× level.
							// For all other zoom levels the layout itself grows so the
							// images render at native resolution — no bitmap upscaling.
							transform: cssScale === 1 ? undefined : `scale(${cssScale})`,
							transformOrigin: "center center",
							margin:
								cssScale === 1
									? undefined
									: `${(pageHeight * physicalScale * (cssScale - 1)) / 2}px ${(pageWidth * (isTwoPage ? 2 : 1) * physicalScale * (cssScale - 1)) / 2}px`,
						}}
					>
						{/* @ts-expect-error react-pageflip exports lack proper ref types */}
						<HTMLFlipBook
							key={`${Math.round(pageWidth * physicalScale)}x${Math.round(pageHeight * physicalScale)}`}
							ref={flipBookRef}
							width={Math.round(pageWidth * physicalScale)}
							height={Math.round(pageHeight * physicalScale)}
							size="fixed"
							minWidth={200}
							maxWidth={3200}
							minHeight={280}
							maxHeight={4000}
							drawShadow
							maxShadowOpacity={0.18}
							flippingTime={500}
							usePortrait
							startPage={currentPage}
							startZIndex={0}
							autoSize={false}
							// Mouse drag is owned by the surrounding scroll container
							// (it pans the view). Without this flag, page-flip would
							// hijack mousedown for corner-flip and the pan gesture
							// would never start. Touch events stay on by default —
							// mobile users can still swipe to flip.
							useMouseEvents={false}
							swipeDistance={30}
							showPageCorners={false}
							disableFlipByClick
							clickEventForward={false}
							mobileScrollSupport={false}
							renderOnlyPageLengthChange
							onFlip={handleFlipEvent}
							onChangeState={handleChangeStateEvent}
							className=""
							style={{}}
						>
							{pageElements}
						</HTMLFlipBook>
					</div>
				)}
			</div>

			{/* Floating top toolbar (FlipHTML5 style). pointer-events-none on the
          shell + pointer-events-auto on the inner row so the user can still
          grab page corners under the toolbar's gap. */}
			<div
				className={cn(
					"pointer-events-none absolute left-1/2 top-4 z-40 -translate-x-1/2",
					"flex items-center gap-1 rounded-full border border-white/10",
					"bg-stone-950/85 px-2 py-1.5 shadow-2xl backdrop-blur-md",
				)}
			>
				<div className="pointer-events-auto flex items-center gap-1">
					{/* Zoom controls. Scaling is applied to the book wrapper via CSS
              transform; the surrounding container becomes scrollable so the
              user can pan to any portion of the enlarged page. */}
					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={handleZoomOut}
						disabled={!canZoomOut}
						title="Perkecil"
						aria-label="Perkecil"
						className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
					>
						<ZoomOut className="h-4 w-4" />
					</Button>

					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={handleZoomIn}
						disabled={!canZoomIn}
						title="Perbesar"
						aria-label="Perbesar"
						className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
					>
						<ZoomIn className="h-4 w-4" />
					</Button>

					<span className="min-w-[42px] text-center text-xs tabular-nums text-white/70">
						{Math.round(zoomScale * 100)}%
					</span>

					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={handleZoomReset}
						disabled={zoomScale === 1}
						title="Reset zoom"
						aria-label="Reset zoom"
						className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
					>
						<RotateCcw className="h-3.5 w-3.5" />
					</Button>

					<div className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />

					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={flipPrev}
						disabled={atStart}
						title="Halaman sebelumnya"
						aria-label="Halaman sebelumnya"
						className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
					>
						<ChevronLeft className="h-4 w-4" />
					</Button>

					<span className="min-w-[88px] text-center text-xs tabular-nums text-white/70">
						{pageLabel}
					</span>

					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={flipNext}
						disabled={atEnd}
						title="Halaman berikutnya"
						aria-label="Halaman berikutnya"
						className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
					>
						<ChevronRight className="h-4 w-4" />
					</Button>

					{extraToolbarSlot ? (
						<>
							<div className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />
							{extraToolbarSlot}
						</>
					) : null}

					<div className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />

					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={onExitZoom}
						title="Keluar layar penuh"
						aria-label="Keluar layar penuh"
						className="h-8 w-8 rounded-full text-amber-300 hover:bg-white/10 hover:text-amber-200"
					>
						<X className="h-4 w-4" />
					</Button>
				</div>
			</div>
		</div>
	);
});

export default FlipbookZoomView;
