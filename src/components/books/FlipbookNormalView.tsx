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
	ZoomIn,
	ZoomOut,
} from "lucide-react";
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
import {
	adjustPanForResize,
	clampPan as clampPanBounds,
	type Size,
} from "@/components/books/reader-gesture";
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
		const isInlineZoomed = inlineScale > 1;

		// ─── Inline zoom pan (drag-to-pan) ──────────────────────────────
		// The book is scaled via CSS `transform: scale()` on the wrapper — NOT by
		// growing the real width/height. Growing the layout (the previous
		// implementation) combined with the stage's `items-center justify-center`
		// flex centering produced the well-known "flex centering overflow" bug:
		// the top and left overflow became unreachable, so the top of the book
		// was cut off and the left half couldn't be panned to. CSS transform
		// doesn't change layout size, so there's no overflow to mis-center.
		//
		// Pan is drag-only (hold left button + move). Pointer state is
		// ref-mirrored and the transform is written imperatively to the DOM
		// during the gesture (no React state churn per pointermove), matching
		// the proven pattern in FlipbookZoomView / MobilePageReader. The wrapper
		// ref lets us write the transform directly; React state (panX/panY) is
		// only synced at gesture END so the cursor label can toggle grab/grabbing.
		const stageRef = useRef<HTMLDivElement>(null);
		const bookWrapperRef = useRef<HTMLDivElement>(null);
		const [panX, setPanX] = useState(0);
		const [panY, setPanY] = useState(0);
		const [isPanning, setIsPanning] = useState(false);
		// Ref mirror of pan so pointermove never reads stale React state.
		const panRef = useRef({ x: 0, y: 0 });
		const stageSizeRef = useRef<Size>({ width: 0, height: 0 });
		const prevGeomRef = useRef<{ viewport: Size; content: Size }>({
			viewport: { width: 0, height: 0 },
			content: { width: 0, height: 0 },
		});
		const resizeRafRef = useRef(0);
		const dragRef = useRef({
			active: false,
			startClientX: 0,
			startClientY: 0,
			startPanX: 0,
			startPanY: 0,
		});

		// Logical (pre-scale) book footprint, used to clamp pan so the book
		// never leaves more than half its scaled-overhang outside the stage.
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

		const getViewportSize = useCallback((): Size => {
			const stage = stageSizeRef.current;
			return stage.width > 0 && stage.height > 0
				? stage
				: bookFootprintRef.current;
		}, []);

		const clampPan = useCallback(
			(x: number, y: number): [number, number] => {
				const clamped = clampPanBounds(
					{ x, y },
					inlineScale,
					getViewportSize(),
					{ width: bookFootprintW, height: bookFootprintH },
				);
				return [clamped.x, clamped.y];
			},
			[inlineScale, bookFootprintW, bookFootprintH, getViewportSize],
		);

		// Write the combined translate + scale transform imperatively so
		// pointermove stays on the GPU compositor without React re-renders.
		const applyTransform = useCallback(
			(x: number, y: number) => {
				const w = bookWrapperRef.current;
				if (!w) return;
				w.style.transition = prefersReducedMotion() ? "none" : "";
				w.style.transform =
					inlineScale === 1
						? ""
						: `translate3d(${x}px, ${y}px, 0) scale(${inlineScale})`;
			},
			[inlineScale],
		);

		// Re-anchor pan when layout dimensions change while zoomed, and re-clamp
		// when zoom level steps. Reset pan to (0, 0) at 1x.
		useEffect(() => {
			const nextViewport = getViewportSize();
			const nextContent: Size = {
				width: bookFootprintW,
				height: bookFootprintH,
			};
			const prevGeom = prevGeomRef.current;
			const viewportChanged =
				Math.abs(nextViewport.width - prevGeom.viewport.width) >= 0.5 ||
				Math.abs(nextViewport.height - prevGeom.viewport.height) >= 0.5;
			const contentChanged =
				Math.abs(nextContent.width - prevGeom.content.width) >= 0.5 ||
				Math.abs(nextContent.height - prevGeom.content.height) >= 0.5;
			prevGeomRef.current = { viewport: nextViewport, content: nextContent };

			const nextPan =
				inlineScale <= 1
					? { x: 0, y: 0 }
					: viewportChanged || contentChanged
						? adjustPanForResize({
								pan: panRef.current,
								scale: inlineScale,
								prevViewport: prevGeom.viewport,
								prevContent: prevGeom.content,
								nextViewport,
								nextContent,
							})
						: clampPanBounds(
								panRef.current,
								inlineScale,
								nextViewport,
								nextContent,
							);
			panRef.current = nextPan;
			setPanX(nextPan.x);
			setPanY(nextPan.y);
			applyTransform(nextPan.x, nextPan.y);
		}, [
			inlineScale,
			bookFootprintW,
			bookFootprintH,
			getViewportSize,
			applyTransform,
		]);

		// Keep pan anchored when stage height or width changes without changing
		// pageWidth/pageHeight (e.g. width-constrained book on height shrink).
		useEffect(() => {
			const el = stageRef.current;
			if (!el) return;

			const initialRect = el.getBoundingClientRect();
			if (initialRect.width > 0 && initialRect.height > 0) {
				const initialSize: Size = {
					width: initialRect.width,
					height: initialRect.height,
				};
				stageSizeRef.current = initialSize;
				prevGeomRef.current = {
					viewport: initialSize,
					content: bookFootprintRef.current,
				};
			}

			const obs = new ResizeObserver(() => {
				if (resizeRafRef.current) return;
				resizeRafRef.current = requestAnimationFrame(() => {
					resizeRafRef.current = 0;
					const stage = stageRef.current;
					if (!stage) return;
					const r = stage.getBoundingClientRect();
					if (r.width <= 0 || r.height <= 0) return;

					const nextViewport: Size = { width: r.width, height: r.height };
					const prevStage = stageSizeRef.current;
					stageSizeRef.current = nextViewport;
					const stageChanged =
						Math.abs(nextViewport.width - prevStage.width) >= 0.5 ||
						Math.abs(nextViewport.height - prevStage.height) >= 0.5;
					if (!stageChanged) return;

					const prevGeom = prevGeomRef.current;
					const nextContent = bookFootprintRef.current;
					prevGeomRef.current = {
						viewport: nextViewport,
						content: nextContent,
					};

					const curScale = inlineScaleRef.current;
					if (curScale <= 1) return;
					const nextPan = adjustPanForResize({
						pan: panRef.current,
						scale: curScale,
						prevViewport: prevGeom.viewport,
						prevContent: prevGeom.content,
						nextViewport,
						nextContent,
					});
					if (
						Math.abs(nextPan.x - panRef.current.x) > 0.01 ||
						Math.abs(nextPan.y - panRef.current.y) > 0.01
					) {
						panRef.current = nextPan;
						const w = bookWrapperRef.current;
						if (w) {
							w.style.transition = "none";
							w.style.transform = `translate3d(${nextPan.x}px, ${nextPan.y}px, 0) scale(${curScale})`;
						}
						setPanX(nextPan.x);
						setPanY(nextPan.y);
					}
				});
			});
			obs.observe(el);
			return () => {
				obs.disconnect();
				if (resizeRafRef.current) {
					cancelAnimationFrame(resizeRafRef.current);
					resizeRafRef.current = 0;
				}
			};
		}, []);

		const handlePanPointerDown = useCallback(
			(e: React.PointerEvent) => {
				if (!isInlineZoomed) return;
				// Only left button initiates a pan drag.
				if (e.button !== 0) return;
				e.preventDefault();
				(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
				const d = dragRef.current;
				d.active = true;
				d.startClientX = e.clientX;
				d.startClientY = e.clientY;
				d.startPanX = panRef.current.x;
				d.startPanY = panRef.current.y;
				setIsPanning(true);
			},
			[isInlineZoomed],
		);

		const handlePanPointerMove = useCallback(
			(e: React.PointerEvent) => {
				const d = dragRef.current;
				if (!d.active) return;
				const dx = e.clientX - d.startClientX;
				const dy = e.clientY - d.startClientY;
				const [cx, cy] = clampPan(d.startPanX + dx, d.startPanY + dy);
				panRef.current = { x: cx, y: cy };
				applyTransform(cx, cy);
			},
			[clampPan, applyTransform],
		);

		const endPan = useCallback(
			(e: React.PointerEvent) => {
				const d = dragRef.current;
				if (!d.active) return;
				d.active = false;
				try {
					(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
				} catch {
					/* pointer may already be released */
				}
				// Sync React state once so the cursor label + any derived UI updates.
				setPanX(panRef.current.x);
				setPanY(panRef.current.y);
				setIsPanning(false);
			},
			[],
		);

		const cursor = !isInlineZoomed
			? undefined
			: isPanning
				? "grabbing"
				: "grab";

		return (
			<div className="relative flex h-full w-full flex-col">
				{/* Stage with book + side chevrons */}
				<div
					ref={stageRef}
					className={cn(
						"relative flex min-h-0 flex-1 items-center justify-center py-3 overflow-hidden",
					)}
				>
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

					{/* Page-flip dimensions require a keyed remount; CSS zoom preserves the instance. */}
				<div
					ref={bookWrapperRef}
					className="bg-white shadow-[0_10px_40px_-10px_rgba(0,0,0,0.45)]"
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
							// Corner-drag flipping stays available at 1x; while inline-zoomed
							// the wrapper owns pointer events for drag-to-pan instead.
							useMouseEvents: !isInlineZoomed,
							showPageCorners: true,
							mobileScrollSupport: isInlineZoomed,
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

					{/* Bottom toolbar */}
					<div className="relative z-10 flex h-11 shrink-0 items-center gap-3 border-t border-white/5 bg-black/30 px-3 backdrop-blur-sm sm:px-4">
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
								disabled={!canInlineZoomOut}
								className="hidden sm:inline-flex"
							>
								<ZoomOut className="h-4 w-4" />
							</ReaderToolbarButton>

							<ReaderToolbarButton
								label="Perbesar"
								onClick={onInlineZoomIn}
								disabled={!canInlineZoomIn}
								className="hidden sm:inline-flex"
							>
								<ZoomIn className="h-4 w-4" />
							</ReaderToolbarButton>

							<span className="hidden min-w-[36px] text-center text-xs tabular-nums text-white/60 sm:inline">
								{Math.round(inlineScale * 100)}%
							</span>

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
