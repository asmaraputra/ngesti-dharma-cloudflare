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
	Maximize2,
	ZoomIn,
	ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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

/**
 * Subscription contract between the reader and each FlipPage.
 *
 * The reader pushes page-image URLs imperatively via this registry so that
 * HTMLFlipBook's children reference stays STABLE across progressive loads.
 * Any churn in children causes react-pageflip to call `updateFromHtml`, which
 * mid-flip triggers page-flip's bounds recalculation — the root cause of the
 * visible jitter and elements drifting outside the frame.
 */
export type PageSrcSubscriber = (src: string | null) => void;
export interface PageImageRegistry {
	/** Reader subscribes a page; returns a teardown fn. */
	subscribe: (pageNumber: number, setSrc: PageSrcSubscriber) => () => void;
	/** Snapshot read for initial mount / remount scenarios. */
	getInitialSrc: (pageNumber: number) => string | null;
}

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
	onRequestHiRes?: (pages: number[], currentZoomFactor: number) => void;
	/** Map of 1-indexed page number → high-res blob URL. Pushed to FlipPages. */
	hiResImages?: Map<number, string>;
	extraToolbarSlot?: ReactNode;
}

interface FlipPageProps {
	pageNumber: number;
	registry: PageImageRegistry;
	/** Optional hi-res src override registry. When present, a sharper URL
	 * pushed here replaces the standard-res src so text stays crisp at
	 * inline zoom levels above 1×. */
	hiResRegistry?: { sub: Map<number, (s: string) => void> };

}

/**
 * FlipPage owns its own src state and subscribes to the parent's registry.
 * A single page's image arriving NEVER causes a parent/HTMLFlipBook re-render —
 * only this leaf updates its <img> node.
 */
const FlipPage = memo(
	forwardRef<HTMLDivElement, FlipPageProps>(function FlipPage(
		{ pageNumber, registry, hiResRegistry },
		ref,
	) {
		const [src, setSrc] = useState<string | null>(() =>
			registry.getInitialSrc(pageNumber),
		);

		useEffect(() => {
			// Immediate read in case a URL arrived between render and effect.
			const snap = registry.getInitialSrc(pageNumber);
			if (snap && snap !== src) setSrc(snap);
			return registry.subscribe(pageNumber, setSrc);
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, [pageNumber, registry]);

		// Subscribe to hi-res upgrades. When a sharper blob URL arrives for
		// this page, override the img src directly without touching the normal
		// registry — so zooming out and losing hi-res blobs falls back cleanly
		// to the standard-res bitmap already in src state.
		useEffect(() => {
			if (!hiResRegistry) return;
			hiResRegistry.sub.set(pageNumber, setSrc);
			return () => {
				if (hiResRegistry.sub.get(pageNumber) === setSrc)
					hiResRegistry.sub.delete(pageNumber);
			};
		}, [pageNumber, hiResRegistry]);

		return (
			<div ref={ref} className="relative overflow-hidden bg-white">
				{src ? (
					<img
						src={src}
						alt={`Halaman ${pageNumber}`}
						className="block h-full w-full object-contain select-none"
						style={{ imageRendering: 'crisp-edges' }}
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
FlipPage.displayName = "FlipPage";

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
			// keyboard control — these handlers deliver on that promise so users
			// who navigate by keyboard alone can jump pages without touching the
			// chevrons. ArrowLeft/Right step one page; PageUp/Down step ~10%; Home
			// and End jump to the first/last page.
			const handleScrubberKeyDown = useCallback(
				(e: React.KeyboardEvent) => {
					if (numPages === 0) return;
					const lastIndex = numPages - 1;
					let target: number;
					switch (e.key) {
						case "ArrowLeft":
						case "ArrowDown":
							target = currentPage - 1;
							break;
						case "ArrowRight":
						case "ArrowUp":
							target = currentPage + 1;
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
				[currentPage, numPages, onJumpToPage],
			);

			const pageLabel = useMemo(() => {
				if (numPages === 0) return "—";
				if (!isTwoPage) return `${currentPage + 1} / ${numPages}`;
				if (currentPage === 0 || currentPage === numPages - 1) {
					return `${currentPage + 1} / ${numPages}`;
				}
				return `${currentPage + 1}–${Math.min(currentPage + 2, numPages)} / ${numPages}`;
			}, [currentPage, numPages, isTwoPage]);

			// Imperative hi-res subscriber map. Declared BEFORE pageElements so
			// the useMemo closure can reference hiResRegistryRef without a TDZ error.
			const hiResSubscribersRef = useRef<Map<number, (src: string) => void>>(new Map());
			const hiResRegistryRef = useRef<{ sub: Map<number, (s: string) => void> }>(
				{ sub: hiResSubscribersRef.current },
			);

			// Stable across progressive page-image loads. Depends ONLY on the total
			// page count + the registry reference; not on individual page URLs.
			// This is what makes HTMLFlipBook's `children` prop reference stable and
			// prevents updateFromHtml() from being called mid-flip (fixes jitter).
			const pageElements = useMemo(
				() =>
					Array.from({ length: numPages }, (_, idx) => (
						<FlipPage key={idx} pageNumber={idx + 1} registry={registry} hiResRegistry={hiResRegistryRef.current} />
					)),
				[numPages, registry],
			);

			// When the inline zoom crosses the crisp threshold, request hi-res
			// re-rasterisation of the visible pages so text stays sharp instead
			// of being CSS-upscaled from the standard-resolution bitmap.
			const INLINE_HIRES_THRESHOLD = 1.0;
			useEffect(() => {
				if (!onRequestHiRes || inlineScale <= INLINE_HIRES_THRESHOLD) return;
				const visiblePages = isTwoPage
					? [currentPage + 1, currentPage + 2]
					: [currentPage + 1];
				const valid = visiblePages.filter((p) => p >= 1 && p <= numPages);
				if (valid.length > 0) onRequestHiRes(valid, inlineScale);
			}, [inlineScale, currentPage, isTwoPage, numPages, onRequestHiRes]);

			// When hi-res images arrive, push the updated URLs to each subscribed
			// FlipPage via a local imperative subscriber map — mirrors the pattern
			// used by CleanFlipbookReader.notifyPage / the zoom-overlay registry.
			// We keep a ref-based write map so the FlipPages receive sharper
			// bitmaps without rebuilding pageElements (which would jitter).

			useEffect(() => {
				if (!hiResImages || hiResImages.size === 0) return;
				for (const [pageNum, url] of hiResImages) {
					const cb = hiResRegistryRef.current.sub.get(pageNum);
					if (cb) cb(url);
				}
			}, [hiResImages]);

		// In two-page mode the last spread starts at numPages-2, so the Next
		// button must disable one spread earlier than in single-page mode —
		// otherwise it stays enabled on the final spread and dead-clicks.
		const atStart = currentPage <= 0;
		const atEnd = currentPage >= numPages - (isTwoPage ? 2 : 1);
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
		const bookWrapperRef = useRef<HTMLDivElement>(null);
		const [panX, setPanX] = useState(0);
		const [panY, setPanY] = useState(0);
		const [isPanning, setIsPanning] = useState(false);
		// Ref mirror of pan so pointermove never reads stale React state.
		const panRef = useRef({ x: 0, y: 0 });
		const dragRef = useRef({
			active: false,
			startClientX: 0,
			startClientY: 0,
			startPanX: 0,
			startPanY: 0,
		});

		// Logical (pre-scale) book footprint, used to clamp pan so the book
		// never leaves more than half its scaled-overhang outside the stage.
		const bookFootprintW = pageWidth * (isTwoPage ? 2 : 1);
		const bookFootprintH = pageHeight;

		// Clamp the pan offset so the book's edge can't travel past the stage
		// midpoint on either axis. At scale=1 the overhang is 0 → pan pinned to 0.
		const clampPan = useCallback(
			(x: number, y: number): [number, number] => {
				if (inlineScale <= 1) return [0, 0];
				const overhangX = (bookFootprintW * inlineScale - bookFootprintW) / 2;
				const overhangY = (bookFootprintH * inlineScale - bookFootprintH) / 2;
				return [
					Math.max(-overhangX, Math.min(overhangX, x)),
					Math.max(-overhangY, Math.min(overhangY, y)),
				];
			},
			[inlineScale, bookFootprintW, bookFootprintH],
		);

		// Write the combined translate + scale transform imperatively so
		// pointermove stays on the GPU compositor without React re-renders.
		const applyTransform = useCallback(
			(x: number, y: number) => {
				const w = bookWrapperRef.current;
				if (!w) return;
				w.style.transform =
					inlineScale === 1
						? ""
						: `translate3d(${x}px, ${y}px, 0) scale(${inlineScale})`;
			},
			[inlineScale],
		);

		// When the zoom level changes, re-clamp the existing pan to the new
		// overhang bounds and apply it. At 1× the overhang is 0 so pan resets
		// to (0,0) — the book snaps back to centre after zooming all the way out.
		// Re-running on inlineScale (not just isInlineZoomed) keeps pan valid as
		// the user steps through 1.25 → 1.5 → 1.75 → 2. MUST be declared after
		// `clampPan` and `applyTransform` — referencing a `const` before its
		// declaration throws a Temporal Dead Zone error during render.
		useEffect(() => {
			const [cx, cy] = clampPan(panRef.current.x, panRef.current.y);
			panRef.current = { x: cx, y: cy };
			setPanX(cx);
			setPanY(cy);
			applyTransform(cx, cy);
		}, [inlineScale, clampPan, applyTransform]);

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
							"text-white/70 transition-all hover:bg-white/10 hover:text-white",
							"disabled:pointer-events-none disabled:opacity-0",
							isInlineZoomed && "opacity-0 pointer-events-none",
						)}
					>
						<ChevronLeft
							className="h-10 w-10 drop-shadow"
							strokeWidth={1.5}
						/>
					</button>

					{/* The flipbook itself. White bg on the stage fills any sub-pixel
              transition gap during a flip so the dark reader background never
              flashes through between frames.

              react-pageflip / page-flip locks setting.width and setting.height
              into the PageFlip instance at construction. The library exposes
              no API to update those after mount, so when the container size
              changes (fullscreen toggle, window resize, orientation change)
              the internal boundsRect still uses the OLD page dimensions while
              the wrapper visibly stretches — pages render in the upper-left
              corner of the new wrapper and the flip animation only covers a
              fraction of the visible area.

              We force a clean remount via `key={width}x{height}` whenever the
              effective page dimensions change. `startPage={currentPage}` keeps
              the user on the same page across the remount.

              Inline zoom does NOT change the key — the book keeps its real
              layout size and is visually scaled via `transform: scale()` on
              this wrapper. That avoids a remount per zoom step (which would
              reset the flip position and risk jitter) and, crucially, avoids
              the "flex centering overflow" bug that cut off the top of the
              book and blocked left/right panning when the layout itself grew.
              Pan is handled by the pointer handlers below (drag-to-pan). */}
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
						key={`${pageWidth}x${pageHeight}`}
						ref={ref}
						width={pageWidth}
						height={pageHeight}
						size="fixed"
						minWidth={200}
						maxWidth={2400}
						minHeight={280}
						maxHeight={3200}
						drawShadow
						maxShadowOpacity={0.18}
						flippingTime={500}
						usePortrait
						startPage={currentPage}
						startZIndex={0}
						autoSize={false}
						useMouseEvents={!isInlineZoomed}
						swipeDistance={30}
						showPageCorners
						disableFlipByClick
						clickEventForward={false}
						mobileScrollSupport={isInlineZoomed}
						renderOnlyPageLengthChange
						onFlip={handleFlipEvent}
						onChangeState={handleChangeStateEvent}
						className=""
						style={{}}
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
							"text-white/70 transition-all hover:bg-white/10 hover:text-white",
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
							{pageLabel}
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
							{pageLabel}
						</span>

						<div className="flex shrink-0 items-center gap-1">
							{/* Inline zoom controls. "Perbesar" / "Perkecil" scale the
                  book in place via CSS transform on the wrapper. The book's
                  internal page-flip coordinates stay untouched, so corner
                  drag and the chevrons keep working at any zoom level.
                  Hidden on mobile (<sm) — mobile users have less screen
                  real estate and the immersive overlay (Layar Penuh) gives
                  them pinch-zoom/pan that's better suited to touch. */}
							<Button
								type="button"
								variant="ghost"
								size="icon"
								onClick={onInlineZoomOut}
								disabled={!canInlineZoomOut}
								title="Perkecil"
								aria-label="Perkecil"
								className="hidden sm:inline-flex h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
							>
								<ZoomOut className="h-4 w-4" />
							</Button>

							<Button
								type="button"
								variant="ghost"
								size="icon"
								onClick={onInlineZoomIn}
								disabled={!canInlineZoomIn}
								title="Perbesar"
								aria-label="Perbesar"
								className="hidden sm:inline-flex h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
							>
								<ZoomIn className="h-4 w-4" />
							</Button>

							<span className="hidden min-w-[36px] text-center text-xs tabular-nums text-white/60 sm:inline">
								{Math.round(inlineScale * 100)}%
							</span>

							<div
								className="hidden sm:block mx-1 h-4 w-px bg-white/15"
								aria-hidden="true"
							/>

							{/* "Layar Penuh" — opens the immersive zoom overlay. */}
							<Button
								type="button"
								variant="ghost"
								size="icon"
								onClick={onEnterZoom}
								title="Layar penuh"
								aria-label="Layar penuh"
								className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white"
							>
								<Maximize2 className="h-4 w-4" />
							</Button>

							{extraToolbarSlot ? (
								<>
									<div
										className="mx-1 h-4 w-px bg-white/15"
										aria-hidden="true"
									/>
									{extraToolbarSlot}
								</>
							) : null}
						</div>
					</div>
				</div>
			);
		},
	),
);

export default FlipbookNormalView;
