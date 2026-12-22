import {
	forwardRef,
	memo,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import type { ReactNode } from "react";
import HTMLFlipBook from "react-pageflip";
import {
	ChevronLeft,
	ChevronRight,
	Loader2,
	Maximize2,
	Minimize2,
	MoveHorizontal,
	ZoomIn,
	ZoomOut,
} from "lucide-react";
import type { FitMode } from "@/components/books/book-reader-layout";
import {
	ReaderToolbarButton,
	ReaderToolbarDivider,
	ReaderToolbarExtras,
} from "@/components/books/ReaderToolbar";
import { FlipPage } from "@/components/books/FlipPage";
import type { PageImageRegistry, PageSrcSubscriber } from "@/components/books/FlipPage";
import {
	bookFootprintWidth,
	flipbookConfig,
	isAtEnd,
	isAtStart,
	nextSpreadPage,
	pageLabel,
	prevSpreadPage,
	visiblePages,
} from "@/components/books/flipbook-spread";
import type { Size } from "@/components/books/reader-gesture";
import { useAnchoredStageResize } from "@/components/books/use-anchored-stage-resize";
import { useInlineBookPan } from "@/components/books/use-inline-book-pan";
import { prefersReducedMotion } from "@/lib/smooth-scroll";
import { cn } from "@/lib/utils";

export interface FlipBookHandle {
	pageFlip: () => {
		flipNext: () => void;
		flipPrev: () => void;
		turnToPage: (page: number) => void;
		turnToNextPage: () => void;
		turnToPrevPage: () => void;
		getCurrentPageIndex: () => number;
		getPageCount: () => number;
	};
}

export type { PageImageRegistry, PageSrcSubscriber } from "./FlipPage";

interface FlipbookNormalViewProps {
	numPages: number;
	/**
	 * Page to render on initial mount AND on every remount triggered by a
	 * dimension change (fullscreen toggle, resize, orientation change). The
	 * parent owns the source of truth and keeps this in sync with the user's
	 * current page so remounts never lose position.
	 */
	currentPage: number;
	pageWidth: number;
	pageHeight: number;
	isTwoPage: boolean;
	registry: PageImageRegistry;
	onFlip: (page: number) => void;
	onChangeState?: (state: string) => void;
	/** Open the immersive zoom overlay (used by the "Layar Penuh" button). */
	onEnterZoom: () => void;
	onFlipNext: () => void;
	onFlipPrev: () => void;
	onJumpToPage: (page: number) => void;
	/** Inline (in-place) zoom controls. The book is scaled via CSS transform. */
	inlineScale: number;
	canInlineZoomIn: boolean;
	canInlineZoomOut: boolean;
	onInlineZoomIn: () => void;
	onInlineZoomOut: () => void;
	fitMode?: FitMode;
	onToggleFitMode?: () => void;
	/** Request hi-res re-rasterisation of the given (1-indexed) pages when the
	 * inline zoom crosses the crisp threshold. */
	onRequestHiRes?: (pages: number[], currentZoomFactor: number, pageWidth: number) => void;
	/** Map of 1-indexed page number → high-res blob URL. Pushed to FlipPages. */
	hiResImages?: Map<number, string>;
	extraToolbarSlot?: ReactNode;
}

export const FlipbookNormalView = memo(
	forwardRef<FlipBookHandle, FlipbookNormalViewProps>(
		function FlipbookNormalView(
			{
				numPages,
				currentPage,
				pageWidth,
				pageHeight,
				isTwoPage,
				registry,
				onFlip,
				onChangeState,
				onEnterZoom,
				onFlipNext,
				onFlipPrev,
				onJumpToPage,
				inlineScale,
				canInlineZoomIn,
				canInlineZoomOut,
				onInlineZoomIn,
				onInlineZoomOut,
				fitMode = "page",
				onToggleFitMode,
				onRequestHiRes,
				hiResImages,
				extraToolbarSlot,
			},
			ref,
		) {
			const [isScrubbing, setIsScrubbing] = useState(false);
			const scrubberRef = useRef<HTMLDivElement>(null);

			const handleFlipEvent = useCallback(
				(e: { data: number }) => {
					onFlip(e.data);
				},
				[onFlip],
			);

			const handleChangeStateEvent = useCallback(
				(e: { data: string }) => {
					onChangeState?.(e.data);
				},
				[onChangeState],
			);

			const progressRatio =
				numPages > 0 ? currentPage / Math.max(1, numPages - 1) : 0;

			const jumpFromClientX = useCallback(
				(clientX: number) => {
					const el = scrubberRef.current;
					if (!el || numPages === 0) return;
					const rect = el.getBoundingClientRect();
					const ratio = Math.min(
						1,
						Math.max(0, (clientX - rect.left) / rect.width),
					);
					const target = Math.round(ratio * (numPages - 1));
					onJumpToPage(target);
				},
				[numPages, onJumpToPage],
			);

			const handleScrubberPointerDown = useCallback(
				(e: React.PointerEvent) => {
					e.preventDefault();
					(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
					setIsScrubbing(true);
					jumpFromClientX(e.clientX);
				},
				[jumpFromClientX],
			);

			const handleScrubberPointerMove = useCallback(
				(e: React.PointerEvent) => {
					if (!isScrubbing) return;
					jumpFromClientX(e.clientX);
				},
				[isScrubbing, jumpFromClientX],
			);

			const handleScrubberPointerUp = useCallback((e: React.PointerEvent) => {
				(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
				setIsScrubbing(false);
			}, []);

			// Keyboard a11y for the scrubber. role="slider" + tabIndex={0} promises
			// keyboard control - these handlers deliver on that promise so users
			// who navigate by keyboard alone can jump pages without touching the
			// chevrons. ArrowLeft/Right step one spread; PageUp/Down step ~10%;
			// Home and End jump to the first/last page.
			const handleScrubberKeyDown = useCallback(
				(e: React.KeyboardEvent) => {
					if (numPages === 0) return;
					const lastIndex = numPages - 1;
					let target: number;
					switch (e.key) {
						case "ArrowLeft":
						case "ArrowDown":
							target = prevSpreadPage(currentPage, numPages, isTwoPage);
							break;
						case "ArrowRight":
						case "ArrowUp":
							target = nextSpreadPage(currentPage, numPages, isTwoPage);
							break;
						case "PageDown":
							target = currentPage + Math.max(1, Math.round(numPages / 10));
							break;
						case "PageUp":
							target = currentPage - Math.max(1, Math.round(numPages / 10));
							break;
						case "Home":
							target = 0;
							break;
						case "End":
							target = lastIndex;
							break;
						default:
							return;
					}
					e.preventDefault();
					onJumpToPage(Math.min(lastIndex, Math.max(0, target)));
				},
				[currentPage, numPages, isTwoPage, onJumpToPage],
			);

			const pageCounter = pageLabel(currentPage, numPages, isTwoPage);

			const hiResSubscribersRef = useRef<Map<number, PageSrcSubscriber>>(new Map());
			const hiResImagesRef = useRef(hiResImages);
			hiResImagesRef.current = hiResImages;
			const hiResRegistry = useMemo<PageImageRegistry>(() => ({
				getInitialSrc: (page) => hiResImagesRef.current?.get(page) ?? null,
				subscribe: (page, subscriber) => {
					hiResSubscribersRef.current.set(page, subscriber);
					return () => {
						if (hiResSubscribersRef.current.get(page) === subscriber)
							hiResSubscribersRef.current.delete(page);
					};
				},
			}), []);
			const previousHiResImagesRef = useRef<Map<number, string> | undefined>(undefined);

			// Stable across progressive page-image loads. Depends ONLY on the total
			// page count + the registry reference; not on individual page URLs.
			// This is what makes HTMLFlipBook's `children` prop reference stable and
			// prevents updateFromHtml() from being called mid-flip (fixes jitter).
			const pageElements = useMemo(
				() =>
					Array.from({ length: numPages }, (_, idx) => (
						<FlipPage key={idx} pageNumber={idx + 1} registry={registry} hiResRegistry={hiResRegistry} />
					)),
				[numPages, registry, hiResRegistry],
			);

			// When the inline zoom crosses the crisp threshold, request hi-res
			// re-rasterisation of the visible pages so text stays sharp instead
			// of being CSS-upscaled from the standard-resolution bitmap.
			const INLINE_HIRES_THRESHOLD = 1.0;
			useEffect(() => {
				if (!onRequestHiRes || inlineScale <= INLINE_HIRES_THRESHOLD) return;
				const valid = visiblePages(currentPage, numPages, isTwoPage);
				if (valid.length > 0) onRequestHiRes(valid, inlineScale, pageWidth);
			}, [inlineScale, currentPage, isTwoPage, numPages, pageWidth, onRequestHiRes]);

			// Keep children stable while publishing additions and removed overrides.
			useEffect(() => {
				if (previousHiResImagesRef.current) {
					for (const pageNum of previousHiResImagesRef.current.keys()) {
						if (!hiResImages?.has(pageNum)) hiResSubscribersRef.current.get(pageNum)?.(null);
					}
				}
				if (hiResImages) {
					for (const [pageNum, url] of hiResImages) hiResSubscribersRef.current.get(pageNum)?.(url);
				}
				previousHiResImagesRef.current = hiResImages;
			}, [hiResImages, pageWidth, pageHeight, numPages]);

		// In two-page mode the last spread starts at numPages-2, so the Next
		// button must disable one spread earlier than in single-page mode —
		// otherwise it stays enabled on the final spread and dead-clicks.
		const atStart = isAtStart(currentPage, isTwoPage);
		const atEnd = isAtEnd(currentPage, numPages, isTwoPage);
		const isFitWidth = fitMode === "width";
		const isInlineZoomed = !isFitWidth && inlineScale > 1;

		// ─── Inline zoom pan (drag-to-pan) ──────────────────────────────
		// The book is scaled via CSS transform on the wrapper instead of growing
		// layout size so flex centering never clips the top/left edges.
		const stageRef = useRef<HTMLDivElement>(null);
		const bookWrapperRef = useRef<HTMLDivElement>(null);
		const bookFootprintW = bookFootprintWidth(pageWidth, isTwoPage);
		const bookFootprintH = pageHeight;
		const inlineScaleRef = useRef(inlineScale);
		const bookFootprintRef = useRef<Size>({
			width: bookFootprintW,
			height: bookFootprintH,
		});
		inlineScaleRef.current = inlineScale;
		bookFootprintRef.current = {
			width: bookFootprintW,
			height: bookFootprintH,
		};

		const viewportSizeRef = useRef<() => Size>(() => bookFootprintRef.current);
		const getViewportSize = useCallback(() => viewportSizeRef.current(), []);

		const {
			panX,
			panY,
			panRef,
			cursor,
			applyResizedPan,
			syncForLayout,
			handlePanPointerDown,
			handlePanPointerMove,
			endPan,
		} = useInlineBookPan({
			bookWrapperRef,
			inlineScale,
			bookFootprintW,
			bookFootprintH,
			getViewportSize,
		});

		const { getViewportSize: getStageViewport, reanchor } =
			useAnchoredStageResize({
				stageRef,
				getContentSize: () => bookFootprintRef.current,
				getFallbackViewport: () => bookFootprintRef.current,
				getScale: () => inlineScaleRef.current,
				getPan: () => panRef.current,
				onPanChange: applyResizedPan,
			});
		viewportSizeRef.current = getStageViewport;

		// Resolve simultaneous book-size + stage-shrink in one step and re-clamp on zoom.
		useEffect(() => {
			syncForLayout(reanchor());
		}, [inlineScale, bookFootprintW, bookFootprintH, reanchor, syncForLayout]);

		// Start each page and mode switch at the top when scrolling vertically.
		useEffect(() => {
			if (isFitWidth && stageRef.current) stageRef.current.scrollTop = 0;
		}, [isFitWidth, currentPage]);

		return (
			<div className="relative flex h-full w-full flex-col">
				{/* Outer wrapper keeps side chevrons centered in the viewport during fit-width scroll. */}
				<div className="relative min-h-0 flex-1">
					<div
						ref={stageRef}
						data-reader-stage
						className={cn(
							"h-full w-full py-3",
							isFitWidth
								? "flex flex-col items-center overflow-x-hidden overflow-y-auto"
								: "flex items-center justify-center overflow-hidden",
						)}
					>
						{/* Page-flip dimensions require a keyed remount; CSS zoom preserves the instance. */}
						<div
							ref={bookWrapperRef}
							className={cn(
								"bg-white shadow-[0_10px_40px_-10px_rgba(0,0,0,0.45)]",
								isFitWidth && "shrink-0",
							)}
							style={{
								width: pageWidth * (isTwoPage ? 2 : 1),
								height: pageHeight,
								cursor,
								// The wrapper owns pointer events while zoomed so drag-to-pan
								// works; HTMLFlipBook's own pointer listeners are disabled via
								// `useMouseEvents={false}` below to prevent flip/swipe conflicts.
								// When not zoomed the wrapper stays transparent to pointers so
								// page-flip's corner-drag flipping works normally.
								pointerEvents: isInlineZoomed ? "auto" : undefined,
								transformOrigin: "center center",
								// Initial transform reflects current pan + scale; updated
								// imperatively during drag (see applyTransform).
								transform:
									inlineScale === 1
										? undefined
										: `translate3d(${panX}px, ${panY}px, 0) scale(${inlineScale})`,
								transition: prefersReducedMotion() ? "none" : undefined,
								// Promote to its own compositor layer so the pan transform
								// doesn't trigger layout/paint on the rest of the reader.
								willChange: isInlineZoomed ? "transform" : undefined,
							}}
							onPointerDown={handlePanPointerDown}
							onPointerMove={handlePanPointerMove}
							onPointerUp={endPan}
							onPointerCancel={endPan}
						>
							{/* @ts-expect-error react-pageflip exports lack proper ref types */}
							<HTMLFlipBook
								key={`${isTwoPage ? 2 : 1}:${pageWidth}x${pageHeight}`}
								ref={ref}
								{...flipbookConfig({
									pageWidth,
									pageHeight,
									isTwoPage,
									reducedMotion: prefersReducedMotion(),
									// Keep touch/mouse drag free for scrolling in fit-width and panning when zoomed.
									useMouseEvents: !isInlineZoomed && !isFitWidth,
									showPageCorners: !isFitWidth,
									mobileScrollSupport: isInlineZoomed || isFitWidth,
									maxWidth: 2400,
									maxHeight: 3200,
								})}
								startPage={currentPage}
								onFlip={handleFlipEvent}
								onChangeState={handleChangeStateEvent}
							>
								{pageElements}
							</HTMLFlipBook>
						</div>
					</div>

					{/* Left ghost chevron — hidden while zoomed (pan mode) */}
					<button
						type="button"
						onClick={onFlipPrev}
						disabled={atStart}
						aria-label="Halaman sebelumnya"
						className={cn(
							"group absolute left-2 top-1/2 z-10 -translate-y-1/2 sm:left-4",
							"flex h-16 w-10 items-center justify-center rounded-full",
							"text-white/70 transition-[color,background-color,opacity] duration-200 ease-smooth hover:bg-white/10 hover:text-white",
							"disabled:pointer-events-none disabled:opacity-0",
							isInlineZoomed && "opacity-0 pointer-events-none",
						)}
					>
						<ChevronLeft
							className="h-10 w-10 drop-shadow"
							strokeWidth={1.5}
						/>
					</button>

					{/* Right ghost chevron — hidden while zoomed (pan mode) */}
					<button
						type="button"
						onClick={onFlipNext}
						disabled={atEnd}
						aria-label="Halaman berikutnya"
						className={cn(
							"group absolute right-2 top-1/2 z-10 -translate-y-1/2 sm:right-4",
							"flex h-16 w-10 items-center justify-center rounded-full",
							"text-white/70 transition-[color,background-color,opacity] duration-200 ease-smooth hover:bg-white/10 hover:text-white",
							"disabled:pointer-events-none disabled:opacity-0",
							isInlineZoomed && "opacity-0 pointer-events-none",
						)}
					>
						<ChevronRight
							className="h-10 w-10 drop-shadow"
							strokeWidth={1.5}
						/>
					</button>
				</div>

					{/* Bottom toolbar: h-[45px] gives 44px inner height above the 1px border-t. */}
					<div className="relative z-10 flex h-[45px] shrink-0 items-center gap-3 border-t border-white/5 bg-black/30 px-3 backdrop-blur-sm sm:px-4">
						<span className="hidden shrink-0 text-xs tabular-nums text-white/70 sm:inline-block sm:min-w-[82px]">
							{pageCounter}
						</span>

						{/* Progress scrubber */}
						<div
							ref={scrubberRef}
							role="slider"
							aria-label="Progres halaman"
							aria-valuemin={1}
							aria-valuemax={Math.max(1, numPages)}
							aria-valuenow={currentPage + 1}
							tabIndex={0}
							onPointerDown={handleScrubberPointerDown}
							onPointerMove={handleScrubberPointerMove}
							onPointerUp={handleScrubberPointerUp}
							onPointerCancel={handleScrubberPointerUp}
							onKeyDown={handleScrubberKeyDown}
							className="group relative flex h-6 min-w-0 flex-1 cursor-pointer items-center touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 focus-visible:ring-offset-stone-950 rounded-full"
						>
							<div className="pointer-events-none h-[3px] w-full rounded-full bg-white/15" />
							<div
								className="pointer-events-none absolute left-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-white/60"
								style={{ width: `${Math.max(2, progressRatio * 100)}%` }}
							/>
							<div
								className={cn(
									"pointer-events-none absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-white shadow",
									"transition-transform group-hover:scale-125",
									isScrubbing && "scale-125",
								)}
								style={{ left: `calc(${progressRatio * 100}% - 6px)` }}
							/>
						</div>

						<span className="sm:hidden shrink-0 text-xs tabular-nums text-white/70 min-w-[56px] text-right">
							{pageCounter}
						</span>

						<div className="flex shrink-0 items-center gap-1">
							{/* Inline zoom controls. "Perbesar" / "Perkecil" scale the
                  book in place via CSS transform on the wrapper. The book's
                  internal page-flip coordinates stay untouched, so corner
                  drag and the chevrons keep working at any zoom level.
                  Hidden on mobile (<sm) — mobile users have less screen
                  real estate and the immersive overlay (Layar Penuh) gives
                  them pinch-zoom/pan that's better suited to touch. */}
							<ReaderToolbarButton
								label="Perkecil"
								onClick={onInlineZoomOut}
								disabled={!canInlineZoomOut || isFitWidth}
								className="hidden sm:inline-flex"
							>
								<ZoomOut className="h-4 w-4" />
							</ReaderToolbarButton>

							<ReaderToolbarButton
								label="Perbesar"
								onClick={onInlineZoomIn}
								disabled={!canInlineZoomIn || isFitWidth}
								className="hidden sm:inline-flex"
							>
								<ZoomIn className="h-4 w-4" />
							</ReaderToolbarButton>

							<span className="hidden min-w-[36px] text-center text-xs tabular-nums text-white/60 sm:inline">
								{Math.round(inlineScale * 100)}%
							</span>

							{onToggleFitMode && (
								<ReaderToolbarButton
									label={isFitWidth ? "Pas layar" : "Pas lebar"}
									onClick={onToggleFitMode}
								>
									{isFitWidth ? (
										<Minimize2 className="h-4 w-4" />
									) : (
										<MoveHorizontal className="h-4 w-4" />
									)}
								</ReaderToolbarButton>
							)}

							<ReaderToolbarDivider className="hidden sm:block mx-1" />

							{/* "Layar Penuh" — opens the immersive zoom overlay. */}
							<ReaderToolbarButton
								label="Layar penuh"
								onClick={onEnterZoom}
							>
								<Maximize2 className="h-4 w-4" />
							</ReaderToolbarButton>

							<ReaderToolbarExtras dividerClassName="mx-1">
								{extraToolbarSlot}
							</ReaderToolbarExtras>
						</div>
					</div>
				</div>
			);
		},
	),
);

export default FlipbookNormalView;
