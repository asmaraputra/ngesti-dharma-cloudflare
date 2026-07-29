import { useEffect, useState, type RefObject } from "react";

const IDLE_TIMEOUT_MS = 2000;

/**
 * Gate below-fold fetches until the main thread is idle or the sentinel nears
 * the viewport — keeps hero/LCP work off the critical path.
 */
export function useBelowFoldReady(
	sentinelRef?: RefObject<HTMLElement | null>,
): boolean {
	const [ready, setReady] = useState(false);

	useEffect(() => {
		if (ready) return;

		let cancelled = false;
		const markReady = () => {
			if (!cancelled) setReady(true);
		};

		const hasIdleCallback = typeof requestIdleCallback === "function";
		let idleHandle: ReturnType<typeof setTimeout> | number | undefined;
		if (hasIdleCallback) {
			idleHandle = requestIdleCallback(markReady, { timeout: IDLE_TIMEOUT_MS });
		} else {
			idleHandle = setTimeout(markReady, 150);
		}

		const el = sentinelRef?.current;
		const observer = el
			? new IntersectionObserver(
					([entry]) => {
						if (entry?.isIntersecting) {
							markReady();
							observer?.disconnect();
						}
					},
					{ rootMargin: "400px" },
				)
			: null;
		if (observer && el) observer.observe(el);

		return () => {
			cancelled = true;
			if (hasIdleCallback && typeof idleHandle === "number") {
				cancelIdleCallback(idleHandle);
			} else if (idleHandle !== undefined) {
				clearTimeout(idleHandle as ReturnType<typeof setTimeout>);
			}
			observer?.disconnect();
		};
	}, [ready, sentinelRef]);

	return ready;
}