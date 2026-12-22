import {
	useCallback,
	useEffect,
	useRef,
	type RefObject,
} from "react";
import {
	adjustPanForResize,
	MIN_SCALE,
	type Point,
	type Size,
} from "./reader-gesture";

export interface StageRect extends Size {
	left: number;
	top: number;
}

interface UseAnchoredStageResizeOptions {
	stageRef: RefObject<HTMLElement | null>;
	/** Measure current pre-transform content dimensions. */
	getContentSize: () => Size;
	/** Viewport fallback when stageRef measures 0x0 (e.g. happy-dom). */
	getFallbackViewport?: () => Size;
	/** Read current zoom scale. Pan re-anchoring only runs above MIN_SCALE. */
	getScale: () => number;
	/** Read current pan offset. */
	getPan: () => Point;
	/** Called synchronously when a resize shifts pan by more than 0.01px. */
	onPanChange: (nextPan: Point, scale: number) => void;
}

interface GeometrySnapshot {
	viewport: Size;
	content: Size;
}

const ZERO_RECT: StageRect = { left: 0, top: 0, width: 0, height: 0 };
const ZERO_SIZE: Size = { width: 0, height: 0 };
const GEOM_EPSILON = 0.5;
const PAN_EPSILON = 0.01;

function sizeChanged(a: Size, b: Size): boolean {
	return (
		Math.abs(a.width - b.width) >= GEOM_EPSILON ||
		Math.abs(a.height - b.height) >= GEOM_EPSILON
	);
}

/**
 * Tracks a reader stage's measured rect and content size with an rAF-coalesced
 * ResizeObserver, re-anchoring zoomed pan so the visible top-left reading
 * point stays stationary when layout or viewport dimensions change.
 *
 * The measured stage rect stays authoritative whenever it is non-zero; the
 * fallback viewport is used only while the stage itself has not been measured
 * (0x0 in happy-dom). Calling `reanchor()` directly measures the live stage
 * rect first so simultaneous content + stage resizes resolve in one step.
 */
export function useAnchoredStageResize(
	options: UseAnchoredStageResizeOptions,
) {
	const { stageRef } = options;
	const optionsRef = useRef(options);
	optionsRef.current = options;

	const stageRectRef = useRef<StageRect>({ ...ZERO_RECT });
	const contentSizeRef = useRef<Size>({ ...ZERO_SIZE });
	const prevGeomRef = useRef<GeometrySnapshot>({
		viewport: { ...ZERO_SIZE },
		content: { ...ZERO_SIZE },
	});
	const resizeRafRef = useRef(0);

	const measureStage = useCallback((): StageRect | null => {
		const el = stageRef.current;
		if (!el) return null;
		const r = el.getBoundingClientRect();
		if (r.width <= 0 || r.height <= 0) return null;
		return { left: r.left, top: r.top, width: r.width, height: r.height };
	}, [stageRef]);

	const resolveViewport = useCallback((): Size => {
		const measured = stageRectRef.current;
		if (measured.width > 0 && measured.height > 0) {
			return { width: measured.width, height: measured.height };
		}
		const fallback = optionsRef.current.getFallbackViewport?.();
		if (fallback && fallback.width > 0 && fallback.height > 0) {
			return fallback;
		}
		return contentSizeRef.current;
	}, []);

	const refreshRects = useCallback(() => {
		const liveStage = measureStage();
		if (liveStage) {
			stageRectRef.current = liveStage;
		}
		const nextContent = optionsRef.current.getContentSize();
		contentSizeRef.current = nextContent;
		prevGeomRef.current = {
			viewport: resolveViewport(),
			content: nextContent,
		};
	}, [measureStage, resolveViewport]);

	const reanchor = useCallback((): boolean => {
		const liveStage = measureStage();
		if (liveStage) {
			stageRectRef.current = liveStage;
		}
		const nextContent = optionsRef.current.getContentSize();
		contentSizeRef.current = nextContent;
		const nextViewport = resolveViewport();

		const prevGeom = prevGeomRef.current;
		const viewportDidChange = sizeChanged(nextViewport, prevGeom.viewport);
		const contentDidChange = sizeChanged(nextContent, prevGeom.content);
		prevGeomRef.current = { viewport: nextViewport, content: nextContent };

		if (!viewportDidChange && !contentDidChange) return false;

		const scale = optionsRef.current.getScale();
		if (scale <= MIN_SCALE) return true;

		const curPan = optionsRef.current.getPan();
		const nextPan = adjustPanForResize({
			pan: curPan,
			scale,
			prevViewport: prevGeom.viewport,
			prevContent: prevGeom.content,
			nextViewport,
			nextContent,
		});
		if (
			Math.abs(nextPan.x - curPan.x) > PAN_EPSILON ||
			Math.abs(nextPan.y - curPan.y) > PAN_EPSILON
		) {
			optionsRef.current.onPanChange(nextPan, scale);
		}
		return true;
	}, [measureStage, resolveViewport]);

	useEffect(() => {
		const el = stageRef.current;
		if (!el) return;
		refreshRects();

		const obs = new ResizeObserver(() => {
			if (resizeRafRef.current) return;
			resizeRafRef.current = requestAnimationFrame(() => {
				resizeRafRef.current = 0;
				reanchor();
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
	}, [stageRef, refreshRects, reanchor]);

	return {
		stageRectRef,
		contentSizeRef,
		getViewportSize: resolveViewport,
		refreshRects,
		reanchor,
	};
}
