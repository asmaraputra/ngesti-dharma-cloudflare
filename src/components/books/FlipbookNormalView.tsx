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
	extraToolbarSlot?: ReactNode;
}

interface FlipPageProps {
	pageNumber: number;
	registry: PageImageRegistry;
}

/**
 * FlipPage owns its own src state and subscribes to the parent's registry.
 * A single page's image arriving NEVER causes a parent/HTMLFlipBook re-render —
 * only this leaf updates its <img> node.
 */
const FlipPage = memo(
	forwardRef<HTMLDivElement, FlipPageProps>(function FlipPage(
		{ pageNumber, registry },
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

			// Stable across progressive page-image loads. Depends ONLY on the total
			// page count + the registry reference; not on individual page URLs.
			// This is what makes HTMLFlipBook's `children` prop reference stable and
			// prevents updateFromHtml() from being called mid-flip (fixes jitter).
			const pageElements = useMemo(
				() =>
					Array.from({ length: numPages }, (_, idx) => (
						<FlipPage key={idx} pageNumber={idx + 1} registry={registry} />
					)),
				[numPages, registry],
			);

			// In two-page mode the last spread starts at numPages-2, so the Next
			// button must disable one spread earlier than in single-page mode —
			// otherwise it stays enabled on the final spread and dead-clicks.
			const atStart = currentPage <= 0;
		const atEnd = currentPage >= numPages - (isTwoPage ? 2 : 1);
		const isInlineZoomed = inlineScale > 1;

		// When zoomed in, we scale the actual width/height (not CSS transform)
		// so that the stage container's `overflow-auto` can scroll properly.
		// CSS `transform: scale()` doesn't change layout dimensions, so the
		// browser wouldn't know the content is larger than the viewport.
		const scaledWidth = pageWidth * inlineScale * (isTwoPage ? 2 : 1);
		const scaledHeight = pageHeight * inlineScale;

		return (
			<div className="relative flex h-full w-full flex-col">
				{/* Stage with book + side chevrons */}
				<div
					className={cn(
						"relative flex min-h-0 flex-1 items-center justify-center py-3",
						isInlineZoomed && "overflow-auto",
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

              When inline-zoomed, we also include the scale in the key so the
              book remounts with larger page dimensions (real layout size, not
              CSS transform) — this lets the stage's overflow-auto provide
              proper scrolling/panning in all directions. */}
				<div
					className="bg-white shadow-[0_10px_40px_-10px_rgba(0,0,0,0.45)]"
					style={{
						width: scaledWidth,
						height: scaledHeight,
						cursor: isInlineZoomed ? "grab" : undefined,
						// Block all pointer events from reaching HTMLFlipBook when zoomed
						// so StPageFlip's swipe/flip handlers can't fire. The prop
						// `useMouseEvents` alone is unreliable because StPageFlip
						// attaches listeners at construction and may not respond to
						// prop changes.
						pointerEvents: isInlineZoomed ? "none" : undefined,
					}}
				>
					{/* @ts-expect-error react-pageflip exports lack proper ref types */}
					<HTMLFlipBook
						key={`${pageWidth}x${pageHeight}x${inlineScale}`}
						ref={ref}
						width={pageWidth * inlineScale}
						height={pageHeight * inlineScale}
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
