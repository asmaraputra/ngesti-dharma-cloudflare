import {
	useCallback,
	useRef,
	useState,
	type PointerEvent as ReactPointerEvent,
	type RefObject,
} from "react";
import { prefersReducedMotion } from "@/lib/smooth-scroll";
import { clampPan as clampPanBounds, type Point, type Size } from "./reader-gesture";

interface UseInlineBookPanOptions {
	bookWrapperRef: RefObject<HTMLDivElement | null>;
	inlineScale: number;
	bookFootprintW: number;
	bookFootprintH: number;
	getViewportSize: () => Size;
}

/**
 * Manages GPU-composited drag-to-pan state for the inline desktop book view.
 *
 * The transform is written imperatively during pointermove so panning avoids
 * React re-renders per frame; React state syncs at gesture end for cursor UI.
 */
export function useInlineBookPan({
	bookWrapperRef,
	inlineScale,
	bookFootprintW,
	bookFootprintH,
	getViewportSize,
}: UseInlineBookPanOptions) {
	const [panX, setPanX] = useState(0);
	const [panY, setPanY] = useState(0);
	const [isPanning, setIsPanning] = useState(false);

	const panRef = useRef<Point>({ x: 0, y: 0 });
	const prevScaleRef = useRef(inlineScale);
	const dragRef = useRef({
		active: false,
		startClientX: 0,
		startClientY: 0,
		startPanX: 0,
		startPanY: 0,
	});

	const isInlineZoomed = inlineScale > 1;

	const clampPan = useCallback(
		(x: number, y: number): [number, number] => {
			const clamped = clampPanBounds(
				{ x, y },
				inlineScale,
				getViewportSize(),
				{ width: bookFootprintW, height: bookFootprintH },
			);
			return [clamped.x, clamped.y];
		},
		[inlineScale, bookFootprintW, bookFootprintH, getViewportSize],
	);

	const applyTransform = useCallback(
		(x: number, y: number) => {
			const w = bookWrapperRef.current;
			if (!w) return;
			w.style.transition = prefersReducedMotion() ? "none" : "";
			w.style.transform =
				inlineScale === 1
					? ""
					: `translate3d(${x}px, ${y}px, 0) scale(${inlineScale})`;
		},
		[bookWrapperRef, inlineScale],
	);

	const applyResizedPan = useCallback(
		(nextPan: Point, curScale: number) => {
			panRef.current = nextPan;
			const w = bookWrapperRef.current;
			if (w) {
				w.style.transition = "none";
				w.style.transform = `translate3d(${nextPan.x}px, ${nextPan.y}px, 0) scale(${curScale})`;
			}
			setPanX(nextPan.x);
			setPanY(nextPan.y);
		},
		[bookWrapperRef],
	);

	const syncForLayout = useCallback(
		(didResize: boolean) => {
			const scaleChanged = prevScaleRef.current !== inlineScale;
			prevScaleRef.current = inlineScale;

			if (inlineScale <= 1) {
				panRef.current = { x: 0, y: 0 };
				setPanX(0);
				setPanY(0);
				applyTransform(0, 0);
				return;
			}
			if (!didResize) {
				const nextPan = clampPanBounds(
					panRef.current,
					inlineScale,
					getViewportSize(),
					{ width: bookFootprintW, height: bookFootprintH },
				);
				panRef.current = nextPan;
				setPanX(nextPan.x);
				setPanY(nextPan.y);
			}
			// Preserve transition: "none" written by applyResizedPan when only size changed.
			if (!didResize || scaleChanged) {
				applyTransform(panRef.current.x, panRef.current.y);
			}
		},
		[
			inlineScale,
			bookFootprintW,
			bookFootprintH,
			getViewportSize,
			applyTransform,
		],
	);

	const handlePanPointerDown = useCallback(
		(e: ReactPointerEvent) => {
			if (!isInlineZoomed) return;
			if (e.button !== 0) return;
			e.preventDefault();
			(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
			const d = dragRef.current;
			d.active = true;
			d.startClientX = e.clientX;
			d.startClientY = e.clientY;
			d.startPanX = panRef.current.x;
			d.startPanY = panRef.current.y;
			setIsPanning(true);
		},
		[isInlineZoomed],
	);

	const handlePanPointerMove = useCallback(
		(e: ReactPointerEvent) => {
			const d = dragRef.current;
			if (!d.active) return;
			const dx = e.clientX - d.startClientX;
			const dy = e.clientY - d.startClientY;
			const [cx, cy] = clampPan(d.startPanX + dx, d.startPanY + dy);
			panRef.current = { x: cx, y: cy };
			applyTransform(cx, cy);
		},
		[clampPan, applyTransform],
	);

	const endPan = useCallback((e: ReactPointerEvent) => {
		const d = dragRef.current;
		if (!d.active) return;
		d.active = false;
		try {
			(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
		} catch {
			// Pointer may already be released.
		}
		setPanX(panRef.current.x);
		setPanY(panRef.current.y);
		setIsPanning(false);
	}, []);

	const cursor = !isInlineZoomed
		? undefined
		: isPanning
			? "grabbing"
			: "grab";

	return {
		panX,
		panY,
		panRef,
		cursor,
		applyResizedPan,
		syncForLayout,
		handlePanPointerDown,
		handlePanPointerMove,
		endPan,
	};
}
