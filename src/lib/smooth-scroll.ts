const HEADER_OFFSET_PX = 80;

function getScrollBehavior(): ScrollBehavior {
	if (typeof window === "undefined") return "auto";
	return window.matchMedia("(prefers-reduced-motion: reduce)").matches
		? "auto"
		: "smooth";
}

export function scrollToTop(): void {
	window.scrollTo({ top: 0, behavior: getScrollBehavior() });
}

export function scrollToElementId(elementId: string): void {
	const element = document.getElementById(elementId);
	if (!element) return;

	const top =
		element.getBoundingClientRect().top +
		window.scrollY -
		HEADER_OFFSET_PX;

	window.scrollTo({ top, behavior: getScrollBehavior() });
}