import {
	useCallback,
	useEffect,
	useRef,
	useState,
	type MouseEvent as ReactMouseEvent,
	type PointerEvent as ReactPointerEvent,
	type RefObject,
	type TouchEvent as ReactTouchEvent,
} from "react";
import { prefersReducedMotion } from "@/lib/smooth-scroll";
import {
	clampPan,
	focalTranslate,
	MAX_SCALE,
	midpoint,
	MIN_SCALE,
	pinchDistance,
	type Point,
	type Size,
} from "./reader-gesture";

const ZOOM_STEPS = [1, 1.5, 2, 2.5, 3] as readonly number[];
const TRANSITION_CSS = "transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)";
const SWIPE_THRESHOLD = 50;
const DOUBLE_TAP_MS = 320;
const DOUBLE_TAP_DIST = 30;

interface UseZoomOverlayGesturesOptions {
	stageRef: RefObject<HTMLDivElement | null>;
	wrapperRef: RefObject<HTMLDivElement | null>;
	bookSize: Size;
	getViewportSize: () => Size;
	navPrev: () => void;
	navNext: () => void;
}

/**
 * Owns pinch, drag-pan, swipe-to-flip, double-tap, wheel zoom/pan, and zoom
 * button transforms for `FlipbookZoomView`. Active gestures write directly to
 * `wrapperRef.style.transform` to stay smooth with zero React re-renders.
 */
export function useZoomOverlayGestures({
	stageRef,
	wrapperRef,
	bookSize,
	getViewportSize,
	navPrev,
	navNext,
}: UseZoomOverlayGesturesOptions) {
	const [scale, setScale] = useState(1);
	const [tx, setTx] = useState(0);
	const [ty, setTy] = useState(0);
	const [isGesturing, setIsGesturing] = useState(false);

	const gestureRef = useRef({
		scale: 1,
		tx: 0,
		ty: 0,
		pointers: new Map<number, Point>(),
		mode: "idle" as "idle" | "pan" | "pinch" | "swipe",
		startTx: 0,
		startTy: 0,
		startScale: 1,
		pinchStartDist: 0,
		pinchFocalX: 0,
		pinchFocalY: 0,
		swipeStartX: 0,
		swipeStartY: 0,
		swipeStartTime: 0,
		lastTapX: 0,
		lastTapY: 0,
		lastTapTime: 0,
		lastTouchTime: 0,
		hadMultiTouch: false,
		didDrag: false,
		raf: 0,
		animate: false,
	});

	useEffect(() => {
		const g = gestureRef.current;
		return () => {
			if (g.raf) {
				cancelAnimationFrame(g.raf);
				g.raf = 0;
			}
		};
	}, []);

	const bookW = bookSize.width;
	const bookH = bookSize.height;
	const isZoomed = scale > 1.05;
	const canZoomIn = scale < MAX_SCALE - 0.01;
	const canZoomOut = scale > MIN_SCALE + 0.01;

	const getScale = useCallback(() => gestureRef.current.scale, []);
	const getPan = useCallback(
		(): Point => ({ x: gestureRef.current.tx, y: gestureRef.current.ty }),
		[],
	);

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
		[bookW, bookH, getViewportSize, wrapperRef],
	);

	const applyResizedPan = useCallback(
		(nextPan: Point, nextScale: number) => {
			const g = gestureRef.current;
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
				w.style.transform = `translate3d(${nextPan.x}px, ${nextPan.y}px, 0) scale(${nextScale})`;
			}
			setTx(nextPan.x);
			setTy(nextPan.y);
		},
		[wrapperRef],
	);

	const toFocal = useCallback(
		(sx: number, sy: number): [number, number] => {
			const el = stageRef.current;
			if (!el) return [0, 0];
			const r = el.getBoundingClientRect();
			return [sx - (r.left + r.width / 2), sy - (r.top + r.height / 2)];
		},
		[stageRef],
	);

	const anchorPinch = useCallback(() => {
		const g = gestureRef.current;
		const [p1, p2] = Array.from(g.pointers.values());
		if (!p1 || !p2) return;
		const mid = midpoint(p1, p2);
		const [fx, fy] = toFocal(mid.x, mid.y);
		g.mode = "pinch";
		g.pinchStartDist = pinchDistance(p1, p2);
		g.pinchFocalX = fx;
		g.pinchFocalY = fy;
		g.startScale = g.scale;
		g.startTx = g.tx;
		g.startTy = g.ty;
		setIsGesturing(true);
	}, [toFocal]);

	const resumeRemainingPointers = useCallback(
		(wasMode: "idle" | "pan" | "pinch" | "swipe") => {
			const g = gestureRef.current;
			if (wasMode !== "pinch") return;
			if (g.pointers.size === 1) {
				g.mode = "pan";
				const remaining = Array.from(g.pointers.values())[0];
				if (remaining) {
					g.swipeStartX = remaining.x;
					g.swipeStartY = remaining.y;
					g.startTx = g.tx;
					g.startTy = g.ty;
				}
			} else if (g.pointers.size === 2) {
				// Re-anchor pinch on the remaining pair after a 3-to-2 finger lift.
				anchorPinch();
			}
		},
		[anchorPinch],
	);

	const handlePointerDown = useCallback(
		(e: ReactPointerEvent) => {
			const target = e.target as HTMLElement | null;
			if (target?.closest("button, a, input, select, textarea")) return;
			const el = stageRef.current;
			if (!el) return;

			const g = gestureRef.current;
			g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
			try {
				el.setPointerCapture(e.pointerId);
			} catch {
				// Stage may not accept capture in synthetic tests.
			}

			if (g.pointers.size >= 2) {
				g.hadMultiTouch = true;
			}
			if (g.pointers.size === 2) {
				anchorPinch();
			} else if (g.pointers.size === 1) {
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
		[stageRef, anchorPinch],
	);

	const handlePointerMove = useCallback(
		(e: ReactPointerEvent) => {
			const g = gestureRef.current;
			if (!g.pointers.has(e.pointerId)) return;
			g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

			if (g.mode === "pinch" && g.pointers.size >= 2) {
				g.hadMultiTouch = true;
				const [p1, p2] = Array.from(g.pointers.values());
				if (g.pinchStartDist < 1) return;
				const ratio = pinchDistance(p1, p2) / g.pinchStartDist;
				const nextScale = Math.max(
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
				if (moved >= DOUBLE_TAP_DIST) g.didDrag = true;
			}

			if (g.mode === "pan" && g.pointers.size === 1) {
				const pt = g.pointers.get(e.pointerId)!;
				const clamped = clampPan(
					{ x: g.startTx + (pt.x - g.swipeStartX), y: g.startTy + (pt.y - g.swipeStartY) },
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
			}
		},
		[bookW, bookH, getViewportSize, wrapperRef],
	);

	const endPointer = useCallback(
		(e: ReactPointerEvent) => {
			const g = gestureRef.current;
			if (!g.pointers.has(e.pointerId)) return;
			try {
				stageRef.current?.releasePointerCapture(e.pointerId);
			} catch {
				// Ignore already-released pointers.
			}
			const wasMode = g.mode;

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
				let targetScale = g.scale;
				for (const step of ZOOM_STEPS) {
					if (Math.abs(targetScale - step) < step * 0.08) {
						targetScale = step;
						break;
					}
				}
				g.mode = "idle";
				applyTransform(g.tx, g.ty, targetScale, true);
			} else {
				resumeRemainingPointers(wasMode);
			}
		},
		[stageRef, applyTransform, navPrev, navNext, resumeRemainingPointers],
	);

	const cancelPointer = useCallback(
		(e: ReactPointerEvent) => {
			const g = gestureRef.current;
			if (!g.pointers.has(e.pointerId)) return;
			try {
				stageRef.current?.releasePointerCapture(e.pointerId);
			} catch {
				// Ignore already-released pointers.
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
			} else {
				resumeRemainingPointers(wasMode);
			}
		},
		[stageRef, applyTransform, resumeRemainingPointers],
	);

	const toggleDoubleTapZoom = useCallback(
		(clientX: number, clientY: number) => {
			if (isZoomed) {
				applyTransform(0, 0, 1, true);
				return;
			}
			const [fx, fy] = toFocal(clientX, clientY);
			const [ntx, nty] = focalTranslate(fx, fy, 0, 0, 1, 2);
			applyTransform(ntx, nty, 2, true);
		},
		[isZoomed, applyTransform, toFocal],
	);

	const handleDoubleClick = useCallback(
		(e: ReactMouseEvent) => {
			const target = e.target as HTMLElement | null;
			if (target?.closest("button, a, input, select, textarea")) return;
			if (Date.now() - gestureRef.current.lastTouchTime < 700) return;
			toggleDoubleTapZoom(e.clientX, e.clientY);
		},
		[toggleDoubleTapZoom],
	);

	const handleTouchEndDoubleTap = useCallback(
		(e: ReactTouchEvent) => {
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
			const dist = Math.hypot(t.clientX - g.lastTapX, t.clientY - g.lastTapY);
			if (now - g.lastTapTime < DOUBLE_TAP_MS && dist < DOUBLE_TAP_DIST) {
				g.lastTapTime = 0;
				toggleDoubleTapZoom(t.clientX, t.clientY);
			} else {
				g.lastTapTime = now;
				g.lastTapX = t.clientX;
				g.lastTapY = t.clientY;
			}
		},
		[toggleDoubleTapZoom],
	);

	const stepZoom = useCallback(
		(direction: 1 | -1) => {
			const nextStep =
				direction === 1
					? (ZOOM_STEPS.find((s) => s > scale + 0.01) ?? MAX_SCALE)
					: ([...ZOOM_STEPS].reverse().find((s) => s < scale - 0.01) ??
						MIN_SCALE);
			const ratio = nextStep / scale;
			applyTransform(tx * ratio, ty * ratio, nextStep, true);
		},
		[scale, tx, ty, applyTransform],
	);

	const handleZoomIn = useCallback(() => stepZoom(1), [stepZoom]);
	const handleZoomOut = useCallback(() => stepZoom(-1), [stepZoom]);
	const handleZoomReset = useCallback(() => applyTransform(0, 0, 1, true), [applyTransform]);

	useEffect(() => {
		const el = stageRef.current;
		if (!el) return;
		const onWheel = (e: WheelEvent) => {
			e.preventDefault();
			const g = gestureRef.current;
			if (e.ctrlKey || e.metaKey) {
				const [fx, fy] = toFocal(e.clientX, e.clientY);
				const factor = Math.exp(-e.deltaY * 0.0015);
				const nextScale = Math.max(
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
				applyTransform(g.tx - e.deltaX, g.ty - e.deltaY, g.scale, false);
			}
		};
		el.addEventListener("wheel", onWheel, { passive: false });
		return () => el.removeEventListener("wheel", onWheel);
	}, [stageRef, applyTransform, toFocal]);

	return {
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
	};
}
