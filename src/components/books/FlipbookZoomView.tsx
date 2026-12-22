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
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	Loader2,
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
import {
	adjustPanForResize,
	clampPan,
	focalTranslate,
	MAX_SCALE,
	MIN_SCALE,
	type Size,
} from "@/components/books/reader-gesture";
import { toolbarTransitionStyle } from "@/components/books/toolbar-motion";
import { prefersReducedMotion } from "@/lib/smooth-scroll";
import { cn } from "@/lib/utils";

interface FlipbookZoomViewProps {
	pageImages: Array<string | null>;
	currentPage: number;
	numPages: number;
	containerSize: { width: number; height: number };
	/** Page height/width ratio captured from page 1 of the PDF. Drives the
	 * landscape detection so landscape books render single-page (not squeezed
	 * into a portrait two-page spread). Mirrors CleanFlipbookReader's layout. */
	pageAspectRatio: number;
	/** Request a high-resolution re-render of the given (1-indexed) page
	 * numbers. Triggered by the zoom view when the user zooms past the crisp
	 * threshold so text stays sharp instead of being upscaled from the
	 * low-res raster used by the normal view. */
	onRequestHiRes: (pages: number[], currentZoomFactor: number, pageWidth: number) => void;
	/** Map of 1-indexed page number → high-res blob URL, produced by the
	 * parent's `onRequestHiRes`. The zoom view prefers these over
	 * `pageImages` when present so visible pages stay crisp at high zoom. */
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

// When the user zooms past this scale in the fullscreen overlay, ask the
// parent to re-rasterise the visible pages at a higher pixel resolution so
// text stays crisp instead of being CSS-upscaled from the low-res bitmap
// the normal view uses. Below this scale the low-res image is sharp enough.
// Trigger hi-res immediately when the overlay opens (scale starts at 1.0).
// The low-res bitmap used by the normal view blurs at any zoom level because
// it was rasterised to fit a smaller screen — not the overlay dimensions.
const HIRES_ZOOM_THRESHOLD = 1.0;
// Discrete zoom steps for the toolbar buttons. Pinch gives continuous zoom
// between MIN_SCALE and MAX_SCALE (from reader-gesture); buttons snap to these.
const ZOOM_STEPS = [1, 1.5, 2, 2.5, 3] as readonly number[];
// Pan animation: disabled during gesture (instant), enabled for button
// zoom/reset so the transition looks smooth.
const TRANSITION_CSS = "transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)";
// Swipe-to-flip: min horizontal displacement, must be > vertical.
const SWIPE_THRESHOLD = 50;
// Double-tap: two taps within this window, at roughly the same spot.
const DOUBLE_TAP_MS = 320;
const DOUBLE_TAP_DIST = 30;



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

	// ─── gesture state ─────────────────────────────────────────────────
	const [scale, setScale] = useState(1);
	const [tx, setTx] = useState(0);
	const [ty, setTy] = useState(0);
	// True while an active gesture (pan/pinch) is in flight. Disables the
	// CSS transition so pointer updates feel instant.
	const [isGesturing, setIsGesturing] = useState(false);
	// Fullscreen toolbar starts collapsed so the reading area stays unobstructed.
	const [toolbarExpanded, setToolbarExpanded] = useState(false);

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
		// Timestamp of the last touchend — used to suppress the synthetic mouse
		// double-click that follows a touch on some browsers.
		lastTouchTime: 0,
		// Gesture hygiene flags preserved through pointerup -> touchend.
		hadMultiTouch: false,
		didDrag: false,
		// rAF coalesce id.
		raf: 0,
		animate: false,
	});
	const stageSizeRef = useRef<Size>({ width: 0, height: 0 });
	const prevContainerPropRef = useRef<Size>(containerSize);
	const prevGeomRef = useRef<{ viewport: Size; content: Size }>({
		viewport: { width: 0, height: 0 },
		content: { width: 0, height: 0 },
	});
	const resizeRafRef = useRef(0);

	useEffect(() => {
		const g = gestureRef.current;
		return () => {
			if (g.raf) {
				cancelAnimationFrame(g.raf);
				g.raf = 0;
			}
			if (resizeRafRef.current) {
				cancelAnimationFrame(resizeRafRef.current);
				resizeRafRef.current = 0;
			}
		};
	}, []);

	// ─── page-image registry (subscription pattern) ───────────────────
	// `pageImages` (low-res) and `hiResImages` (high-res) are kept in refs so
	// the registry can resolve the current URL for a page without forcing
	// `pageElements` to re-create. This keeps HTMLFlipBook's `children` array
	// stable across image loads — essential for react-pageflip's init effect
	// (see FlipPage docs). When either source changes we fan the
	// new URL out to the subscribed page(s).
	const pageImagesRef = useRef<Array<string | null>>(pageImages);
	const hiResImagesRef = useRef<Map<number, string>>(hiResImages);
	const pageSubscribersRef = useRef<Map<number, PageSrcSubscriber>>(new Map());

	// Keep the refs in sync with props so the registry snapshot (getInitialSrc)
	// and the effect fan-out below always read the latest values.
	pageImagesRef.current = pageImages;
	hiResImagesRef.current = hiResImages;

	// Fan out updated URLs to each subscribed FlipPage after commit.
	//
	// This MUST NOT run during render — calling a child's setSrc setter while
	// the parent is rendering triggers React's "Cannot update a component while
	// rendering a different component" invariant, and also causes the
	// `removeChild: not a child` NotFoundError from react-pageflip seeing a
	// mid-reconciliation DOM state. useEffect defers the fan-out to after
	// React has committed all mutations, so the DOM is stable when we call
	// the setters. O(subscribed pages), not O(all pages).
	useEffect(() => {
		for (const [pn, sub] of pageSubscribersRef.current) {
			const url =
				hiResImagesRef.current.get(pn) ?? pageImagesRef.current[pn - 1] ?? null;
			sub(url);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [pageImages, hiResImages]);

	const registry = useMemo<PageImageRegistry>(
		() => ({
			subscribe: (pageNumber, setSrc) => {
				pageSubscribersRef.current.set(pageNumber, setSrc);
				return () => {
					const current = pageSubscribersRef.current.get(pageNumber);
					if (current === setSrc)
						pageSubscribersRef.current.delete(pageNumber);
				};
			},
			getInitialSrc: (pageNumber) =>
				hiResImagesRef.current.get(pageNumber) ??
				pageImagesRef.current[pageNumber - 1] ??
				null,
		}),
		// Registry identity must be stable so `pageElements` (which depends on
		// it) doesn't churn. It only closes over refs + a stable Map, so [] is
		// correct.
		[],
	);

	// ─── layout ────────────────────────────────────────────────────────
	const { isTwoPage, pageWidth, pageHeight } = useMemo(
		() => computeZoomLayout(containerSize.width, containerSize.height, pageAspectRatio),
		[containerSize.width, containerSize.height, pageAspectRatio],
	);
	const bookW = bookFootprintWidth(pageWidth, isTwoPage);
	const bookH = pageHeight;
	const bookSizeRef = useRef<Size>({ width: bookW, height: bookH });
	bookSizeRef.current = { width: bookW, height: bookH };

	const getViewportSize = useCallback((): Size => {
		const measured = stageSizeRef.current;
		if (measured.width > 0 && measured.height > 0) return measured;
		if (containerSize.width > 0 && containerSize.height > 0) {
			return containerSize;
		}
		return { width: bookW, height: bookH };
	}, [containerSize, bookW, bookH]);

	// ─── derived values ────────────────────────────────────────────────
	const canZoomIn = scale < MAX_SCALE - 0.01;
	const canZoomOut = scale > MIN_SCALE + 0.01;
	const isZoomed = scale > 1.05;

	// ─── apply transform (rAF-coalesced) ──────────────────────────────
	const applyTransform = useCallback(
		(nextTx: number, nextTy: number, nextScale: number, animate: boolean) => {
			const g = gestureRef.current;
			const clamped = clampPan(
				{ x: nextTx, y: nextTy },
				nextScale,
				getViewportSize(),
				{ width: bookW, height: bookH },
			);
			g.tx = clamped.x;
			g.ty = clamped.y;
			g.scale = nextScale;

			g.animate = animate && !prefersReducedMotion();
			if (animate) {
				setTx(clamped.x);
				setTy(clamped.y);
				setScale(nextScale);
				setIsGesturing(false);
			}
			if (g.raf) return;
			g.raf = requestAnimationFrame(() => {
				g.raf = 0;
				const w = wrapperRef.current;
				if (!w) return;
				w.style.transition = g.animate ? TRANSITION_CSS : "none";
				w.style.transform = `translate3d(${g.tx}px, ${g.ty}px, 0) scale(${g.scale})`;
			});
		},
		[bookW, bookH, getViewportSize],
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

	// Navigate by one SPREAD via turnToPage — not flipPrev()/flipNext().
	// The flip* methods are corner-drag animations that break in single-page
	// landscape mode; turnToPage() is the reliable imperative API.
	// Same logic as CleanFlipbookReader.flipNext / flipPrev.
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

			if (g.pointers.size >= 2) {
				g.hadMultiTouch = true;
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
				// Single pointer: swipe (if scale ~ 1) or pan (if zoomed).
				g.hadMultiTouch = false;
				g.didDrag = false;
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
				g.hadMultiTouch = true;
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

			if (g.pointers.size === 1) {
				const moved = Math.hypot(
					e.clientX - g.swipeStartX,
					e.clientY - g.swipeStartY,
				);
				if (moved >= DOUBLE_TAP_DIST) {
					g.didDrag = true;
				}
			}

			if (g.mode === "pan" && g.pointers.size === 1) {
				const pt = g.pointers.get(e.pointerId)!;
				const dx = pt.x - g.swipeStartX;
				const dy = pt.y - g.swipeStartY;
				const clamped = clampPan(
					{ x: g.startTx + dx, y: g.startTy + dy },
					g.scale,
					getViewportSize(),
					{ width: bookW, height: bookH },
				);
				g.tx = clamped.x;
				g.ty = clamped.y;
				const w = wrapperRef.current;
				if (w) {
					w.style.transition = "none";
					w.style.transform = `translate3d(${clamped.x}px, ${clamped.y}px, 0) scale(${g.scale})`;
				}
				return;
			}
			// swipe mode: do nothing until pointerup - just track displacement.
		},
		[bookW, bookH, getViewportSize],
	);

	const endPointer = useCallback(
		(e: ReactPointerEvent) => {
			const g = gestureRef.current;
			if (!g.pointers.has(e.pointerId)) return;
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
				const pt = g.pointers.get(e.pointerId);
				if (pt) {
					const dx = pt.x - g.swipeStartX;
					const dy = pt.y - g.swipeStartY;
					if (
						Math.abs(dx) > SWIPE_THRESHOLD &&
						Math.abs(dx) > Math.abs(dy) * 1.4
					) {
						if (dx < 0) navNext();
						else navPrev();
					}
				}
			}

			g.pointers.delete(e.pointerId);

			if (g.pointers.size === 0) {
				// Gesture ended. Animate to the snapped scale (round to nearest
				// step if close) and re-enable the transition.
				let targetScale = g.scale;
				// Snap to nearest step if within 8% - feels like magnetic detents.
				for (const step of ZOOM_STEPS) {
					if (Math.abs(targetScale - step) < step * 0.08) {
						targetScale = step;
						break;
					}
				}
				g.mode = "idle";
				applyTransform(g.tx, g.ty, targetScale, true);
			} else if (g.pointers.size === 1 && wasMode === "pinch") {
				// Went from pinch back to single pointer -> transition to pan.
				g.mode = "pan";
				const remaining = Array.from(g.pointers.values())[0];
				if (remaining) {
					g.swipeStartX = remaining.x;
					g.swipeStartY = remaining.y;
					g.startTx = g.tx;
					g.startTy = g.ty;
				}
			}
		},
		[applyTransform, navPrev, navNext],
	);

	const cancelPointer = useCallback(
		(e: ReactPointerEvent) => {
			const g = gestureRef.current;
			if (!g.pointers.has(e.pointerId)) return;
			const el = stageRef.current;
			try {
				el?.releasePointerCapture(e.pointerId);
			} catch {
				/* ignore */
			}
			const wasMode = g.mode;
			g.pointers.delete(e.pointerId);
			g.lastTapTime = 0;

			if (g.pointers.size === 0) {
				g.mode = "idle";
				applyTransform(g.tx, g.ty, g.scale, false);
				setTx(g.tx);
				setTy(g.ty);
				setScale(g.scale);
				setIsGesturing(false);
			} else if (g.pointers.size === 1 && wasMode === "pinch") {
				g.mode = "pan";
				const remaining = Array.from(g.pointers.values())[0];
				if (remaining) {
					g.swipeStartX = remaining.x;
					g.swipeStartY = remaining.y;
					g.startTx = g.tx;
					g.startTy = g.ty;
				}
			}
		},
		[applyTransform],
	);

	// ─── double-tap detection ─────────────────────────────────────────
	const handleDoubleClick = useCallback(
		(e: React.MouseEvent) => {
			const target = e.target as HTMLElement | null;
			if (target?.closest("button, a, input, select, textarea")) return;
			// Ignore the synthetic mouse double-click some browsers fire ~300ms
			// after a touch — handleTouchEndDoubleTap already handled the gesture,
			// firing both would zoom twice.
			if (Date.now() - gestureRef.current.lastTouchTime < 700) return;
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
			g.lastTouchTime = Date.now();
			if (g.hadMultiTouch || g.didDrag) {
				g.lastTapTime = 0;
				return;
			}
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

	// ─── preserve zoom and reading point when viewport/layout changes ─
	const reanchorForResize = useCallback(
		(nextViewport: Size, nextContent: Size) => {
			const prevGeom = prevGeomRef.current;
			const viewportChanged =
				Math.abs(nextViewport.width - prevGeom.viewport.width) >= 0.5 ||
				Math.abs(nextViewport.height - prevGeom.viewport.height) >= 0.5;
			const contentChanged =
				Math.abs(nextContent.width - prevGeom.content.width) >= 0.5 ||
				Math.abs(nextContent.height - prevGeom.content.height) >= 0.5;
			prevGeomRef.current = { viewport: nextViewport, content: nextContent };
			if (!viewportChanged && !contentChanged) return;

			const g = gestureRef.current;
			if (g.scale <= MIN_SCALE) return;
			const nextPan = adjustPanForResize({
				pan: { x: g.tx, y: g.ty },
				scale: g.scale,
				prevViewport: prevGeom.viewport,
				prevContent: prevGeom.content,
				nextViewport,
				nextContent,
			});
			if (
				Math.abs(nextPan.x - g.tx) > 0.01 ||
				Math.abs(nextPan.y - g.ty) > 0.01
			) {
				if (g.raf) {
					cancelAnimationFrame(g.raf);
					g.raf = 0;
				}
				g.tx = nextPan.x;
				g.ty = nextPan.y;
				g.animate = false;
				const w = wrapperRef.current;
				if (w) {
					w.style.transition = "none";
					w.style.transform = `translate3d(${nextPan.x}px, ${nextPan.y}px, 0) scale(${g.scale})`;
				}
				setTx(nextPan.x);
				setTy(nextPan.y);
			}
		},
		[],
	);

	useEffect(() => {
		const prevProp = prevContainerPropRef.current;
		const propChanged =
			Math.abs(containerSize.width - prevProp.width) >= 0.5 ||
			Math.abs(containerSize.height - prevProp.height) >= 0.5;
		prevContainerPropRef.current = containerSize;
		if (propChanged) {
			stageSizeRef.current = { width: 0, height: 0 };
		}
		const nextViewport =
			propChanged && containerSize.width > 0 && containerSize.height > 0
				? containerSize
				: getViewportSize();
		reanchorForResize(nextViewport, { width: bookW, height: bookH });
	}, [
		bookW,
		bookH,
		containerSize,
		getViewportSize,
		reanchorForResize,
	]);

	useEffect(() => {
		const el = stageRef.current;
		if (!el) return;

		const initialRect = el.getBoundingClientRect();
		if (initialRect.width > 0 && initialRect.height > 0) {
			stageSizeRef.current = {
				width: initialRect.width,
				height: initialRect.height,
			};
			prevGeomRef.current = {
				viewport: stageSizeRef.current,
				content: bookSizeRef.current,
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
				stageSizeRef.current = { width: r.width, height: r.height };
				reanchorForResize(stageSizeRef.current, bookSizeRef.current);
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
	}, [reanchorForResize]);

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

	// ─── flipbook callbacks ────────────────────────────────────────────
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
		// Depends ONLY on numPages + registry identity — NOT on pageImages or
		// hiResImages. Image URLs are pushed imperatively through the registry
		// so the children array stays stable, which is what lets react-pageflip
		// finish initialising PageFlip (see FlipPage docs).
		[numPages, registry],
		// eslint-disable-next-line react-hooks/exhaustive-deps
	);

	// Ask the parent for a high-resolution re-rasterisation of the pages
	// currently in view. Fires on overlay mount (scale starts at 1.0) even when
	// `pageImages` still has null entries — requestHiRes rasterises directly from
	// the PDF so the overlay isn't stuck on spinners while background rendering
	// catches up. Re-runs when zoom crosses the crisp threshold, on page flip,
	// or when spread toggles.
	// `hiResImages` is intentionally NOT a dependency: the parent's
	// onRequestHiRes is idempotent (skips pages already cached), so including
	// it would just re-fire the (no-op) request every time a render resolves.
	useEffect(() => {
		if (scale < HIRES_ZOOM_THRESHOLD) return;
		// `currentPage` is 0-indexed; the parent expects 1-indexed page numbers.
		const valid = visiblePages(currentPage, numPages, isTwoPage);
		if (valid.length === 0) return;
		onRequestHiRes(valid, scale, pageWidth);
	}, [scale, currentPage, isTwoPage, numPages, pageWidth, onRequestHiRes]);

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
								key={`${isTwoPage ? 2 : 1}:${pageWidth}x${pageHeight}`}
								ref={flipBookRef}
								{...flipbookConfig({
									pageWidth,
									pageHeight,
									isTwoPage,
									reducedMotion: prefersReducedMotion(),
									// This view owns all pointer handling (pan, pinch,
									// swipe-flip), so page-flip's own handlers stay off.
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

			{/* Floating toolbar — collapsed by default; expand reveals zoom + nav.
				Exit stays visible so users can leave fullscreen without the keyboard.
				pointer-events-none on shell so stage gestures pass through the gap. */}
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
