import {
	useCallback,
	useRef,
	type MutableRefObject,
	type PointerEvent as ReactPointerEvent,
	type RefObject,
} from "react";
import { prefersReducedMotion } from "@/lib/smooth-scroll";
import {
	adjustPanForScale,
	clampPan,
	clampScale,
	midpoint,
	MIN_SCALE,
	nextDoubleTapScale,
	pinchDistance,
	type Point,
	type Size,
} from "./reader-gesture";
import type { StageRect } from "./use-anchored-stage-resize";

const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_PX = 24;

interface PinchAnchor {
	dist: number;
	scale: number;
	pan: Point;
	focal: Point;
	viewport: Size;
	content: Size;
}

interface UseMobilePageGesturesOptions {
	stageRef: RefObject<HTMLDivElement | null>;
	contentRef: RefObject<HTMLDivElement | null>;
	stageRectRef: MutableRefObject<StageRect>;
	contentSizeRef: MutableRefObject<Size>;
	scaleRef: MutableRefObject<number>;
	panRef: MutableRefObject<Point>;
	animateTransformRef: MutableRefObject<boolean>;
	setAnimateTransform: (animate: boolean) => void;
	refreshRects: () => void;
	applyTransform: () => void;
	syncState: () => void;
}

/**
 * Pinch-zoom, single-finger drag-pan, and double-tap controller for
 * `MobilePageReader`. Reads scale/pan/rect refs so handler identities stay
 * stable across frames and pointermove triggers zero React re-renders.
 */
export function useMobilePageGestures({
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
}: UseMobilePageGesturesOptions) {
	const pointersRef = useRef<Map<number, Point>>(new Map());
	const lastSinglePointerRef = useRef<Point | null>(null);
	const pinchAnchorRef = useRef<PinchAnchor | null>(null);
	const hadMultiTouchRef = useRef(false);
	const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(
		null,
	);
	const pointerDownPosRef = useRef<Map<number, Point>>(new Map());

	const resetGestures = useCallback(() => {
		pointersRef.current.clear();
		pointerDownPosRef.current.clear();
		lastSinglePointerRef.current = null;
		pinchAnchorRef.current = null;
		hadMultiTouchRef.current = false;
		lastTapRef.current = null;
	}, []);

	const stageRelativeFromCached = useCallback(
		(clientX: number, clientY: number): Point => {
			const rect = stageRectRef.current;
			if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
			return {
				x: clientX - (rect.left + rect.width / 2),
				y: clientY - (rect.top + rect.height / 2),
			};
		},
		[stageRectRef],
	);

	const anchorPinch = useCallback(() => {
		const [p1, p2] = Array.from(pointersRef.current.values());
		if (!p1 || !p2) return;
		const mid = midpoint(p1, p2);
		const stage = stageRectRef.current;
		pinchAnchorRef.current = {
			dist: pinchDistance(p1, p2),
			scale: scaleRef.current,
			pan: panRef.current,
			focal: stageRelativeFromCached(mid.x, mid.y),
			viewport: { width: stage.width, height: stage.height },
			content: contentSizeRef.current,
		};
		lastSinglePointerRef.current = null;
	}, [stageRectRef, contentSizeRef, scaleRef, panRef, stageRelativeFromCached]);

	const reconcileRemainingPointers = useCallback(() => {
		if (pointersRef.current.size === 1) {
			pinchAnchorRef.current = null;
			const remaining = Array.from(pointersRef.current.values())[0];
			lastSinglePointerRef.current = remaining ?? null;
		} else if (pointersRef.current.size === 2) {
			anchorPinch();
		}
	}, [anchorPinch]);

	const handlePointerDown = useCallback(
		(e: ReactPointerEvent<HTMLDivElement>) => {
			if ((e.target as HTMLElement).closest("button, a, input")) return;

			const point: Point = { x: e.clientX, y: e.clientY };
			pointersRef.current.set(e.pointerId, point);
			pointerDownPosRef.current.set(e.pointerId, point);
			try {
				e.currentTarget.setPointerCapture(e.pointerId);
			} catch {
				// Some browsers throw if the pointer is not capturable.
			}

			animateTransformRef.current = false;
			if (contentRef.current) contentRef.current.style.transition = "none";
			setAnimateTransform(false);
			refreshRects();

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
		[animateTransformRef, contentRef, setAnimateTransform, refreshRects, anchorPinch],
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
				const adjusted = adjustPanForScale(
					anchor.pan,
					anchor.focal,
					anchor.scale,
					newScale,
				);
				const raw: Point = {
					x: adjusted.x + (currentFocal.x - anchor.focal.x),
					y: adjusted.y + (currentFocal.y - anchor.focal.y),
				};
				const clamped = clampPan(raw, newScale, anchor.viewport, anchor.content);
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
				const prev = panRef.current;
				const stage = stageRectRef.current;
				panRef.current = clampPan(
					{ x: prev.x + dx, y: prev.y + dy },
					scaleRef.current,
					{ width: stage.width, height: stage.height },
					contentSizeRef.current,
				);
				animateTransformRef.current = false;
				applyTransform();
				return;
			}

			if (pointersRef.current.size === 1) {
				lastSinglePointerRef.current = point;
			}
		},
		[
			stageRelativeFromCached,
			scaleRef,
			panRef,
			animateTransformRef,
			stageRectRef,
			contentSizeRef,
			applyTransform,
		],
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
			const stage = stageRectRef.current;
			scaleRef.current = newScale;
			panRef.current = clampPan(
				adjusted,
				newScale,
				{ width: stage.width, height: stage.height },
				contentSizeRef.current,
			);
			syncState();
			applyTransform();
		},
		[
			animateTransformRef,
			setAnimateTransform,
			stageRelativeFromCached,
			scaleRef,
			panRef,
			syncState,
			stageRef,
			stageRectRef,
			contentSizeRef,
			applyTransform,
		],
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
				syncState();
			} else {
				reconcileRemainingPointers();
			}
		},
		[handleDoubleTapAt, syncState, reconcileRemainingPointers],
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
			} else {
				reconcileRemainingPointers();
			}
		},
		[syncState, reconcileRemainingPointers],
	);

	return {
		handlePointerDown,
		handlePointerMove,
		handlePointerUp,
		handlePointerCancel,
		resetGestures,
	};
}
