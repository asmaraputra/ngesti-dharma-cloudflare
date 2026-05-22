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
	onEnterZoom: () => void;
	onFlipNext: () => void;
	onFlipPrev: () => void;
	onJumpToPage: (page: number) => void;
	onToggleFullscreen: () => void;
	isFullscreen: boolean;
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
				onToggleFullscreen,
				isFullscreen,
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

			const atStart = currentPage <= 0;
			const atEnd = currentPage >= numPages - 1;

			return (
				<div className="relative flex h-full w-full flex-col">
					{/* Stage with book + side chevrons */}
					<div className="relative flex min-h-0 flex-1 items-center justify-center py-3">
						{/* Left ghost chevron */}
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
              the user on the same page across the remount. */}
						<div
							className="bg-white shadow-[0_10px_40px_-10px_rgba(0,0,0,0.45)]"
							style={{
								width: pageWidth * (isTwoPage ? 2 : 1),
								height: pageHeight,
							}}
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
								useMouseEvents
								swipeDistance={30}
								showPageCorners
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

						{/* Right ghost chevron */}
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
							className="group relative flex h-6 min-w-0 flex-1 cursor-pointer items-center touch-none"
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
							<Button
								type="button"
								variant="ghost"
								size="icon"
								onClick={onEnterZoom}
								title="Perbesar"
								aria-label="Perbesar"
								className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white"
							>
								<ZoomIn className="h-4 w-4" />
							</Button>

							<Button
								type="button"
								variant="ghost"
								size="icon"
								onClick={onToggleFullscreen}
								title={isFullscreen ? "Keluar layar penuh" : "Layar penuh"}
								aria-label={isFullscreen ? "Keluar layar penuh" : "Layar penuh"}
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
