const HEADER_OFFSET_PX = 80;

export function prefersReducedMotion(): boolean {
	if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
		return false;
	}
	return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function nativeScrollTo(targetY: number): void {
	const clampedTarget = Math.max(0, targetY);
	const behavior: ScrollBehavior = prefersReducedMotion()
		? "instant"
		: "smooth";
	window.scrollTo({ top: clampedTarget, behavior });
}

export function scrollToTop(): void {
	nativeScrollTo(0);
}

export function scrollToElementId(elementId: string): void {
	const element = document.getElementById(elementId);
	if (!element) return;

	const top =
		element.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET_PX;

	nativeScrollTo(top);
}