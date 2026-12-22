const HEADER_OFFSET_PX = 80;
const SCROLL_DURATION_MS = 600;

let activeScrollFrame: number | null = null;

export function prefersReducedMotion(): boolean {
	if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
		return false;
	}
	return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function easeOutCubic(progress: number): number {
	return 1 - (1 - progress) ** 3;
}

function cancelActiveScroll(): void {
	if (activeScrollFrame !== null) {
		cancelAnimationFrame(activeScrollFrame);
		activeScrollFrame = null;
	}
}

function animateScrollTo(targetY: number): void {
	const clampedTarget = Math.max(0, targetY);
	cancelActiveScroll();

	if (prefersReducedMotion()) {
		window.scrollTo(0, clampedTarget);
		return;
	}

	const startY = window.scrollY;
	const distance = clampedTarget - startY;
	if (Math.abs(distance) < 1) return;

	const startTime = performance.now();

	const step = (now: number) => {
		const elapsed = now - startTime;
		const progress = Math.min(elapsed / SCROLL_DURATION_MS, 1);
		const eased = easeOutCubic(progress);

		window.scrollTo(0, startY + distance * eased);

		if (progress < 1) {
			activeScrollFrame = requestAnimationFrame(step);
		} else {
			activeScrollFrame = null;
		}
	};

	activeScrollFrame = requestAnimationFrame(step);
}

export function scrollToTop(): void {
	animateScrollTo(0);
}

export function scrollToElementId(elementId: string): void {
	const element = document.getElementById(elementId);
	if (!element) return;

	const top =
		element.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET_PX;

	animateScrollTo(top);
}

export { SCROLL_DURATION_MS, easeOutCubic };