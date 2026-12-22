import {
	useCallback,
	useEffect,
	useRef,
	useState,
	type ReactNode,
} from "react";
import {
	ChevronUp,
	Loader2,
	ZoomIn,
	ZoomOut,
} from "lucide-react";
import { CollapsibleToolbarPanel } from "@/components/books/CollapsibleToolbarPanel";
import { MobilePageNavigation } from "./MobilePageNavigation";
import {
	ReaderToolbarButton,
	ReaderToolbarExtras,
} from "@/components/books/ReaderToolbar";
import { toolbarTransitionStyle } from "@/components/books/toolbar-motion";
import { prefersReducedMotion } from "@/lib/smooth-scroll";
import { cn } from "@/lib/utils";
import {
	adjustPanForScale,
	clampPan,
	clampScale,
	MIN_SCALE,
	MAX_SCALE,
	type Point,
} from "./reader-gesture";
import { useAnchoredStageResize } from "./use-anchored-stage-resize";
import { useMobilePageGestures } from "./use-mobile-page-gestures";

interface MobilePageReaderProps {
	pageImages: Array<string | null>;
	numPages: number;
	currentPage: number;
	onFlipPrev: () => void;
	onFlipNext: () => void;
	onJumpToPage: (page: number) => void;
	extraToolbarSlot?: ReactNode;
}

const ZOOM_BUTTON_STEP = 0.5;
const TRANSITION = "transform 200ms ease-out";

/**
 * Single-page mobile reader with custom pinch-zoom + drag-pan.
 *
 * Mounted by `CleanFlipbookReader` when the viewport is < 768px wide. Page
 * navigation is button-only (no swipe) so finger gestures never compete with
 * page changes. Gesture math lives in `./reader-gesture.ts`, resize anchoring
 * in `./use-anchored-stage-resize.ts`, and pointer handling in
 * `./use-mobile-page-gestures.ts`.
 */
export function MobilePageReader({
	pageImages,
	numPages,
	currentPage,
	onFlipPrev,
	onFlipNext,
	onJumpToPage,
	extraToolbarSlot,
}: MobilePageReaderProps) {
	const [scale, setScale] = useState(MIN_SCALE);
	const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
	const [animateTransform, setAnimateTransform] = useState(false);
	// Bottom toolbar expanded by default on mobile (user can collapse via chevron).
	const [toolbarExpanded, setToolbarExpanded] = useState(true);

	const stageRef = useRef<HTMLDivElement>(null);
	const contentRef = useRef<HTMLDivElement>(null);
	const imgRef = useRef<HTMLImageElement>(null);

	const scaleRef = useRef(MIN_SCALE);
	const panRef = useRef<Point>({ x: 0, y: 0 });
	const rafRef = useRef(0);
	const animateTransformRef = useRef(false);

	useEffect(() => {
		return () => {
			if (rafRef.current) {
				cancelAnimationFrame(rafRef.current);
				rafRef.current = 0;
			}
		};
	}, []);

	/** Apply the current transform ref to the content layer via rAF. */
	const applyTransform = useCallback(() => {
		if (rafRef.current) return;
		rafRef.current = requestAnimationFrame(() => {
			rafRef.current = 0;
			const el = contentRef.current;
			if (!el) return;
			const { x, y } = panRef.current;
			el.style.transition = animateTransformRef.current ? TRANSITION : "none";
			el.style.transform = `translate(${x}px, ${y}px) scale(${scaleRef.current})`;
		});
	}, []);

	/** Sync ref values back to React state at gesture end. */
	const syncState = useCallback(() => {
		setScale(scaleRef.current);
		setPan({ ...panRef.current });
	}, []);

	const handleResizePan = useCallback((nextPan: Point, curScale: number) => {
		if (rafRef.current) {
			cancelAnimationFrame(rafRef.current);
			rafRef.current = 0;
		}
		panRef.current = nextPan;
		animateTransformRef.current = false;
		const contentEl = contentRef.current;
		if (contentEl) {
			contentEl.style.transition = "none";
			contentEl.style.transform = `translate(${nextPan.x}px, ${nextPan.y}px) scale(${curScale})`;
		}
		setAnimateTransform(false);
		setPan({ ...nextPan });
	}, []);

	const { stageRectRef, contentSizeRef, refreshRects } = useAnchoredStageResize({
		stageRef,
		getContentSize: () => {
			const img = imgRef.current;
			// Use offsetWidth/offsetHeight for pre-transform size so clampPan computes true overflow.
			return img
				? { width: img.offsetWidth || 0, height: img.offsetHeight || 0 }
				: { width: 0, height: 0 };
		},
		getScale: () => scaleRef.current,
		getPan: () => panRef.current,
		onPanChange: handleResizePan,
	});

	const {
		handlePointerDown,
		handlePointerMove,
		handlePointerUp,
		handlePointerCancel,
		resetGestures,
	} = useMobilePageGestures({
		stageRef,
		contentRef,
		stageRectRef,
		contentSizeRef,
		scaleRef,
		panRef,
		animateTransformRef,
		setAnimateTransform,
		refreshRects,
		applyTransform,
		syncState,
	});

	// Reset zoom, pan, and in-flight gesture state on every page change.
	useEffect(() => {
		if (rafRef.current) {
			cancelAnimationFrame(rafRef.current);
			rafRef.current = 0;
		}
		scaleRef.current = MIN_SCALE;
		panRef.current = { x: 0, y: 0 };
		animateTransformRef.current = false;
		setScale(MIN_SCALE);
		setPan({ x: 0, y: 0 });
		setAnimateTransform(false);
		resetGestures();
		const contentEl = contentRef.current;
		if (contentEl) {
			contentEl.style.transition = "none";
			contentEl.style.transform = "";
		}
		const stageEl = stageRef.current;
		if (stageEl) stageEl.style.transform = "";
	}, [currentPage, resetGestures]);

	const stepZoom = useCallback(
		(delta: number) => {
			if (
				contentSizeRef.current.width <= 0 ||
				contentSizeRef.current.height <= 0
			) {
				refreshRects();
			}
			const curScale = scaleRef.current;
			const curPan = panRef.current;
			const newScale = clampScale(curScale + delta);
			if (newScale === curScale) return;
			const stage = stageRectRef.current;
			const adjusted = adjustPanForScale(curPan, { x: 0, y: 0 }, curScale, newScale);
			const clamped = clampPan(
				adjusted,
				newScale,
				{ width: stage.width, height: stage.height },
				contentSizeRef.current,
			);
			const shouldAnimate = !prefersReducedMotion();
			animateTransformRef.current = shouldAnimate;
			setAnimateTransform(shouldAnimate);
			scaleRef.current = newScale;
			panRef.current = clamped;
			syncState();
			applyTransform();
		},
		[contentSizeRef, stageRectRef, refreshRects, syncState, applyTransform],
	);

	const zoomIn = useCallback(() => stepZoom(ZOOM_BUTTON_STEP), [stepZoom]);
	const zoomOut = useCallback(() => stepZoom(-ZOOM_BUTTON_STEP), [stepZoom]);

	const canZoomIn = scale < MAX_SCALE;
	const canZoomOut = scale > MIN_SCALE;
	const src = pageImages[currentPage] ?? null;

	return (
		<div className="relative flex h-full w-full flex-col">
			<div
				ref={stageRef}
				className="relative min-h-0 flex-1 overflow-hidden bg-[#6e6e6e] select-none"
				style={{ touchAction: "none" }}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onPointerCancel={handlePointerCancel}
			>
				<div
					ref={contentRef}
					className="absolute inset-0 flex items-center justify-center will-change-[transform]"
					style={{
						transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
						transformOrigin: "center center",
						transition: animateTransform ? TRANSITION : "none",
					}}
				>
					{src ? (
						<img
							ref={imgRef}
							src={src}
							alt={`Halaman ${currentPage + 1}`}
							className="max-h-full max-w-full object-contain select-none"
							style={{ imageRendering: "crisp-edges" }}
							draggable={false}
							decoding="async"
							onLoad={refreshRects}
							{...(currentPage === 0 ? { fetchpriority: "high" as const } : {})}
						/>
					) : (
						<Loader2 className="h-8 w-8 animate-spin text-white/80" />
					)}
				</div>
			</div>

			<MobilePageNavigation
				currentPage={currentPage}
				numPages={numPages}
				onPrev={onFlipPrev}
				onNext={onFlipNext}
				onJump={onJumpToPage}
			/>

			{/* Zoom and offline controls can collapse without hiding navigation. */}
			<div
				className={cn(
					"relative z-10 flex h-[45px] shrink-0 items-center gap-1.5 border-t border-white/5 bg-black/40 backdrop-blur-sm",
					"transition-[padding] motion-reduce:transition-none",
					toolbarExpanded
						? "justify-start overflow-x-auto px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
						: "justify-center px-2",
				)}
				style={{
					...toolbarTransitionStyle,
					transitionProperty: "padding",
				}}
			>
				<ReaderToolbarButton
					label={toolbarExpanded ? "Sembunyikan toolbar" : "Tampilkan toolbar"}
					onClick={() => setToolbarExpanded((expanded) => !expanded)}
					ariaExpanded={toolbarExpanded}
					size="touch"
				>
					<ChevronUp
						className={cn(
							"h-5 w-5 transition-transform motion-reduce:transition-none",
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
					className={toolbarExpanded ? "flex-1" : undefined}
					innerClassName="min-w-0 flex-1"
					gap={1.5}
				>
					<ReaderToolbarButton
						label="Perkecil"
						onClick={zoomOut}
						disabled={!canZoomOut}
						focusable={toolbarExpanded}
						size="touch"
					>
						<ZoomOut className="h-4 w-4" />
					</ReaderToolbarButton>

					<ReaderToolbarButton
						label="Perbesar"
						onClick={zoomIn}
						disabled={!canZoomIn}
						focusable={toolbarExpanded}
						size="touch"
					>
						<ZoomIn className="h-4 w-4" />
					</ReaderToolbarButton>

					<ReaderToolbarExtras dividerClassName="mx-0.5">
						{extraToolbarSlot}
					</ReaderToolbarExtras>
				</CollapsibleToolbarPanel>
			</div>
		</div>
	);
}

export default MobilePageReader;
