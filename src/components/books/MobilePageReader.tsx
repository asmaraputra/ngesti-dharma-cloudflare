import {
	useCallback,
	useEffect,
	useRef,
	useState,
	type PointerEvent as ReactPointerEvent,
	type ReactNode,
} from "react";
import {
	ChevronLeft,
	ChevronRight,
	Loader2,
	RotateCcw,
	ZoomIn,
	ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
	adjustPanForScale,
	clampPan,
	clampScale,
	midpoint,
	MIN_SCALE,
	MAX_SCALE,
	nextDoubleTapScale,
	pinchDistance,
	type Point,
	type Size,
} from "./mobile-gesture";

interface MobilePageReaderProps {
	pageImages: Array<string | null>;
	numPages: number;
	currentPage: number;
	onFlipPrev: () => void;
	onFlipNext: () => void;
	onJumpToPage: (page: number) => void;
	extraToolbarSlot?: ReactNode;
}

const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_PX = 24;
const ZOOM_BUTTON_STEP = 0.5;
const TRANSITION = "transform 200ms ease-out";

interface PinchAnchor {
	dist: number;
	scale: number;
	pan: Point;
	focal: Point;
	viewport: Size;
}

/**
 * Single-page mobile reader with custom pinch-zoom + drag-pan.
 *
 * Mounted by `CleanFlipbookReader` when the viewport is < 768px wide. Page
 * navigation is button-only — no swipe — so finger gestures (pinch / pan)
 * never compete with page changes, the root cause of jitter on the
 * react-pageflip mobile path.
 *
 * Gesture math lives in `./mobile-gesture.ts` (pure, unit-tested). This file
 * owns only DOM wiring + transient state (active pointers, pinch anchor,
 * double-tap detector).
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
	const [isGesturing, setIsGesturing] = useState(false);
	const [isScrubbing, setIsScrubbing] = useState(false);

	const stageRef = useRef<HTMLDivElement>(null);
	const imgRef = useRef<HTMLImageElement>(null);
	const scrubberRef = useRef<HTMLDivElement>(null);

	const pointersRef = useRef<Map<number, Point>>(new Map());
	const lastSinglePointerRef = useRef<Point | null>(null);
	const pinchAnchorRef = useRef<PinchAnchor | null>(null);
	const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(
		null,
	);

	// Reset zoom + pan on every page change. Clears any in-flight gesture
	// bookkeeping so a stale pinch anchor from the previous page can't hijack
	// the next page's first gesture.
	useEffect(() => {
		setScale(MIN_SCALE);
		setPan({ x: 0, y: 0 });
		pointersRef.current.clear();
		lastSinglePointerRef.current = null;
		pinchAnchorRef.current = null;
		lastTapRef.current = null;
		setIsGesturing(false);
	}, [currentPage]);

	const stageViewport = useCallback((): Size => {
		const el = stageRef.current;
		if (!el) return { width: 0, height: 0 };
		const rect = el.getBoundingClientRect();
		return { width: rect.width, height: rect.height };
	}, []);

	const stageContent = useCallback((): Size => {
		const img = imgRef.current;
		if (!img) return { width: 0, height: 0 };
		const rect = img.getBoundingClientRect();
		return { width: rect.width, height: rect.height };
	}, []);

	const stageRelative = useCallback((clientX: number, clientY: number): Point => {
		const el = stageRef.current;
		if (!el) return { x: 0, y: 0 };
		const rect = el.getBoundingClientRect();
		return {
			x: clientX - (rect.left + rect.width / 2),
			y: clientY - (rect.top + rect.height / 2),
		};
	}, []);

	const handlePointerDown = useCallback(
		(e: ReactPointerEvent<HTMLDivElement>) => {
			// Avoid hijacking pointer events that originated on toolbar buttons
			// rendered inside the stage (none today, but cheap insurance).
			if ((e.target as HTMLElement).closest("button, a, input")) return;

			const point: Point = { x: e.clientX, y: e.clientY };
			pointersRef.current.set(e.pointerId, point);
			try {
				e.currentTarget.setPointerCapture(e.pointerId);
			} catch {
				// Some browsers throw if the pointer isn't capturable; safe to ignore.
			}

			setIsGesturing(true);

			if (pointersRef.current.size === 1) {
				lastSinglePointerRef.current = point;
				pinchAnchorRef.current = null;
			} else if (pointersRef.current.size === 2) {
				const [p1, p2] = Array.from(pointersRef.current.values());
				const mid = midpoint(p1, p2);
				pinchAnchorRef.current = {
					dist: pinchDistance(p1, p2),
					scale,
					pan,
					focal: stageRelative(mid.x, mid.y),
					viewport: stageViewport(),
					content: stageContent(),
				};
				lastSinglePointerRef.current = null;
			}
		},
		[pan, scale, stageRelative, stageViewport, stageContent],
	);

	const handlePointerMove = useCallback(
		(e: ReactPointerEvent<HTMLDivElement>) => {
			if (!pointersRef.current.has(e.pointerId)) return;

			const point: Point = { x: e.clientX, y: e.clientY };
			pointersRef.current.set(e.pointerId, point);

			const anchor = pinchAnchorRef.current;
			if (pointersRef.current.size === 2 && anchor) {
				const [p1, p2] = Array.from(pointersRef.current.values());
				const newDist = pinchDistance(p1, p2);
				if (newDist === 0) return;
				const newMid = midpoint(p1, p2);
				const currentFocal = stageRelative(newMid.x, newMid.y);

				const newScale = clampScale(anchor.scale * (newDist / anchor.dist));
				// Pure scale-only adjustment: keep the start focal under start fingers.
				const adjusted = adjustPanForScale(
					anchor.pan,
					anchor.focal,
					anchor.scale,
					newScale,
				);
				// Add the finger translation (midpoint drift) on top.
				const raw: Point = {
					x: adjusted.x + (currentFocal.x - anchor.focal.x),
					y: adjusted.y + (currentFocal.y - anchor.focal.y),
				};
				const clamped = clampPan(
					raw,
					newScale,
					anchor.viewport,
					anchor.content,
				);
				setScale(newScale);
				setPan(clamped);
				return;
			}

			if (
				pointersRef.current.size === 1 &&
				scale > MIN_SCALE &&
				lastSinglePointerRef.current
			) {
				const last = lastSinglePointerRef.current;
				const dx = point.x - last.x;
				const dy = point.y - last.y;
				lastSinglePointerRef.current = point;
				const viewport = stageViewport();
				const content = stageContent();
				setPan((prev) =>
					clampPan(
						{ x: prev.x + dx, y: prev.y + dy },
						scale,
						viewport,
						content,
					),
				);
				return;
			}

			// Track latest single-pointer position even when not panning yet (e.g.
			// scale === 1) so a subsequent zoom-in via double-tap doesn't jump.
			if (pointersRef.current.size === 1) {
				lastSinglePointerRef.current = point;
			}
		},
		[scale, stageRelative, stageViewport, stageContent],
	);

	const handleDoubleTapAt = useCallback(
		(clientX: number, clientY: number) => {
			const focal = stageRelative(clientX, clientY);
			const newScale = nextDoubleTapScale(scale);
			if (newScale === MIN_SCALE) {
				setScale(MIN_SCALE);
				setPan({ x: 0, y: 0 });
				return;
			}
			const adjusted = adjustPanForScale(pan, focal, scale, newScale);
			const viewport = stageViewport();
			const content = stageContent();
			setScale(newScale);
			setPan(clampPan(adjusted, newScale, viewport, content));
		},
		[pan, scale, stageRelative, stageViewport, stageContent],
	);

	const handlePointerUp = useCallback(
		(e: ReactPointerEvent<HTMLDivElement>) => {
			if (!pointersRef.current.has(e.pointerId)) return;
			const last = pointersRef.current.get(e.pointerId);
			pointersRef.current.delete(e.pointerId);
			try {
				e.currentTarget.releasePointerCapture(e.pointerId);
			} catch {
				// no-op
			}

			if (pointersRef.current.size === 0) {
				// Tap / double-tap detection.
				if (last) {
					const now = Date.now();
					const prev = lastTapRef.current;
					if (
						prev &&
						now - prev.time < DOUBLE_TAP_MS &&
						Math.hypot(last.x - prev.x, last.y - prev.y) < DOUBLE_TAP_PX
					) {
						handleDoubleTapAt(last.x, last.y);
						lastTapRef.current = null;
					} else {
						lastTapRef.current = { time: now, x: last.x, y: last.y };
					}
				}
				lastSinglePointerRef.current = null;
				pinchAnchorRef.current = null;
				setIsGesturing(false);
			} else if (pointersRef.current.size === 1) {
				// Pinch ended with one finger still down — drop into pan mode.
				pinchAnchorRef.current = null;
				const remaining = Array.from(pointersRef.current.values())[0];
				lastSinglePointerRef.current = remaining ?? null;
			}
		},
		[handleDoubleTapAt],
	);

	const zoomIn = useCallback(() => {
		const newScale = clampScale(scale + ZOOM_BUTTON_STEP);
		if (newScale === scale) return;
		const viewport = stageViewport();
		const content = stageContent();
		const adjusted = adjustPanForScale(pan, { x: 0, y: 0 }, scale, newScale);
		setScale(newScale);
		setPan(clampPan(adjusted, newScale, viewport, content));
	}, [pan, scale, stageViewport, stageContent]);

	const zoomOut = useCallback(() => {
		const newScale = clampScale(scale - ZOOM_BUTTON_STEP);
		if (newScale === scale) return;
		const viewport = stageViewport();
		const content = stageContent();
		const adjusted = adjustPanForScale(pan, { x: 0, y: 0 }, scale, newScale);
		setScale(newScale);
		setPan(clampPan(adjusted, newScale, viewport, content));
	}, [pan, scale, stageViewport, stageContent]);

	const zoomReset = useCallback(() => {
		setScale(MIN_SCALE);
		setPan({ x: 0, y: 0 });
	}, []);

	// Scrubber wiring (mirrors FlipbookNormalView).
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
		(e: ReactPointerEvent<HTMLDivElement>) => {
			e.preventDefault();
			e.stopPropagation();
			e.currentTarget.setPointerCapture(e.pointerId);
			setIsScrubbing(true);
			jumpFromClientX(e.clientX);
		},
		[jumpFromClientX],
	);

	const handleScrubberPointerMove = useCallback(
		(e: ReactPointerEvent<HTMLDivElement>) => {
			if (!isScrubbing) return;
			jumpFromClientX(e.clientX);
		},
		[isScrubbing, jumpFromClientX],
	);

	const handleScrubberPointerUp = useCallback(
		(e: ReactPointerEvent<HTMLDivElement>) => {
			try {
				e.currentTarget.releasePointerCapture(e.pointerId);
			} catch {
				// no-op
			}
			setIsScrubbing(false);
		},
		[],
	);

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

	const atStart = currentPage <= 0;
	const atEnd = currentPage >= numPages - 1;
	const canZoomIn = scale < MAX_SCALE;
	const canZoomOut = scale > MIN_SCALE;
	const isZoomed = scale > MIN_SCALE;
	const src = pageImages[currentPage] ?? null;
	const pageLabel = numPages === 0 ? "—" : `${currentPage + 1} / ${numPages}`;

	return (
		<div className="relative flex h-full w-full flex-col">
			<div
				ref={stageRef}
				className="relative min-h-0 flex-1 overflow-hidden bg-[#6e6e6e] select-none"
				style={{ touchAction: "none" }}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onPointerCancel={handlePointerUp}
			>
				<div
					className="absolute inset-0 flex items-center justify-center"
					style={{
						transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
						transformOrigin: "center center",
						transition: isGesturing ? "none" : TRANSITION,
						willChange: "transform",
					}}
				>
					{src ? (
						<img
							ref={imgRef}
							src={src}
							alt={`Halaman ${currentPage + 1}`}
							className="max-h-full max-w-full object-contain select-none"
							draggable={false}
							decoding="async"
						/>
					) : (
						<Loader2 className="h-8 w-8 animate-spin text-white/80" />
					)}
				</div>
			</div>

			{/* Bottom toolbar */}
			<div className="relative z-10 flex h-11 shrink-0 items-center gap-1.5 border-t border-white/5 bg-black/40 px-2 backdrop-blur-sm">
				<Button
					type="button"
					variant="ghost"
					size="icon"
					onClick={onFlipPrev}
					disabled={atStart}
					title="Halaman sebelumnya"
					aria-label="Halaman sebelumnya"
					className="h-8 w-8 shrink-0 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
				>
					<ChevronLeft className="h-5 w-5" />
				</Button>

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

				<span className="shrink-0 text-xs tabular-nums text-white/70 min-w-[56px] text-center">
					{pageLabel}
				</span>

				<Button
					type="button"
					variant="ghost"
					size="icon"
					onClick={onFlipNext}
					disabled={atEnd}
					title="Halaman berikutnya"
					aria-label="Halaman berikutnya"
					className="h-8 w-8 shrink-0 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
				>
					<ChevronRight className="h-5 w-5" />
				</Button>

				<div className="mx-0.5 h-4 w-px bg-white/15" aria-hidden="true" />

				<Button
					type="button"
					variant="ghost"
					size="icon"
					onClick={zoomOut}
					disabled={!canZoomOut}
					title="Perkecil"
					aria-label="Perkecil"
					className="h-8 w-8 shrink-0 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
				>
					<ZoomOut className="h-4 w-4" />
				</Button>

				<Button
					type="button"
					variant="ghost"
					size="icon"
					onClick={zoomIn}
					disabled={!canZoomIn}
					title="Perbesar"
					aria-label="Perbesar"
					className="h-8 w-8 shrink-0 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
				>
					<ZoomIn className="h-4 w-4" />
				</Button>

				<Button
					type="button"
					variant="ghost"
					size="icon"
					onClick={zoomReset}
					disabled={!isZoomed}
					title="Reset zoom"
					aria-label="Reset zoom"
					className="h-8 w-8 shrink-0 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
				>
					<RotateCcw className="h-4 w-4" />
				</Button>

				{extraToolbarSlot ? (
					<>
						<div className="mx-0.5 h-4 w-px bg-white/15" aria-hidden="true" />
						{extraToolbarSlot}
					</>
				) : null}
			</div>
		</div>
	);
}

export default MobilePageReader;
