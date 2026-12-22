import {
	useCallback,
	useEffect,
	useRef,
	useState,
	type PointerEvent as ReactPointerEvent,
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
	adjustPanForResize,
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
} from "./reader-gesture";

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

interface Rect extends Size {
	left: number;
	top: number;
}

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
 * Gesture math lives in `./reader-gesture.ts` (pure, unit-tested). This file
 * owns only DOM wiring + transient state (active pointers, pinch anchor,
 * double-tap detector).
 *
 * ## Performance model (G1/G2/G3)
 *
 * During active gestures (pinch/pan) we write transforms **imperatively** to
 * the DOM via `requestAnimationFrame` — React state (`scale`/`pan`) is only
 * synced at gesture END so toolbar labels + scrubber update once, not 60×/sec.
 *
 * Page navigation stays visible when the zoom toolbar is collapsed.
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
	const [animateTransform, setAnimateTransform] = useState(false);
	// Bottom toolbar expanded by default on mobile (user can collapse via chevron).
	const [toolbarExpanded, setToolbarExpanded] = useState(true);

	// ── Refs for imperative transform (G1) ──
	const stageRef = useRef<HTMLDivElement>(null);
	const contentRef = useRef<HTMLDivElement>(null); // elemen yang menerima transform (translate + scale)
	const imgRef = useRef<HTMLImageElement>(null);

	// Mirror of `scale`/`pan` state, updated synchronously so gesture
	// handlers always read the latest value without depending on state.
	const scaleRef = useRef(MIN_SCALE);
	const panRef = useRef<Point>({ x: 0, y: 0 });

	// Pending rAF handle — coalesces multiple pointermove events into one
	// DOM write per animation frame.
	const rafRef = useRef(0);
	const resizeRafRef = useRef(0);
	const animateTransformRef = useRef(false);

	const pointersRef = useRef<Map<number, Point>>(new Map());
	const lastSinglePointerRef = useRef<Point | null>(null);
	const pinchAnchorRef = useRef<PinchAnchor | null>(null);
	const hadMultiTouchRef = useRef(false);
	const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(
		null,
	);
	// Tracks the pointer-down position so we can distinguish a tap (minimal
	// movement) from a drag/pan gesture in handlePointerUp.
	const pointerDownPosRef = useRef<Map<number, Point>>(new Map());

	// Cached stage rect and pre-transform content size (G2).
	// Refreshed on mount, resize, img load, and pointerDown.
	const cachedStageRef = useRef<Rect>({ left: 0, top: 0, width: 0, height: 0 });
	const cachedContentRef = useRef<Size>({ width: 0, height: 0 });

	useEffect(() => {
		return () => {
			if (rafRef.current) {
				cancelAnimationFrame(rafRef.current);
				rafRef.current = 0;
			}
			if (resizeRafRef.current) {
				cancelAnimationFrame(resizeRafRef.current);
				resizeRafRef.current = 0;
			}
		};
	}, []);

	/** Apply the current transform ref to the content layer via rAF (selama gesture). */
	const applyTransform = useCallback(() => {
		if (rafRef.current) return; // already scheduled
		rafRef.current = requestAnimationFrame(() => {
			rafRef.current = 0;
			const el = contentRef.current;
			if (!el) return;
			const { x, y } = panRef.current;
			el.style.transition = animateTransformRef.current ? TRANSITION : "none";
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
		animateTransformRef.current = false;
		setScale(MIN_SCALE);
		setPan({ x: 0, y: 0 });
		pointersRef.current.clear();
		pointerDownPosRef.current.clear();
		lastSinglePointerRef.current = null;
		pinchAnchorRef.current = null;
		hadMultiTouchRef.current = false;
		lastTapRef.current = null;
		setAnimateTransform(false);
		// Clear imperative transform pada content layer + pastikan stage bersih
		const contentEl = contentRef.current;
		if (contentEl) {
			contentEl.style.transition = "none";
			contentEl.style.transform = "";
		}
		const stageEl = stageRef.current;
		if (stageEl) stageEl.style.transform = "";
	}, [currentPage]);

	// Cache viewport/content rects on mount, image load, and resize (G2).
	// The gesture handlers read from these refs instead of calling
	// getBoundingClientRect() on every pointermove.
	const updateCachedRects = useCallback(() => {
		const stage = stageRef.current;
		const img = imgRef.current;
		if (stage) {
			const r = stage.getBoundingClientRect();
			cachedStageRef.current = {
				left: r.left,
				top: r.top,
				width: r.width,
				height: r.height,
			};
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

	// Keep cached rects fresh and re-anchor zoomed pan on resize in one rAF.
	useEffect(() => {
		const el = stageRef.current;
		if (!el) return;
		updateCachedRects();
		const obs = new ResizeObserver(() => {
			if (resizeRafRef.current) return;
			resizeRafRef.current = requestAnimationFrame(() => {
				resizeRafRef.current = 0;
				const stage = stageRef.current;
				const img = imgRef.current;
				const prevStage = cachedStageRef.current;
				const prevContent = cachedContentRef.current;
				const nextStage: Rect = stage
					? (() => {
							const r = stage.getBoundingClientRect();
							return {
								left: r.left,
								top: r.top,
								width: r.width,
								height: r.height,
							};
						})()
					: prevStage;
				const nextContent: Size = img
					? { width: img.offsetWidth || 0, height: img.offsetHeight || 0 }
					: { width: 0, height: 0 };

				const stageChanged =
					Math.abs(nextStage.width - prevStage.width) >= 0.5 ||
					Math.abs(nextStage.height - prevStage.height) >= 0.5;
				const contentChanged =
					Math.abs(nextContent.width - prevContent.width) >= 0.5 ||
					Math.abs(nextContent.height - prevContent.height) >= 0.5;

				cachedStageRef.current = nextStage;
				cachedContentRef.current = nextContent;
				if (!stageChanged && !contentChanged) return;

				if (scaleRef.current > MIN_SCALE) {
					const nextPan = adjustPanForResize({
						pan: panRef.current,
						scale: scaleRef.current,
						prevViewport: prevStage,
						prevContent,
						nextViewport: nextStage,
						nextContent,
					});
					if (
						Math.abs(nextPan.x - panRef.current.x) > 0.01 ||
						Math.abs(nextPan.y - panRef.current.y) > 0.01
					) {
						if (rafRef.current) {
							cancelAnimationFrame(rafRef.current);
							rafRef.current = 0;
						}
						panRef.current = nextPan;
						animateTransformRef.current = false;
						const contentEl = contentRef.current;
						if (contentEl) {
							contentEl.style.transition = "none";
							contentEl.style.transform = `translate(${nextPan.x}px, ${nextPan.y}px) scale(${scaleRef.current})`;
						}
						setAnimateTransform(false);
						setPan({ ...nextPan });
					}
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
	}, [updateCachedRects]);

	// ── Gesture helpers that read from refs (stable deps, G3) ──

	const stageRelativeFromCached = useCallback(
		(clientX: number, clientY: number): Point => {
			const rect = cachedStageRef.current;
			if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
			return {
				x: clientX - (rect.left + rect.width / 2),
				y: clientY - (rect.top + rect.height / 2),
			};
		},
		[],
	);

	const anchorPinch = useCallback(() => {
		const [p1, p2] = Array.from(pointersRef.current.values());
		if (!p1 || !p2) return;
		const mid = midpoint(p1, p2);
		const stage = cachedStageRef.current;
		pinchAnchorRef.current = {
			dist: pinchDistance(p1, p2),
			scale: scaleRef.current,
			pan: panRef.current,
			focal: stageRelativeFromCached(mid.x, mid.y),
			viewport: { width: stage.width, height: stage.height },
			content: cachedContentRef.current,
		};
		lastSinglePointerRef.current = null;
	}, [stageRelativeFromCached]);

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

			animateTransformRef.current = false;
			if (contentRef.current) contentRef.current.style.transition = "none";
			setAnimateTransform(false);
			// Snapshot rects at gesture start (G2).
			updateCachedRects();

			if (pointersRef.current.size >= 2) {
				hadMultiTouchRef.current = true;
			}
			if (pointersRef.current.size === 1) {
				lastSinglePointerRef.current = point;
				pinchAnchorRef.current = null;
			} else if (pointersRef.current.size === 2) {
				anchorPinch();
			}
		},
		[updateCachedRects, anchorPinch],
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
				if (newDist === 0 || anchor.dist < 1) return;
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
				animateTransformRef.current = false;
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
				const stage = cachedStageRef.current;
				const clamped = clampPan(
					{ x: prev.x + dx, y: prev.y + dy },
					scaleRef.current,
					{ width: stage.width, height: stage.height },
					cachedContentRef.current,
				);
				panRef.current = clamped;
				animateTransformRef.current = false;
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
			const shouldAnimate = !prefersReducedMotion();
			animateTransformRef.current = shouldAnimate;
			setAnimateTransform(shouldAnimate);
			const focal = stageRelativeFromCached(clientX, clientY);
			const curScale = scaleRef.current;
			const curPan = panRef.current;
			const newScale = nextDoubleTapScale(curScale);
			if (newScale === MIN_SCALE) {
				scaleRef.current = MIN_SCALE;
				panRef.current = { x: 0, y: 0 };
				syncState();
				const stageEl = stageRef.current;
				if (stageEl) stageEl.style.transform = "";
				applyTransform();
				return;
			}
			const adjusted = adjustPanForScale(curPan, focal, curScale, newScale);
			const stage = cachedStageRef.current;
			const clamped = clampPan(
				adjusted,
				newScale,
				{ width: stage.width, height: stage.height },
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
			const downPos = pointerDownPosRef.current.get(e.pointerId);
			pointerDownPosRef.current.delete(e.pointerId);
			if (!pointersRef.current.has(e.pointerId)) return;
			const last = pointersRef.current.get(e.pointerId);
			pointersRef.current.delete(e.pointerId);
			try {
				e.currentTarget.releasePointerCapture(e.pointerId);
			} catch {
				// no-op
			}

			if (pointersRef.current.size === 0) {
				// Tap / double-tap detection only for pure single-pointer gestures.
				if (hadMultiTouchRef.current) {
					lastTapRef.current = null;
					hadMultiTouchRef.current = false;
				} else if (last) {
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
							handleDoubleTapAt(last.x, last.y);
							lastTapRef.current = null;
						} else {
							lastTapRef.current = { time: now, x: last.x, y: last.y };
						}
					} else {
						lastTapRef.current = null;
					}
				}
				lastSinglePointerRef.current = null;
				pinchAnchorRef.current = null;
				// Sync imperative refs to React state at gesture end.
				syncState();
			} else if (pointersRef.current.size === 1) {
				// Pinch ended with one finger still down: drop into pan mode.
				pinchAnchorRef.current = null;
				const remaining = Array.from(pointersRef.current.values())[0];
				lastSinglePointerRef.current = remaining ?? null;
			} else if (pointersRef.current.size === 2) {
				// 3-to-2 finger lift: re-anchor pinch on the remaining pair.
				anchorPinch();
			}
		},
		[anchorPinch, handleDoubleTapAt, syncState],
	);

	const handlePointerCancel = useCallback(
		(e: ReactPointerEvent<HTMLDivElement>) => {
			pointerDownPosRef.current.delete(e.pointerId);
			if (!pointersRef.current.has(e.pointerId)) return;
			pointersRef.current.delete(e.pointerId);
			lastTapRef.current = null;
			try {
				e.currentTarget.releasePointerCapture(e.pointerId);
			} catch {
				// no-op
			}

			if (pointersRef.current.size === 0) {
				hadMultiTouchRef.current = false;
				lastSinglePointerRef.current = null;
				pinchAnchorRef.current = null;
				syncState();
			} else if (pointersRef.current.size === 1) {
				pinchAnchorRef.current = null;
				const remaining = Array.from(pointersRef.current.values())[0];
				lastSinglePointerRef.current = remaining ?? null;
			} else if (pointersRef.current.size === 2) {
				anchorPinch();
			}
		},
		[anchorPinch, syncState],
	);

	// ── Zoom buttons (read from refs for stability, G3) ──

	const zoomIn = useCallback(() => {
		if (
			cachedContentRef.current.width <= 0 ||
			cachedContentRef.current.height <= 0
		) {
			updateCachedRects();
		}
		const curScale = scaleRef.current;
		const curPan = panRef.current;
		const newScale = clampScale(curScale + ZOOM_BUTTON_STEP);
		if (newScale === curScale) return;
		const stage = cachedStageRef.current;
		const adjusted = adjustPanForScale(curPan, { x: 0, y: 0 }, curScale, newScale);
		const clamped = clampPan(
			adjusted,
			newScale,
			{ width: stage.width, height: stage.height },
			cachedContentRef.current,
		);
		const shouldAnimate = !prefersReducedMotion();
		animateTransformRef.current = shouldAnimate;
		setAnimateTransform(shouldAnimate);
		scaleRef.current = newScale;
		panRef.current = clamped;
		syncState();
		applyTransform();
	}, [updateCachedRects, syncState, applyTransform]);

	const zoomOut = useCallback(() => {
		if (
			cachedContentRef.current.width <= 0 ||
			cachedContentRef.current.height <= 0
		) {
			updateCachedRects();
		}
		const curScale = scaleRef.current;
		const curPan = panRef.current;
		const newScale = clampScale(curScale - ZOOM_BUTTON_STEP);
		if (newScale === curScale) return;
		const stage = cachedStageRef.current;
		const adjusted = adjustPanForScale(curPan, { x: 0, y: 0 }, curScale, newScale);
		const clamped = clampPan(
			adjusted,
			newScale,
			{ width: stage.width, height: stage.height },
			cachedContentRef.current,
		);
		const shouldAnimate = !prefersReducedMotion();
		animateTransformRef.current = shouldAnimate;
		setAnimateTransform(shouldAnimate);
		scaleRef.current = newScale;
		panRef.current = clamped;
		syncState();
		applyTransform();
	}, [updateCachedRects, syncState, applyTransform]);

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
							style={{ imageRendering: 'crisp-edges' }}
							draggable={false}
							decoding="async"
							onLoad={updateCachedRects}
							{...(currentPage === 0 ? { fetchpriority: "high" as const } : {})}
						/>
					) : (
						<Loader2 className="h-8 w-8 animate-spin text-white/80" />
					)}
				</div>
			</div>

			<MobilePageNavigation currentPage={currentPage} numPages={numPages} onPrev={onFlipPrev} onNext={onFlipNext} onJump={onJumpToPage} />

			{/* Zoom and offline controls can collapse without hiding navigation. */}
			<div
				className={cn(
					"relative z-10 flex h-11 shrink-0 items-center gap-1.5 border-t border-white/5 bg-black/40 backdrop-blur-sm",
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
