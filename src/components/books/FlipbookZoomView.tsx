import {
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
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	RotateCcw,
	X,
	ZoomIn,
	ZoomOut,
} from "lucide-react";
import { CollapsibleToolbarPanel } from "@/components/books/CollapsibleToolbarPanel";
import {
	ReaderToolbarButton,
	ReaderToolbarDivider,
	ReaderToolbarExtras,
} from "@/components/books/ReaderToolbar";
import {
	FlipPage,
	type PageImageRegistry,
	type PageSrcSubscriber,
} from "@/components/books/FlipPage";
import { computeZoomLayout } from "@/components/books/book-reader-layout";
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
import { toolbarTransitionStyle } from "@/components/books/toolbar-motion";
import { useAnchoredStageResize } from "@/components/books/use-anchored-stage-resize";
import { useZoomOverlayGestures } from "@/components/books/use-zoom-overlay-gestures";
import { prefersReducedMotion } from "@/lib/smooth-scroll";
import { cn } from "@/lib/utils";

interface FlipbookZoomViewProps {
	pageImages: Array<string | null>;
	currentPage: number;
	numPages: number;
	containerSize: { width: number; height: number };
	/** Page height/width ratio captured from page 1 of the PDF. Drives
	 * landscape detection so landscape books render single-page. */
	pageAspectRatio: number;
	/** Request a high-resolution re-render of the given (1-indexed) pages when
	 * zoomed past the crisp threshold. */
	onRequestHiRes: (pages: number[], currentZoomFactor: number, pageWidth: number) => void;
	/** Map of 1-indexed page number to high-res blob URL. */
	hiResImages: Map<number, string>;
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

// Trigger hi-res immediately when the overlay opens (scale starts at 1.0)
// because the normal view's bitmap was rasterised for a smaller viewport.
const HIRES_ZOOM_THRESHOLD = 1.0;

export const FlipbookZoomView = memo(function FlipbookZoomView({
	pageImages,
	currentPage,
	numPages,
	containerSize,
	pageAspectRatio,
	onRequestHiRes,
	hiResImages,
	onFlip,
	onChangeState,
	onExitZoom,
	extraToolbarSlot,
}: FlipbookZoomViewProps) {
	const flipBookRef = useRef<FlipBookHandle>(null);
	const stageRef = useRef<HTMLDivElement>(null);
	const bookRef = useRef<HTMLDivElement>(null);
	const wrapperRef = useRef<HTMLDivElement>(null);

	// Fullscreen toolbar starts collapsed so the reading area stays unobstructed.
	const [toolbarExpanded, setToolbarExpanded] = useState(false);

	// Keep image sources in refs so FlipPage children stay stable across loads.
	const pageImagesRef = useRef<Array<string | null>>(pageImages);
	const hiResImagesRef = useRef<Map<number, string>>(hiResImages);
	const pageSubscribersRef = useRef<Map<number, PageSrcSubscriber>>(new Map());
	pageImagesRef.current = pageImages;
	hiResImagesRef.current = hiResImages;

	useEffect(() => {
		for (const [pn, sub] of pageSubscribersRef.current) {
			const url =
				hiResImagesRef.current.get(pn) ?? pageImagesRef.current[pn - 1] ?? null;
			sub(url);
		}
	}, [pageImages, hiResImages]);

	const registry = useMemo<PageImageRegistry>(
		() => ({
			subscribe: (pageNumber, setSrc) => {
				pageSubscribersRef.current.set(pageNumber, setSrc);
				return () => {
					const current = pageSubscribersRef.current.get(pageNumber);
					if (current === setSrc) pageSubscribersRef.current.delete(pageNumber);
				};
			},
			getInitialSrc: (pageNumber) =>
				hiResImagesRef.current.get(pageNumber) ??
				pageImagesRef.current[pageNumber - 1] ??
				null,
		}),
		[],
	);

	const { isTwoPage, pageWidth, pageHeight } = useMemo(
		() => computeZoomLayout(containerSize.width, containerSize.height, pageAspectRatio),
		[containerSize.width, containerSize.height, pageAspectRatio],
	);
	const bookW = bookFootprintWidth(pageWidth, isTwoPage);
	const bookH = pageHeight;
	const bookSize = useMemo<Size>(() => ({ width: bookW, height: bookH }), [bookW, bookH]);
	const bookSizeRef = useRef<Size>(bookSize);
	const containerSizeRef = useRef<Size>(containerSize);
	bookSizeRef.current = bookSize;
	containerSizeRef.current = containerSize;

	// Navigate via turnToPage because flipPrev/flipNext break in single-page mode.
	const navPrev = useCallback(() => {
		flipBookRef.current
			?.pageFlip()
			?.turnToPage(prevSpreadPage(currentPage, numPages, isTwoPage));
	}, [currentPage, numPages, isTwoPage]);

	const navNext = useCallback(() => {
		flipBookRef.current
			?.pageFlip()
			?.turnToPage(nextSpreadPage(currentPage, numPages, isTwoPage));
	}, [currentPage, numPages, isTwoPage]);

	const viewportSizeRef = useRef<() => Size>(() => containerSizeRef.current);
	const getViewportSize = useCallback(() => viewportSizeRef.current(), []);

	const {
		scale,
		isGesturing,
		isZoomed,
		canZoomIn,
		canZoomOut,
		getScale,
		getPan,
		applyResizedPan,
		handlePointerDown,
		handlePointerMove,
		endPointer,
		cancelPointer,
		handleDoubleClick,
		handleTouchEndDoubleTap,
		handleZoomIn,
		handleZoomOut,
		handleZoomReset,
	} = useZoomOverlayGestures({
		stageRef,
		wrapperRef,
		bookSize,
		getViewportSize,
		navPrev,
		navNext,
	});

	// Measured stage rect stays authoritative even when containerSize shrinks for header/banner.
	const { getViewportSize: getStageViewport, reanchor } = useAnchoredStageResize({
		stageRef,
		getContentSize: () => bookSizeRef.current,
		getFallbackViewport: () => containerSizeRef.current,
		getScale,
		getPan,
		onPanChange: applyResizedPan,
	});
	viewportSizeRef.current = getStageViewport;

	useEffect(() => {
		reanchor();
	}, [bookW, bookH, containerSize.width, containerSize.height, reanchor]);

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
				navPrev();
			} else if (e.key === "ArrowRight") {
				e.preventDefault();
				navNext();
			} else if ((e.key === "+" || e.key === "=") && !e.ctrlKey && !e.metaKey) {
				handleZoomIn();
			} else if (e.key === "-" && !e.ctrlKey && !e.metaKey) {
				handleZoomOut();
			} else if (e.key === "0") {
				handleZoomReset();
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onExitZoom, handleZoomIn, handleZoomOut, handleZoomReset, navPrev, navNext]);

	const handleFlipEvent = useCallback(
		(e: { data: number }) => onFlip(e.data),
		[onFlip],
	);
	const handleChangeStateEvent = useCallback(
		(e: { data: string }) => onChangeState?.(e.data),
		[onChangeState],
	);

	const atStart = isAtStart(currentPage, isTwoPage);
	const atEnd = isAtEnd(currentPage, numPages, isTwoPage);
	const pageCounter = pageLabel(currentPage, numPages, isTwoPage);

	const pageElements = useMemo(
		() =>
			Array.from({ length: numPages }, (_, idx) => (
				<FlipPage
					key={idx}
					pageNumber={idx + 1}
					registry={registry}
					surface="dark"
				/>
			)),
		[numPages, registry],
	);

	useEffect(() => {
		if (scale < HIRES_ZOOM_THRESHOLD) return;
		const valid = visiblePages(currentPage, numPages, isTwoPage);
		if (valid.length === 0) return;
		onRequestHiRes(valid, scale, pageWidth);
	}, [scale, currentPage, isTwoPage, numPages, pageWidth, onRequestHiRes]);

	const layoutReady = containerSize.width > 0;

	return (
		<div className="absolute inset-0 z-30 flex select-none flex-col bg-[#444]">
			<div
				ref={stageRef}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={endPointer}
				onPointerCancel={cancelPointer}
				onDoubleClick={handleDoubleClick}
				onTouchEnd={handleTouchEndDoubleTap}
				className="relative flex min-h-full min-w-full flex-1 items-center justify-center overflow-hidden"
				style={{
					touchAction: "none",
					cursor: isGesturing ? "grabbing" : isZoomed ? "grab" : "default",
				}}
			>
				{layoutReady && (
					<div
						ref={bookRef}
						className="bg-white shadow-[0_20px_60px_-15px_rgba(0,0,0,0.6)]"
						style={{
							width: bookW,
							height: bookH,
							transformOrigin: "center center",
							transform: "translate3d(0,0,0) scale(1)",
						}}
					>
						<div
							ref={wrapperRef}
							style={{
								width: "100%",
								height: "100%",
								transformOrigin: "center center",
								willChange: "transform",
							}}
						>
							{/* @ts-expect-error react-pageflip exports lack proper ref types */}
							<HTMLFlipBook
								key={`${isTwoPage ? 2 : 1}:${pageWidth}x${pageHeight}`}
								ref={flipBookRef}
								{...flipbookConfig({
									pageWidth,
									pageHeight,
									isTwoPage,
									reducedMotion: prefersReducedMotion(),
									useMouseEvents: false,
									showPageCorners: false,
									mobileScrollSupport: false,
									maxWidth: 3200,
									maxHeight: 4000,
								})}
								startPage={currentPage}
								onFlip={handleFlipEvent}
								onChangeState={handleChangeStateEvent}
							>
								{pageElements}
							</HTMLFlipBook>
						</div>
					</div>
				)}
			</div>

			<div className="pointer-events-none absolute inset-x-2 top-3 z-40 flex justify-center">
				<div
					className={cn(
						"pointer-events-auto flex items-center gap-0.5 rounded-full border border-white/10",
						"bg-stone-950/85 px-1 py-1 shadow-2xl backdrop-blur-md",
						"transition-[padding,box-shadow] motion-reduce:transition-none",
						toolbarExpanded && "px-3.5",
					)}
					style={{
						...toolbarTransitionStyle,
						transitionProperty: "padding, box-shadow",
					}}
				>
					<ReaderToolbarButton
						size="touch"
						label={toolbarExpanded ? "Sembunyikan toolbar" : "Tampilkan toolbar"}
						onClick={() => setToolbarExpanded((expanded) => !expanded)}
						ariaExpanded={toolbarExpanded}
					>
						<ChevronDown
							className={cn(
								"h-4 w-4 transition-transform motion-reduce:transition-none",
								toolbarExpanded && "rotate-180",
							)}
							style={{
								...toolbarTransitionStyle,
								transitionProperty: "transform",
							}}
						/>
					</ReaderToolbarButton>

					<CollapsibleToolbarPanel
						expanded={toolbarExpanded}
						innerClassName="gap-0.5"
						gap={0.5}
					>
						<ReaderToolbarButton
							size="touch"
							label="Perkecil"
							onClick={handleZoomOut}
							disabled={!canZoomOut}
							focusable={toolbarExpanded}
						>
							<ZoomOut className="h-4 w-4" />
						</ReaderToolbarButton>

						<span className="min-w-[38px] text-center text-xs tabular-nums text-white/70">
							{Math.round(scale * 100)}%
						</span>

						<ReaderToolbarButton
							size="touch"
							label="Perbesar"
							onClick={handleZoomIn}
							disabled={!canZoomIn}
							focusable={toolbarExpanded}
						>
							<ZoomIn className="h-4 w-4" />
						</ReaderToolbarButton>

						<ReaderToolbarButton
							size="touch"
							label="Reset zoom"
							onClick={handleZoomReset}
							disabled={!canZoomOut}
							focusable={toolbarExpanded}
						>
							<RotateCcw className="h-3.5 w-3.5" />
						</ReaderToolbarButton>

						<ReaderToolbarDivider className="mx-0.5" />

						<ReaderToolbarButton
							size="touch"
							label="Halaman sebelumnya"
							onClick={navPrev}
							disabled={atStart}
							focusable={toolbarExpanded}
						>
							<ChevronLeft className="h-4 w-4" />
						</ReaderToolbarButton>

						<span className="min-w-[80px] text-center text-xs tabular-nums text-white/70">
							{pageCounter}
						</span>

						<ReaderToolbarButton
							size="touch"
							label="Halaman berikutnya"
							onClick={navNext}
							disabled={atEnd}
							focusable={toolbarExpanded}
						>
							<ChevronRight className="h-4 w-4" />
						</ReaderToolbarButton>

						<ReaderToolbarExtras dividerClassName="mx-0.5">
							{extraToolbarSlot}
						</ReaderToolbarExtras>
					</CollapsibleToolbarPanel>

					<div
						className={cn(
							"mx-0.5 h-4 w-px bg-white/15 transition-opacity motion-reduce:transition-none",
							toolbarExpanded ? "opacity-100" : "opacity-30",
						)}
						style={{
							...toolbarTransitionStyle,
							transitionProperty: "opacity",
						}}
						aria-hidden="true"
					/>

					<ReaderToolbarButton
						size="touch"
						label="Keluar layar penuh"
						onClick={onExitZoom}
						tone="accent"
					>
						<X className="h-4 w-4" />
					</ReaderToolbarButton>
				</div>
			</div>
		</div>
	);
});

export default FlipbookZoomView;
