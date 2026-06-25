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
	ChevronUp,
	Loader2,
	RotateCcw,
	ZoomIn,
	ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CollapsibleToolbarPanel } from "@/components/books/CollapsibleToolbarPanel";
import { toolbarTransitionStyle } from "@/components/books/toolbar-motion";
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
	content: Size;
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
 *
 * ## Performance model (G1/G2/G3)
 *
 * During active gestures (pinch/pan) we write transforms **imperatively** to
 * the DOM via `requestAnimationFrame` — React state (`scale`/`pan`) is only
 * synced at gesture END so toolbar labels + scrubber update once, not 60×/sec.
 *
 * The bottom toolbar is collapsed by default; expand/collapse is explicit via
 * the chevron button. Pinch-zoom and double-tap zoom work without expanding.
 *
 * `getBoundingClientRect()` is cached at pointerDown and reused for the
 * duration of the gesture (G2), avoiding layout thrashing per pointermove.
 *
 * All gesture callbacks read `scale`/`pan` from refs (G3) so their dependency
 * arrays are empty — no cascade re-creation of closures during movement.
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
	// ── React state: drives toolbar labels + scrubber, NOT the transform ──
	const [scale, setScale] = useState(MIN_SCALE);
	const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
	const [isGesturing, setIsGesturing] = useState(false);
	const [isScrubbing, setIsScrubbing] = useState(false);
	// Bottom toolbar starts collapsed; expand reveals nav + zoom controls.
	const [toolbarExpanded, setToolbarExpanded] = useState(false);

	// Clear any pending single-tap timer on unmount only.
	// NOTE: we intentionally do NOT auto-collapse on currentPage change.
	// Page navigation (prev/next/scrubber) is driven from inside the toolbar,
	// so forcing collapse would close the controls after every tap, forcing
	// the user to re-expand on every page turn.
	useEffect(() => {
		return () => {
			if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
		};
	}, []);

	// ── Refs for imperative transform (G1) ──
	const stageRef = useRef<HTMLDivElement>(null);
	const contentRef = useRef<HTMLDivElement>(null); // elemen yang menerima transform (translate + scale)
	const imgRef = useRef<HTMLImageElement>(null);
	const scrubberRef = useRef<HTMLDivElement>(null);

	// Mirror of `scale`/`pan` state, updated synchronously so gesture
	// handlers always read the latest value without depending on state.
	const scaleRef = useRef(MIN_SCALE);
	const panRef = useRef<Point>({ x: 0, y: 0 });

	// Pending rAF handle — coalesces multiple pointermove events into one
	// DOM write per animation frame.
	const rafRef = useRef(0);

	const pointersRef = useRef<Map<number, Point>>(new Map());
	const lastSinglePointerRef = useRef<Point | null>(null);
	const pinchAnchorRef = useRef<PinchAnchor | null>(null);
	const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(
		null,
	);
	// Tracks the pointer-down position so we can distinguish a tap (minimal
	// movement) from a drag/pan gesture in handlePointerUp.
	const pointerDownPosRef = useRef<Map<number, Point>>(new Map());
	// Pending single-tap timer: if a second tap doesn't arrive within
	// DOUBLE_TAP_MS, the first tap is treated as a single tap (toggle toolbar).
	const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	// Cached getBoundingClientRect values for the current gesture (G2).
	// Invalidated on resize; populated at pointerDown.
	const cachedViewportRef = useRef<Size>({ width: 0, height: 0 });
	const cachedContentRef = useRef<Size>({ width: 0, height: 0 });

	/** Apply the current transform ref to the content layer via rAF (selama gesture). */
	const applyTransform = useCallback(() => {
		if (rafRef.current) return; // already scheduled
		rafRef.current = requestAnimationFrame(() => {
			rafRef.current = 0;
			const el = contentRef.current;
			if (!el) return;
			const { x, y } = panRef.current;
			el.style.transform = `translate(${x}px, ${y}px) scale(${scaleRef.current})`;
		});
	}, []);

	/** Sync ref values back to React state (called at gesture end). */
	const syncState = useCallback(() => {
		setScale(scaleRef.current);
		setPan({ ...panRef.current });
	}, []);

	// Reset zoom + pan on every page change. Clears any in-flight gesture
	// bookkeeping so a stale pinch anchor from the previous page can't hijack
	// the next page's first gesture.
	useEffect(() => {
		// Cancel any pending rAF transform
		if (rafRef.current) {
			cancelAnimationFrame(rafRef.current);
			rafRef.current = 0;
		}
		scaleRef.current = MIN_SCALE;
		panRef.current = { x: 0, y: 0 };
		setScale(MIN_SCALE);
		setPan({ x: 0, y: 0 });
		pointersRef.current.clear();
		lastSinglePointerRef.current = null;
		pinchAnchorRef.current = null;
		lastTapRef.current = null;
		setIsGesturing(false);
		// Clear imperative transform pada content layer + pastikan stage bersih
		const contentEl = contentRef.current;
		if (contentEl) contentEl.style.transform = "";
		const stageEl = stageRef.current;
		if (stageEl) stageEl.style.transform = "";
	}, [currentPage]);

	// Cache viewport/content rects on mount and resize (G2).
	// The gesture handlers read from these refs instead of calling
	// getBoundingClientRect() on every pointermove.
	const updateCachedRects = useCallback(() => {
		const stage = stageRef.current;
		const img = imgRef.current;
		if (stage) {
			const r = stage.getBoundingClientRect();
			cachedViewportRef.current = { width: r.width, height: r.height };
		}
		if (img) {
			// Gunakan offsetWidth/offsetHeight agar mendapatkan ukuran dasar (pre-transform)
			// Bukan getBoundingClientRect yang sudah termasuk scale visual.
			// Ini penting supaya clampPan menghitung overflow dengan benar.
			cachedContentRef.current = {
				width: img.offsetWidth || 0,
				height: img.offsetHeight || 0,
			};
		}
	}, []);

	// Keep cached rects fresh on resize.
	useEffect(() => {
		const el = stageRef.current;
		if (!el) return;
		const obs = new ResizeObserver(() => updateCachedRects());
		obs.observe(el);
		return () => obs.disconnect();
	}, [updateCachedRects]);

	// ── Gesture helpers that read from refs (stable deps, G3) ──

	const stageRelativeFromCached = useCallback(
		(clientX: number, clientY: number): Point => {
			const el = stageRef.current;
			if (!el) return { x: 0, y: 0 };
			const rect = el.getBoundingClientRect();
			return {
				x: clientX - (rect.left + rect.width / 2),
				y: clientY - (rect.top + rect.height / 2),
			};
		},
		[],
	);

	const handlePointerDown = useCallback(
		(e: ReactPointerEvent<HTMLDivElement>) => {
			// Avoid hijacking pointer events that originated on toolbar buttons
			// rendered inside the stage (none today, but cheap insurance).
			if ((e.target as HTMLElement).closest("button, a, input")) return;

			const point: Point = { x: e.clientX, y: e.clientY };
			pointersRef.current.set(e.pointerId, point);
			pointerDownPosRef.current.set(e.pointerId, point);
			try {
				e.currentTarget.setPointerCapture(e.pointerId);
			} catch {
				// Some browsers throw if the pointer isn't capturable; safe to ignore.
			}

			setIsGesturing(true);
			// Snapshot rects at gesture start (G2).
			updateCachedRects();

			if (pointersRef.current.size === 1) {
				lastSinglePointerRef.current = point;
				pinchAnchorRef.current = null;
			} else if (pointersRef.current.size === 2) {
				const [p1, p2] = Array.from(pointersRef.current.values());
				const mid = midpoint(p1, p2);
				pinchAnchorRef.current = {
					dist: pinchDistance(p1, p2),
					scale: scaleRef.current,
					pan: panRef.current,
					focal: stageRelativeFromCached(mid.x, mid.y),
					viewport: cachedViewportRef.current,
					content: cachedContentRef.current,
				};
				lastSinglePointerRef.current = null;
			}
		},
		[updateCachedRects, stageRelativeFromCached],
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
				const currentFocal = stageRelativeFromCached(newMid.x, newMid.y);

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
				// Imperative write: no React re-render (G1).
				scaleRef.current = newScale;
				panRef.current = clamped;
				applyTransform();
				return;
			}

			if (
				pointersRef.current.size === 1 &&
				scaleRef.current > MIN_SCALE &&
				lastSinglePointerRef.current
			) {
				const last = lastSinglePointerRef.current;
				const dx = point.x - last.x;
				const dy = point.y - last.y;
				lastSinglePointerRef.current = point;
				// Use cached rects from gesture start (G2).
				const prev = panRef.current;
				const clamped = clampPan(
					{ x: prev.x + dx, y: prev.y + dy },
					scaleRef.current,
					cachedViewportRef.current,
					cachedContentRef.current,
				);
				panRef.current = clamped;
				applyTransform();
				return;
			}

			// Track latest single-pointer position even when not panning yet (e.g.
			// scale === 1) so a subsequent zoom-in via double-tap doesn't jump.
			if (pointersRef.current.size === 1) {
				lastSinglePointerRef.current = point;
			}
		},
		[stageRelativeFromCached, applyTransform],
	);

	const handleDoubleTapAt = useCallback(
		(clientX: number, clientY: number) => {
			const focal = stageRelativeFromCached(clientX, clientY);
			const curScale = scaleRef.current;
			const curPan = panRef.current;
			const newScale = nextDoubleTapScale(curScale);
			if (newScale === MIN_SCALE) {
				scaleRef.current = MIN_SCALE;
				panRef.current = { x: 0, y: 0 };
				syncState();
				// Clear imperative transform for reset
				const contentEl = contentRef.current;
				if (contentEl) contentEl.style.transform = "";
				const stageEl = stageRef.current;
				if (stageEl) stageEl.style.transform = "";
				return;
			}
			const adjusted = adjustPanForScale(curPan, focal, curScale, newScale);
			const clamped = clampPan(
				adjusted,
				newScale,
				cachedViewportRef.current,
				cachedContentRef.current,
			);
			scaleRef.current = newScale;
			panRef.current = clamped;
			syncState();
			applyTransform();
		},
		[stageRelativeFromCached, syncState, applyTransform],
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
					// Determine if this was a tap (minimal movement from down to up).
					const downPos = pointerDownPosRef.current.get(e.pointerId);
					const isTap =
						!downPos ||
						Math.hypot(last.x - downPos.x, last.y - downPos.y) < DOUBLE_TAP_PX;

					if (isTap) {
						const now = Date.now();
						const prev = lastTapRef.current;
						if (
							prev &&
							now - prev.time < DOUBLE_TAP_MS &&
							Math.hypot(last.x - prev.x, last.y - prev.y) < DOUBLE_TAP_PX
						) {
							// Double-tap: cancel pending single-tap and handle zoom.
							if (singleTapTimerRef.current) {
								clearTimeout(singleTapTimerRef.current);
								singleTapTimerRef.current = null;
							}
							handleDoubleTapAt(last.x, last.y);
							lastTapRef.current = null;
						} else {
							// Potential single-tap: wait to see if a double-tap follows.
							lastTapRef.current = { time: now, x: last.x, y: last.y };
							const tapX = last.x;
							const tapY = last.y;
							if (singleTapTimerRef.current)
								clearTimeout(singleTapTimerRef.current);
							singleTapTimerRef.current = setTimeout(() => {
								singleTapTimerRef.current = null;
								if (
									lastTapRef.current &&
									lastTapRef.current.x === tapX &&
									lastTapRef.current.y === tapY
								) {
									lastTapRef.current = null;
								}
							}, DOUBLE_TAP_MS);
						}
					} else {
						// It was a drag/pan, not a tap. Reset tap tracking.
						lastTapRef.current = null;
					}
				}
				pointerDownPosRef.current.delete(e.pointerId);
				lastSinglePointerRef.current = null;
				pinchAnchorRef.current = null;
				setIsGesturing(false);
				// Sync imperative refs → React state at gesture end.
				syncState();
			} else if (pointersRef.current.size === 1) {
				// Pinch ended with one finger still down — drop into pan mode.
				pinchAnchorRef.current = null;
				const remaining = Array.from(pointersRef.current.values())[0];
				lastSinglePointerRef.current = remaining ?? null;
			}
		},
		[handleDoubleTapAt, syncState],
	);

	// ── Zoom buttons (read from refs for stability, G3) ──

	const zoomIn = useCallback(() => {
		const curScale = scaleRef.current;
		const curPan = panRef.current;
		const newScale = clampScale(curScale + ZOOM_BUTTON_STEP);
		if (newScale === curScale) return;
		const adjusted = adjustPanForScale(curPan, { x: 0, y: 0 }, curScale, newScale);
		const clamped = clampPan(
			adjusted,
			newScale,
			cachedViewportRef.current,
			cachedContentRef.current,
		);
		scaleRef.current = newScale;
		panRef.current = clamped;
		syncState();
		applyTransform();
	}, [syncState, applyTransform]);

	const zoomOut = useCallback(() => {
		const curScale = scaleRef.current;
		const curPan = panRef.current;
		const newScale = clampScale(curScale - ZOOM_BUTTON_STEP);
		if (newScale === curScale) return;
		const adjusted = adjustPanForScale(curPan, { x: 0, y: 0 }, curScale, newScale);
		const clamped = clampPan(
			adjusted,
			newScale,
			cachedViewportRef.current,
			cachedContentRef.current,
		);
		scaleRef.current = newScale;
		panRef.current = clamped;
		syncState();
		applyTransform();
	}, [syncState, applyTransform]);

	const zoomReset = useCallback(() => {
		scaleRef.current = MIN_SCALE;
		panRef.current = { x: 0, y: 0 };
		setScale(MIN_SCALE);
		setPan({ x: 0, y: 0 });
		// Clear imperative transform
		const contentEl = contentRef.current;
		if (contentEl) contentEl.style.transform = "";
		const stageEl = stageRef.current;
		if (stageEl) stageEl.style.transform = "";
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
					ref={contentRef}
					className="absolute inset-0 flex items-center justify-center will-change-[transform]"
					style={{
						transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
						transformOrigin: "center center",
						transition: isGesturing ? "none" : TRANSITION,
					}}
				>
					{src ? (
						<img
							ref={imgRef}
							src={src}
							alt={`Halaman ${currentPage + 1}`}
							className="max-h-full max-w-full object-contain select-none"
							style={{ imageRendering: 'crisp-edges' }}
							draggable={false}
							decoding="async"
							{...(currentPage === 0 ? { fetchpriority: "high" as const } : {})}
						/>
					) : (
						<Loader2 className="h-8 w-8 animate-spin text-white/80" />
					)}
				</div>
			</div>

			{/* Bottom toolbar — collapsed by default; expand reveals nav + zoom.
			    Pinch / double-tap zoom still work while collapsed. */}
			<div
				className={cn(
					"relative z-10 flex h-11 shrink-0 items-center gap-1.5 border-t border-white/5 bg-black/40 backdrop-blur-sm",
					"transition-[padding] motion-reduce:transition-none",
					toolbarExpanded ? "justify-start px-2" : "justify-center px-2",
				)}
				style={{
					...toolbarTransitionStyle,
					transitionProperty: "padding",
				}}
			>
				<Button
					type="button"
					variant="ghost"
					size="icon"
					onClick={() => setToolbarExpanded((expanded) => !expanded)}
					title={toolbarExpanded ? "Sembunyikan toolbar" : "Tampilkan toolbar"}
					aria-label={
						toolbarExpanded ? "Sembunyikan toolbar" : "Tampilkan toolbar"
					}
					aria-expanded={toolbarExpanded}
					className="h-11 w-11 shrink-0 rounded-full text-white/80 hover:bg-white/10 hover:text-white"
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
				</Button>

				<CollapsibleToolbarPanel
					expanded={toolbarExpanded}
					className={toolbarExpanded ? "flex-1" : undefined}
					innerClassName="min-w-0 flex-1"
					gap={1.5}
				>
					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={onFlipPrev}
						disabled={atStart}
						tabIndex={toolbarExpanded ? 0 : -1}
						title="Halaman sebelumnya"
						aria-label="Halaman sebelumnya"
						className="h-11 w-11 shrink-0 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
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
						tabIndex={toolbarExpanded ? 0 : -1}
						onPointerDown={handleScrubberPointerDown}
						onPointerMove={handleScrubberPointerMove}
						onPointerUp={handleScrubberPointerUp}
						onPointerCancel={handleScrubberPointerUp}
						onKeyDown={handleScrubberKeyDown}
						className="group relative flex h-10 min-w-0 flex-1 cursor-pointer items-center touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 focus-visible:ring-offset-stone-950 rounded-full"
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
						tabIndex={toolbarExpanded ? 0 : -1}
						title="Halaman berikutnya"
						aria-label="Halaman berikutnya"
						className="h-11 w-11 shrink-0 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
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
						tabIndex={toolbarExpanded ? 0 : -1}
						title="Perkecil"
						aria-label="Perkecil"
						className="h-11 w-11 shrink-0 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
					>
						<ZoomOut className="h-4 w-4" />
					</Button>

					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={zoomIn}
						disabled={!canZoomIn}
						tabIndex={toolbarExpanded ? 0 : -1}
						title="Perbesar"
						aria-label="Perbesar"
						className="h-11 w-11 shrink-0 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
					>
						<ZoomIn className="h-4 w-4" />
					</Button>

					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={zoomReset}
						disabled={!isZoomed}
						tabIndex={toolbarExpanded ? 0 : -1}
						title="Reset zoom"
						aria-label="Reset zoom"
						className="h-11 w-11 shrink-0 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
					>
						<RotateCcw className="h-4 w-4" />
					</Button>

					{extraToolbarSlot ? (
						<>
							<div className="mx-0.5 h-4 w-px bg-white/15" aria-hidden="true" />
							{extraToolbarSlot}
						</>
					) : null}
				</CollapsibleToolbarPanel>
			</div>
		</div>
	);
}

export default MobilePageReader;
