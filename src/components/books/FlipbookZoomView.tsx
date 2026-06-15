import {
	forwardRef,
	memo,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	type ReactNode,
	type PointerEvent as ReactPointerEvent,
} from "react";
import HTMLFlipBook from "react-pageflip";
import {
	ChevronLeft,
	ChevronRight,
	Loader2,
	RotateCcw,
	X,
	ZoomIn,
	ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FlipbookZoomViewProps {
	pageImages: Array<string | null>;
	currentPage: number;
	numPages: number;
	containerSize: { width: number; height: number };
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

const PAGE_RATIO = 1.41;
const ZOOM_PAD = 32;
const TWO_PAGE_THRESHOLD = 800;
// Discrete zoom steps for the toolbar buttons. Pinch gives continuous zoom
// between MIN_SCALE and MAX_SCALE; buttons snap to these values.
const ZOOM_STEPS = [1, 1.5, 2, 2.5, 3] as readonly number[];
const MIN_SCALE = 1;
const MAX_SCALE = 3;
// Pan animation: disabled during gesture (instant), enabled for button
// zoom/reset so the transition looks smooth.
const TRANSITION_CSS = "transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)";
// Swipe-to-flip: min horizontal displacement, must be > vertical.
const SWIPE_THRESHOLD = 50;
// Double-tap: two taps within this window, at roughly the same spot.
const DOUBLE_TAP_MS = 320;
const DOUBLE_TAP_DIST = 30;

interface Layout {
	isTwoPage: boolean;
	pageWidth: number;
	pageHeight: number;
}

function computeZoomLayout(W: number, H: number): Layout {
	if (!W) return { isTwoPage: false, pageWidth: 480, pageHeight: 677 };
	const availW = Math.max(400, W - ZOOM_PAD * 2);
	const availH = Math.max(500, H - ZOOM_PAD * 2);
	const isTwoPage = availW >= TWO_PAGE_THRESHOLD;
	if (isTwoPage) {
		const halfW = Math.floor(availW / 2);
		const hFromW = Math.floor(halfW * PAGE_RATIO);
		if (hFromW <= availH)
			return { isTwoPage, pageWidth: halfW, pageHeight: hFromW };
		return {
			isTwoPage,
			pageWidth: Math.floor(availH / PAGE_RATIO),
			pageHeight: availH,
		};
	}
	const hFromW = Math.floor(availW * PAGE_RATIO);
	if (hFromW <= availH)
		return { isTwoPage, pageWidth: availW, pageHeight: hFromW };
	return {
		isTwoPage,
		pageWidth: Math.floor(availH / PAGE_RATIO),
		pageHeight: availH,
	};
}

// Clamp tx/ty so the book never pans beyond its own edges relative to
// the container. At scale=1, translation is pinned to (0,0).
function clampPan(
	tx: number,
	ty: number,
	scale: number,
	contentW: number,
	contentH: number,
): [number, number] {
	if (scale <= 1) return [0, 0];
	const maxTx = (contentW * (scale - 1)) / 2;
	const maxTy = (contentH * (scale - 1)) / 2;
	return [
		Math.max(-maxTx, Math.min(maxTx, tx)),
		Math.max(-maxTy, Math.min(maxTy, ty)),
	];
}

// When scale changes from s0→s1 with focal point f (in container-local
// coords, 0,0 = container center), solve for new translate so the point
// under the user's fingers stays fixed.
//
// Derivation: with transform `translate(tx,ty) scale(s)` and origin at
// container center, the screen position of book-local point p is
//   screen = tx + p * s
// For focal screen point f: p = (f - tx0) / s0.
// We need f = tx1 + p * s1 → tx1 = f - ((f - tx0) / s0) * s1.
function focalTranslate(
	fx: number,
	fy: number,
	tx0: number,
	ty0: number,
	s0: number,
	s1: number,
): [number, number] {
	const ratio = s1 / s0;
	return [fx - (fx - tx0) * ratio, fy - (fy - ty0) * ratio];
}

interface ZoomFlipPageProps {
	pageNumber: number;
	src: string | null;
}

const ZoomFlipPage = memo(
	forwardRef<HTMLDivElement, ZoomFlipPageProps>(function ZoomFlipPage(
		{ pageNumber, src },
		ref,
	) {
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
ZoomFlipPage.displayName = "ZoomFlipPage";

export const FlipbookZoomView = memo(function FlipbookZoomView({
	pageImages,
	currentPage,
	numPages,
	containerSize,
	onFlip,
	onChangeState,
	onExitZoom,
	extraToolbarSlot,
}: FlipbookZoomViewProps) {
	const flipBookRef = useRef<FlipBookHandle>(null);
	const stageRef = useRef<HTMLDivElement>(null);
	const bookRef = useRef<HTMLDivElement>(null);
	const wrapperRef = useRef<HTMLDivElement>(null);

	// ─── gesture state ─────────────────────────────────────────────────
	const [scale, setScale] = useState(1);
	const [tx, setTx] = useState(0);
	const [ty, setTy] = useState(0);
	// True while an active gesture (pan/pinch) is in flight. Disables the
	// CSS transition so pointer updates feel instant.
	const [isGesturing, setIsGesturing] = useState(false);

	// Ref-mirrored gesture state so pointermove never reads stale React state.
	const gestureRef = useRef({
		scale: 1,
		tx: 0,
		ty: 0,
		pointers: new Map<number, { x: number; y: number }>(),
		mode: "idle" as "idle" | "pan" | "pinch" | "swipe",
		// Snapshot at gesture start.
		startTx: 0,
		startTy: 0,
		startScale: 1,
		pinchStartDist: 0,
		pinchFocalX: 0,
		pinchFocalY: 0,
		// Swipe tracking.
		swipeStartX: 0,
		swipeStartY: 0,
		swipeStartTime: 0,
		// Double-tap tracking.
		lastTapX: 0,
		lastTapY: 0,
		lastTapTime: 0,
		// rAF coalesce id.
		raf: 0,
	});

	// ─── layout ────────────────────────────────────────────────────────
	const { isTwoPage, pageWidth, pageHeight } = useMemo(
		() => computeZoomLayout(containerSize.width, containerSize.height),
		[containerSize.width, containerSize.height],
	);
	const bookW = pageWidth * (isTwoPage ? 2 : 1);
	const bookH = pageHeight;

	// ─── derived values ────────────────────────────────────────────────
	const canZoomIn = scale < MAX_SCALE - 0.01;
	const canZoomOut = scale > MIN_SCALE + 0.01;
	const isZoomed = scale > 1.05;

	// ─── apply transform (rAF-coalesced) ──────────────────────────────
	const applyTransform = useCallback(
		(nextTx: number, nextTy: number, nextScale: number, animate: boolean) => {
			const g = gestureRef.current;
			const [cx, cy] = clampPan(nextTx, nextTy, nextScale, bookW, bookH);
			g.tx = cx;
			g.ty = cy;
			g.scale = nextScale;

			if (g.raf) return;
			g.raf = requestAnimationFrame(() => {
				g.raf = 0;
				const w = wrapperRef.current;
				if (!w) return;
				w.style.transition = animate ? TRANSITION_CSS : "none";
				w.style.transform = `translate3d(${cx}px, ${cy}px, 0) scale(${nextScale})`;
			});
			if (animate) {
				// Flush React state so toolbar % label updates.
				setTx(cx);
				setTy(cy);
				setScale(nextScale);
				setIsGesturing(false);
			}
		},
		[bookW, bookH],
	);

	// ─── pointer helpers ──────────────────────────────────────────────
	const containerCenter = useCallback((): [number, number] => {
		const el = stageRef.current;
		if (!el) return [0, 0];
		const r = el.getBoundingClientRect();
		return [r.left + r.width / 2, r.top + r.height / 2];
	}, []);

	// Screen-coords → focal in container-local (origin = container center).
	const toFocal = useCallback(
		(sx: number, sy: number): [number, number] => {
			const [cx, cy] = containerCenter();
			return [sx - cx, sy - cy];
		},
		[containerCenter],
	);

	const pointerDist = (
		a: { x: number; y: number },
		b: { x: number; y: number },
	): number => Math.hypot(b.x - a.x, b.y - a.y);

	// ─── pointer event handlers ───────────────────────────────────────
	const handlePointerDown = useCallback(
		(e: ReactPointerEvent) => {
			const target = e.target as HTMLElement | null;
			if (target?.closest("button, a, input, select, textarea")) return;
			const el = stageRef.current;
			if (!el) return;

			const g = gestureRef.current;
			g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
			// Capture pointer so we keep receiving move/up even if it leaves the stage.
			try {
				el.setPointerCapture(e.pointerId);
			} catch {
				/* stage may not be attached yet in strict mode */
			}

			if (g.pointers.size === 2) {
				// ── start pinch ──
				const pts = Array.from(g.pointers.values());
				const dist = pointerDist(pts[0], pts[1]);
				const [sx, sy] = [(pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2];
				const [fx, fy] = toFocal(sx, sy);
				g.mode = "pinch";
				g.pinchStartDist = dist;
				g.pinchFocalX = fx;
				g.pinchFocalY = fy;
				g.startScale = g.scale;
				g.startTx = g.tx;
				g.startTy = g.ty;
				setIsGesturing(true);
			} else if (g.pointers.size === 1) {
				// Single pointer: swipe (if scale≈1) or pan (if zoomed).
				g.mode = g.scale > 1.05 ? "pan" : "swipe";
				g.swipeStartX = e.clientX;
				g.swipeStartY = e.clientY;
				g.swipeStartTime = Date.now();
				g.startTx = g.tx;
				g.startTy = g.ty;
				if (g.mode === "pan") setIsGesturing(true);
			}
		},
		[toFocal],
	);

	const handlePointerMove = useCallback(
		(e: ReactPointerEvent) => {
			const g = gestureRef.current;
			if (!g.pointers.has(e.pointerId)) return;
			g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

			if (g.mode === "pinch" && g.pointers.size >= 2) {
				const pts = Array.from(g.pointers.values());
				const dist = pointerDist(pts[0], pts[1]);
				if (g.pinchStartDist < 1) return;
				const ratio = dist / g.pinchStartDist;
				let nextScale = Math.max(
					MIN_SCALE,
					Math.min(MAX_SCALE, g.startScale * ratio),
				);
				const [ntx, nty] = focalTranslate(
					g.pinchFocalX,
					g.pinchFocalY,
					g.startTx,
					g.startTy,
					g.startScale,
					nextScale,
				);
				// Write refs + transform directly, no React state churn.
				g.scale = nextScale;
				g.tx = ntx;
				g.ty = nty;
				const w = wrapperRef.current;
				if (w) {
					w.style.transition = "none";
					w.style.transform = `translate3d(${ntx}px, ${nty}px, 0) scale(${nextScale})`;
				}
				return;
			}

			if (g.mode === "pan" && g.pointers.size === 1) {
				const pt = g.pointers.get(e.pointerId)!;
				const dx = pt.x - g.swipeStartX;
				const dy = pt.y - g.swipeStartY;
				const [cx, cy] = clampPan(
					g.startTx + dx,
					g.startTy + dy,
					g.scale,
					bookW,
					bookH,
				);
				g.tx = cx;
				g.ty = cy;
				const w = wrapperRef.current;
				if (w) {
					w.style.transition = "none";
					w.style.transform = `translate3d(${cx}px, ${cy}px, 0) scale(${g.scale})`;
				}
				return;
			}
			// swipe mode: do nothing until pointerup — just track displacement.
		},
		[bookW, bookH],
	);

	const endPointer = useCallback(
		(e: ReactPointerEvent) => {
			const g = gestureRef.current;
			const el = stageRef.current;
			try {
				el?.releasePointerCapture(e.pointerId);
			} catch {
				/* ignore */
			}
			const wasMode = g.mode;

			// ── Swipe-to-flip: only if we were in swipe mode and the pointer
			//    travelled far enough horizontally (and not much vertically).
			if (wasMode === "swipe" && g.pointers.size === 1) {
				const pt = g.pointers.get(e.pointerId)!;
				const dx = pt.x - g.swipeStartX;
				const dy = pt.y - g.swipeStartY;
				if (
					Math.abs(dx) > SWIPE_THRESHOLD &&
					Math.abs(dx) > Math.abs(dy) * 1.4
				) {
					const api = flipBookRef.current?.pageFlip();
					if (api) {
						if (dx < 0) api.flipNext();
						else api.flipPrev();
					}
				}
			}

			g.pointers.delete(e.pointerId);

			if (g.pointers.size === 0) {
				// Gesture ended. Animate to the snapped scale (round to nearest
				// step if close) and re-enable the transition.
				let targetScale = g.scale;
				// Snap to nearest step if within 8% — feels like magnetic detents.
				for (const step of ZOOM_STEPS) {
					if (Math.abs(targetScale - step) < step * 0.08) {
						targetScale = step;
						break;
					}
				}
				applyTransform(g.tx, g.ty, targetScale, true);
			} else if (g.pointers.size === 1 && wasMode === "pinch") {
				// Went from pinch back to single pointer → transition to pan.
				g.mode = "pan";
				const remaining = Array.from(g.pointers.values())[0];
				g.swipeStartX = remaining.x;
				g.swipeStartY = remaining.y;
				g.startTx = g.tx;
				g.startTy = g.ty;
			}
		},
		[applyTransform],
	);

	// ─── double-tap detection ─────────────────────────────────────────
	const handleDoubleClick = useCallback(
		(e: React.MouseEvent) => {
			const target = e.target as HTMLElement | null;
			if (target?.closest("button, a, input, select, textarea")) return;
			if (isZoomed) {
				applyTransform(0, 0, 1, true);
			} else {
				// Zoom to 2× centered on the tap position.
				const [fx, fy] = toFocal(e.clientX, e.clientY);
				const [ntx, nty] = focalTranslate(fx, fy, 0, 0, 1, 2);
				applyTransform(ntx, nty, 2, true);
			}
		},
		[isZoomed, applyTransform, toFocal],
	);

	// Touch-level double-tap (needed because onClick/dblClick don't fire
	// reliably on touch devices with our custom pointer handling).
	const handleTouchEndDoubleTap = useCallback(
		(e: React.TouchEvent) => {
			if (e.touches.length !== 0) return;
			const t = e.changedTouches[0];
			if (!t) return;
			const g = gestureRef.current;
			const now = Date.now();
			const dt = now - g.lastTapTime;
			const dist = Math.hypot(t.clientX - g.lastTapX, t.clientY - g.lastTapY);
			if (dt < DOUBLE_TAP_MS && dist < DOUBLE_TAP_DIST) {
				// Second tap: fire zoom toggle.
				g.lastTapTime = 0;
				if (isZoomed) {
					applyTransform(0, 0, 1, true);
				} else {
					const [fx, fy] = toFocal(t.clientX, t.clientY);
					const [ntx, nty] = focalTranslate(fx, fy, 0, 0, 1, 2);
					applyTransform(ntx, nty, 2, true);
				}
			} else {
				g.lastTapTime = now;
				g.lastTapX = t.clientX;
				g.lastTapY = t.clientY;
			}
		},
		[isZoomed, applyTransform, toFocal],
	);

	// ─── button handlers ──────────────────────────────────────────────
	const handleZoomIn = useCallback(() => {
		// Find the next discrete step above the current scale.
		const nextStep = ZOOM_STEPS.find((s) => s > scale + 0.01) ?? MAX_SCALE;
		// Scale around the container center (fx=fy=0).
		const ratio = nextStep / scale;
		const [ntx, nty] = [tx * ratio, ty * ratio];
		applyTransform(ntx, nty, nextStep, true);
	}, [scale, tx, ty, applyTransform]);

	const handleZoomOut = useCallback(() => {
		const nextStep =
			[...ZOOM_STEPS].reverse().find((s) => s < scale - 0.01) ?? MIN_SCALE;
		const ratio = nextStep / scale;
		const [ntx, nty] = [tx * ratio, ty * ratio];
		applyTransform(ntx, nty, nextStep, true);
	}, [scale, tx, ty, applyTransform]);

	const handleZoomReset = useCallback(() => {
		applyTransform(0, 0, 1, true);
	}, [applyTransform]);

	// ─── wheel: ctrl+wheel = zoom (toward cursor), plain wheel = pan ──
	useEffect(() => {
		const el = stageRef.current;
		if (!el) return;
		const onWheel = (e: WheelEvent) => {
			e.preventDefault();
			const g = gestureRef.current;
			if (e.ctrlKey || e.metaKey) {
				// Zoom toward cursor.
				const [fx, fy] = toFocal(e.clientX, e.clientY);
				const factor = Math.exp(-e.deltaY * 0.0015);
				let nextScale = Math.max(
					MIN_SCALE,
					Math.min(MAX_SCALE, g.scale * factor),
				);
				const [ntx, nty] = focalTranslate(
					fx,
					fy,
					g.tx,
					g.ty,
					g.scale,
					nextScale,
				);
				applyTransform(ntx, nty, nextScale, true);
			} else {
				// Pan.
				applyTransform(g.tx - e.deltaX, g.ty - e.deltaY, g.scale, false);
			}
		};
		el.addEventListener("wheel", onWheel, { passive: false });
		return () => el.removeEventListener("wheel", onWheel);
	}, [applyTransform, toFocal]);

	// ─── reset gesture state when layout changes (resize, orientation) ─
	useEffect(() => {
		applyTransform(0, 0, 1, false);
	}, [pageWidth, pageHeight, applyTransform]);

	// ─── keyboard shortcuts ───────────────────────────────────────────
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
				flipBookRef.current?.pageFlip().flipPrev();
			} else if (e.key === "ArrowRight") {
				e.preventDefault();
				flipBookRef.current?.pageFlip().flipNext();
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
	}, [onExitZoom, handleZoomIn, handleZoomOut, handleZoomReset]);

	// ─── flipbook callbacks ────────────────────────────────────────────
	const handleFlipEvent = useCallback(
		(e: { data: number }) => onFlip(e.data),
		[onFlip],
	);
	const handleChangeStateEvent = useCallback(
		(e: { data: string }) => onChangeState?.(e.data),
		[onChangeState],
	);

	const atStart = currentPage <= 0;
	const atEnd = currentPage >= numPages - 1;

	const pageLabel = useMemo(() => {
		if (numPages === 0) return "—";
		if (!isTwoPage) return `${currentPage + 1} / ${numPages}`;
		if (currentPage === 0 || currentPage === numPages - 1)
			return `${currentPage + 1} / ${numPages}`;
		return `${currentPage + 1}–${Math.min(currentPage + 2, numPages)} / ${numPages}`;
	}, [currentPage, numPages, isTwoPage]);

	const pageElements = useMemo(
		() =>
			Array.from({ length: numPages }, (_, idx) => (
				<ZoomFlipPage
					key={idx}
					pageNumber={idx + 1}
					src={pageImages[idx] ?? null}
				/>
			)),
		[numPages, pageImages],
	);

	const layoutReady = containerSize.width > 0;

	return (
		<div className="absolute inset-0 z-30 flex select-none flex-col bg-[#444]">
			{/* ── Stage ────────────────────────────────────────────────
				The stage is the touch/pointer surface. The book wrapper inside
				it uses a single GPU-composited transform (translate3d + scale)
				for all pan and zoom. No native scroll, no margin hack, no
				transition mismatch. Pinch, drag-pan, double-tap, swipe-flip
				all live here.

				touch-action: none prevents the browser from interpreting our
				gestures as scroll/pinch-zoom on the page itself. react-pageflip
				has useMouseEvents={false} so its own handlers don't compete. */}
			<div
				ref={stageRef}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={endPointer}
				onPointerCancel={endPointer}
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
							// The transform is written imperatively by gesture handlers
							// for sub-frame latency. This initial style is only used
							// before any interaction fires.
							transform: "translate3d(0,0,0) scale(1)",
						}}
					>
						{/* Transform wrapper — gesture handlers write style.transform
								directly on this element for zero-latency updates. */}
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
								key={`${pageWidth}x${pageHeight}`}
								ref={flipBookRef}
								width={pageWidth}
								height={pageHeight}
								size="fixed"
								minWidth={200}
								maxWidth={3200}
								minHeight={280}
								maxHeight={4000}
								drawShadow
								maxShadowOpacity={0.18}
								flippingTime={500}
								usePortrait
								startPage={currentPage}
								startZIndex={0}
								autoSize={false}
								// We own all pointer/touch handling (pan, pinch, swipe-flip).
								// Disabling page-flip's built-in handlers prevents conflicts.
								useMouseEvents={false}
								swipeDistance={30}
								showPageCorners={false}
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
					</div>
				)}
			</div>

			{/* Floating toolbar — two rows on mobile, single row on sm+.
					Row 1 (top): zoom controls + close.
					Row 2 (bottom): page nav + optional extra slot.
					pointer-events-none on shell so stage gestures pass through the gap. */}
			<div className="pointer-events-none absolute inset-x-2 top-3 z-40 flex flex-col items-center gap-1.5">
				{/* Row 1: zoom + close */}
				<div
					className={cn(
						"pointer-events-auto flex items-center gap-0.5 rounded-full border border-white/10",
						"bg-stone-950/85 px-1.5 py-1 shadow-2xl backdrop-blur-md",
					)}
				>
					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={handleZoomOut}
						disabled={!canZoomOut}
						title="Perkecil"
						aria-label="Perkecil"
						className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
					>
						<ZoomOut className="h-4 w-4" />
					</Button>

					<span className="min-w-[38px] text-center text-xs tabular-nums text-white/70">
						{Math.round(scale * 100)}%
					</span>

					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={handleZoomIn}
						disabled={!canZoomIn}
						title="Perbesar"
						aria-label="Perbesar"
						className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
					>
						<ZoomIn className="h-4 w-4" />
					</Button>

					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={handleZoomReset}
						disabled={!canZoomOut}
						title="Reset zoom"
						aria-label="Reset zoom"
						className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
					>
						<RotateCcw className="h-3.5 w-3.5" />
					</Button>

					<div className="mx-0.5 h-4 w-px bg-white/15" aria-hidden="true" />

					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={onExitZoom}
						title="Keluar layar penuh"
						aria-label="Keluar layar penuh"
						className="h-8 w-8 rounded-full text-amber-300 hover:bg-white/10 hover:text-amber-200"
					>
						<X className="h-4 w-4" />
					</Button>
				</div>

				{/* Row 2: page nav + optional extra slot */}
				<div
					className={cn(
						"pointer-events-auto flex items-center gap-0.5 rounded-full border border-white/10",
						"bg-stone-950/85 px-1.5 py-1 shadow-2xl backdrop-blur-md",
					)}
				>
					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={() => flipBookRef.current?.pageFlip().flipPrev()}
						disabled={atStart}
						title="Halaman sebelumnya"
						aria-label="Halaman sebelumnya"
						className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
					>
						<ChevronLeft className="h-4 w-4" />
					</Button>

					<span className="min-w-[80px] text-center text-xs tabular-nums text-white/70">
						{pageLabel}
					</span>

					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={() => flipBookRef.current?.pageFlip().flipNext()}
						disabled={atEnd}
						title="Halaman berikutnya"
						aria-label="Halaman berikutnya"
						className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
					>
						<ChevronRight className="h-4 w-4" />
					</Button>

					{extraToolbarSlot ? (
						<>
							<div className="mx-0.5 h-4 w-px bg-white/15" aria-hidden="true" />
							{extraToolbarSlot}
						</>
					) : null}
				</div>
			</div>
		</div>
	);
});

export default FlipbookZoomView;
