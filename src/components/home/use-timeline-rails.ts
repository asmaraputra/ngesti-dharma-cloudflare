import { useCallback, useEffect, useRef, useState } from "react";
import type { CarouselApi } from "@/components/ui/carousel";
import { scrollProgressToIndex } from "./event-timeline";

interface UseTimelineRailsOptions {
	/** Embla instance, undefined until the carousel mounts. */
	api: CarouselApi | undefined;
	/** Number of timeline nodes. Rails hide when 0 or 1. */
	total: number;
}

interface UseTimelineRailsResult {
	/** Attach to the element the rails are positioned within. */
	trackRef: React.RefObject<HTMLDivElement>;
	baseLineRef: React.RefObject<HTMLDivElement>;
	progressLineRef: React.RefObject<HTMLDivElement>;
	tipCapRef: React.RefObject<HTMLDivElement>;
	/** Register the dot element whose centre a rail should reach. */
	setDotRef: (index: number) => (el: HTMLSpanElement | null) => void;
	/** Settled snap index. Drives the detail card. */
	current: number;
	/** Rounded live index during a drag. Drives node highlighting. */
	visualActive: number;
	/** Bumped on every settled change so the detail card can replay its entrance. */
	detailKey: number;
	/** False until the first measurement lands, so rails do not flash at 0,0. */
	railsReady: boolean;
}

/**
 * Owns the timeline rail geometry: it reads live dot centres and writes the
 * base line, progress line, and tip cap positions imperatively, outside React's
 * render cycle, so a drag never queues a re-render per frame.
 */
export function useTimelineRails({
	api,
	total,
}: UseTimelineRailsOptions): UseTimelineRailsResult {
	const [current, setCurrent] = useState(0);
	const [visualActive, setVisualActive] = useState(0);
	const [detailKey, setDetailKey] = useState(0);
	const [railsReady, setRailsReady] = useState(false);

	const trackRef = useRef<HTMLDivElement>(null);
	const baseLineRef = useRef<HTMLDivElement>(null);
	const progressLineRef = useRef<HTMLDivElement>(null);
	const tipCapRef = useRef<HTMLDivElement>(null);
	const dotRefs = useRef<(HTMLSpanElement | null)[]>([]);
	const visualActiveRef = useRef(0);
	const totalRef = useRef(0);
	const rafRef = useRef(0);
	const trackingRafRef = useRef(0);
	const isPointerDownRef = useRef(false);
	const inViewRef = useRef(false);

	totalRef.current = total;

	/**
	 * Read live dot centers + write rail styles directly (no CSS transition, no setState).
	 * Returns float snap index for optional visual-active updates.
	 */
	const syncRails = useCallback((embla: NonNullable<CarouselApi>): number => {
		const track = trackRef.current;
		const n = totalRef.current;
		if (!track || n <= 0) return 0;

		const trackRect = track.getBoundingClientRect();
		if (trackRect.width <= 0) return embla.selectedScrollSnap();

		const centerOf = (i: number) => {
			const dot = dotRefs.current[i];
			if (!dot) return null;
			const r = dot.getBoundingClientRect();
			return {
				x: r.left + r.width / 2 - trackRect.left,
				y: r.top + r.height / 2 - trackRect.top,
			};
		};

		const first = centerOf(0);
		const last = centerOf(n - 1);
		if (!first || !last) return embla.selectedScrollSnap();

		const snaps = embla.scrollSnapList();
		const floatIdx =
			snaps.length <= 1
				? embla.selectedScrollSnap()
				: scrollProgressToIndex(embla.scrollProgress(), snaps);

		const i0 = Math.min(n - 1, Math.max(0, Math.floor(floatIdx)));
		const i1 = Math.min(n - 1, Math.max(0, Math.ceil(floatIdx)));
		const t = floatIdx - Math.floor(floatIdx);
		const c0 = centerOf(i0);
		const c1 = centerOf(i1);
		if (!c0) return floatIdx;

		const endX =
			i0 === i1 || !c1
				? c0.x
				: c0.x + (c1.x - c0.x) * Math.min(1, Math.max(0, t));
		const endY =
			i0 === i1 || !c1
				? c0.y
				: c0.y + (c1.y - c0.y) * Math.min(1, Math.max(0, t));

		const startX = first.x;
		const baseWidth = Math.max(0, last.x - first.x);
		const progressWidth = Math.max(0, endX - startX);

		const base = baseLineRef.current;
		const progress = progressLineRef.current;
		const cap = tipCapRef.current;

		if (base) {
			base.style.left = `${startX}px`;
			base.style.top = `${endY}px`;
			base.style.width = `${baseWidth}px`;
			base.style.opacity = baseWidth > 0 ? "1" : "0";
		}
		if (progress) {
			progress.style.left = `${startX}px`;
			progress.style.top = `${endY}px`;
			progress.style.width = `${progressWidth}px`;
			progress.style.opacity = n > 1 ? "1" : "0";
		}
		if (cap) {
			cap.style.left = `${endX}px`;
			cap.style.top = `${endY}px`;
			cap.style.opacity = n > 1 ? "1" : "0";
		}

		return floatIdx;
	}, []);

	const publishVisualActive = useCallback((floatIdx: number) => {
		const rounded = Math.round(floatIdx);
		if (rounded !== visualActiveRef.current) {
			visualActiveRef.current = rounded;
			setVisualActive(rounded);
		}
	}, []);

	const scheduleSync = useCallback(
		(embla: NonNullable<CarouselApi>) => {
			cancelAnimationFrame(rafRef.current);
			if (!inViewRef.current) return;
			rafRef.current = requestAnimationFrame(() => {
				if (!inViewRef.current) return;
				publishVisualActive(syncRails(embla));
				setRailsReady(true);
			});
		},
		[publishVisualActive, syncRails],
	);

	useEffect(() => {
		const track = trackRef.current;
		if (!track || !api) return;

		// Avoid layout reads below the fold; keep selection updates independent.
		if (typeof IntersectionObserver === "undefined") {
			inViewRef.current = true;
			scheduleSync(api);
			return;
		}

		inViewRef.current = false;
		const observer = new IntersectionObserver(([entry]) => {
			inViewRef.current = entry?.isIntersecting ?? false;
			if (inViewRef.current) scheduleSync(api);
		});
		observer.observe(track);
		return () => {
			observer.disconnect();
			inViewRef.current = false;
		};
	}, [api, total, scheduleSync]);

	/** Continuous rAF while finger is down so we never miss frames between scroll events. */
	const startPointerTracking = useCallback(
		(embla: NonNullable<CarouselApi>) => {
			isPointerDownRef.current = true;
			cancelAnimationFrame(trackingRafRef.current);

			const tick = () => {
				if (!isPointerDownRef.current || !inViewRef.current) return;
				publishVisualActive(syncRails(embla));
				trackingRafRef.current = requestAnimationFrame(tick);
			};

			trackingRafRef.current = requestAnimationFrame(tick);
		},
		[publishVisualActive, syncRails],
	);

	useEffect(() => {
		if (!api) return;

		// Covers drag + animated scrollTo (chevron / dots / click)
		const onScroll = () => scheduleSync(api);

		/** Publish the settled index, bumping the key only on a real change. */
		const publishSelected = () => {
			const selected = api.selectedScrollSnap();
			setCurrent((prev) => {
				if (prev !== selected) setDetailKey((k) => k + 1);
				return selected;
			});
			return selected;
		};

		/**
		 * Fires the moment the target snap changes (chevron, dot, drag release),
		 * not when the spring finishes. The detail card reads `current`, so
		 * publishing here keeps it in step with the nodes instead of trailing
		 * the entire settle animation.
		 */
		const onSelect = () => {
			scheduleSync(api);
			publishSelected();
		};

		const onSettle = () => {
			isPointerDownRef.current = false;
			cancelAnimationFrame(trackingRafRef.current);
			// Usually a no-op: `select` already published this index. Kept for the
			// snap-back case, where the drag is released short of the threshold
			// and settles onto the original index without ever firing `select`.
			const selected = publishSelected();
			visualActiveRef.current = selected;
			setVisualActive(selected);
			// Layout after snap transform fully applied
			scheduleSync(api);
		};

		const onPointerDown = () => startPointerTracking(api);

		const onReInit = () => {
			const selected = api.selectedScrollSnap();
			setCurrent(selected);
			visualActiveRef.current = selected;
			setVisualActive(selected);
			scheduleSync(api);
		};

		onReInit();
		api.on("scroll", onScroll);
		api.on("select", onSelect);
		api.on("settle", onSettle);
		api.on("reInit", onReInit);
		api.on("pointerDown", onPointerDown);

		return () => {
			api.off("scroll", onScroll);
			api.off("select", onSelect);
			api.off("settle", onSettle);
			api.off("reInit", onReInit);
			api.off("pointerDown", onPointerDown);
			cancelAnimationFrame(rafRef.current);
			cancelAnimationFrame(trackingRafRef.current);
			isPointerDownRef.current = false;
		};
	}, [api, scheduleSync, startPointerTracking]);

	useEffect(() => {
		const track = trackRef.current;
		if (!track || !api) return;

		const remeasure = () => scheduleSync(api);
		const ro = new ResizeObserver(remeasure);
		ro.observe(track);
		window.addEventListener("resize", remeasure);
		return () => {
			ro.disconnect();
			window.removeEventListener("resize", remeasure);
		};
	}, [api, scheduleSync, total]);

	// Remeasure when the node list changes and dots remount
	useEffect(() => {
		if (!api) return;
		scheduleSync(api);
		return () => cancelAnimationFrame(rafRef.current);
	}, [api, total, scheduleSync]);

	const setDotRef = useCallback(
		(index: number) => (el: HTMLSpanElement | null) => {
			dotRefs.current[index] = el;
		},
		[],
	);

	return {
		trackRef,
		baseLineRef,
		progressLineRef,
		tipCapRef,
		setDotRef,
		current,
		visualActive,
		detailKey,
		railsReady,
	};
}
